import { abs, max } from "lib0/math";
import { solveLinearSmall, Vec2 } from "../../linearAlgebra";
import { Body } from "../Body";

export interface JointOptions<T> {
    bodyA: Body<T>;
    bodyB: Body<T>;
    /** Whether the two bodies still collide with each other. @default false */
    collideConnected?: boolean;
}

/**
 * Constraint math, following Erin Catto's Box2D formulations. The canonical
 * references are his GDC talks: "Iterative Dynamics with Temporal Coherence"
 * (GDC 2005, https://box2d.org/files/ErinCatto_IterativeDynamics_GDC2005.pdf)
 * and "Modeling and Solving Constraints"
 * (https://box2d.org/files/ErinCatto_ModelingAndSolvingConstraints_GDC2009.pdf).
 *
 * Every joint (and contact) is a set of scalar position constraints
 * C(positions) = 0: a hinge says the anchor points coincide, a distance joint
 * says |pB - pA| = length, a limit says angle <= upper. Differentiating C with
 * respect to time gives the velocity constraint
 *
 *     Cdot = J . v + bias = 0
 *
 * Where v is the stacked body velocities (velA, omegaA, velB, omegaB) and J,
 * the Jacobian, is the row of coefficients picked out by that derivative
 * (Erin's recipe: write C, differentiate, isolate v, read off J). The bias term
 * covers explicit time dependence -- a motor's target speed is a bias.
 *
 * The solver finds an impulse magnitude lambda (the Lagrange multiplier) such
 * that applying impulse lambda * J^T through the inverse masses makes Cdot
 * zero:
 *
 *     lambda = -(J M^-1 J^T)^-1 (J . v + bias)
 *
 * J M^-1 J^T is the row's effective mass (inverted). Applying lambda * J^T is
 * the only direction that changes Cdot without doing work against the
 * constraint, which is why constraint forces point along J^T.
 *
 * Everything else is clamping and activation on lambda: a limit row is only
 * active at the limit and its accumulated impulse is clamped one-sided, so it
 * can push but not pull; a rope likewise; a motor is a row whose bias is the
 * target speed and whose impulse is clamped symmetrically by its max
 * force/torque. Soft constraints (springs) add gamma, a compliance term that
 * turns the rigid row into a spring-damper.
 *
 * Rows are solved sequentially (projected Gauss-Seidel / sequential impulses),
 * warm-started from last step's accumulated impulse. Rows that converge too
 * slowly sequentially -- point coincidence with a long lever arm, where the x
 * and y rows fight through the angular terms -- are solved as a coupled group,
 * with the small matrix K = J M^-1 J^T inverted directly. The position solver
 * (pSolve) is the same machinery with the position error C in place of Cdot:
 * lambda = -(J M^-1 J^T)^-1 C, applied to positions instead of velocities.
 *
 * One scalar constraint row. J is (ax, ay, aAngular, bx, by, bAngular).
 */
export interface ConstraintRow {
    ax: number;
    ay: number;
    aAngular: number;
    bx: number;
    by: number;
    bAngular: number;
    /** Extra bodies for coupled joints (up to 4 bodies per row). */
    cx: number;
    cy: number;
    cAngular: number;
    dx: number;
    dy: number;
    dAngular: number;
    bias: number;
    gamma: number;
    /** Clamp range for the accumulated impulse. */
    minImpulse: number;
    maxImpulse: number;
    impulse: number;
    /** Position error C, refreshed by j for the position solver. */
    error: number;
    active: boolean;
    /** Effective mass, computed by the solver in prepare. */
    mass: number;
    /**
     * Rows sharing a nonzero group are solved coupled (matrix inverse), for
     * constraints where sequential rows converge too slowly (point coincidence
     * with a long lever arm). Grouped rows must be unclamped.
     */
    group: number;
}

export const constraintRow = (group = 0): ConstraintRow => ({
    ax: 0,
    ay: 0,
    aAngular: 0,
    bx: 0,
    by: 0,
    bAngular: 0,
    cx: 0,
    cy: 0,
    cAngular: 0,
    dx: 0,
    dy: 0,
    dAngular: 0,
    bias: 0,
    gamma: 0,
    minImpulse: -Infinity,
    maxImpulse: Infinity,
    impulse: 0,
    error: 0,
    active: true,
    mass: 0,
    group,
});

/**
 * A motor: a constraint row driving a relative velocity (angular for a hinge,
 * along-axis for a slider) toward `value`, with the accumulated impulse clamped
 * to +/- maxImpulse. Mutate fields at will between steps.
 */
export class Motor {
    /** Target relative velocity (rad/s or px/s depending on the joint). */
    value = 0;
    /** Maximum impulse the motor may apply per step. */
    maxImpulse = Infinity;
    enabled = true;
    /** @internal */
    row: ConstraintRow;
    /** @internal */
    prepare: (row: ConstraintRow) => void;

    constructor(define: (row: ConstraintRow) => void) {
        this.row = constraintRow();
        this.prepare = define;
    }
}

/**
 * A joint's scalar coordinate (hinge angle, slider translation, rope length)
 * and its Jacobian with respect to bodyA/bodyB velocities. Coupled joints
 * combine two joints' coordinates.
 */
export interface JointCoordinate {
    value: number;
    ax: number;
    ay: number;
    aAngular: number;
    bx: number;
    by: number;
    bAngular: number;
}

export const jointCoordinate = (): JointCoordinate => ({
    value: 0,
    ax: 0,
    ay: 0,
    aAngular: 0,
    bx: 0,
    by: 0,
    bAngular: 0,
});

/**
 * Base class for joints. A specialized joint only defines its constraint rows
 * (Jacobian, bias, clamp, activation) in j(); the velocity and position
 * iteration bodies live here. See ConstraintRow for the math.
 */
export abstract class Joint<T> {
    // Readonly: the world caches the non-colliding pair key from these at
    // addJoint time, so mutating them afterwards would desync that cache.
    readonly bodyA: Body<T>;
    readonly bodyB: Body<T>;
    readonly collideConnected: boolean;
    /** Extra bodies a coupled joint's rows may act on. */
    bodyC?: Body<T>;
    bodyD?: Body<T>;
    protected rows: ConstraintRow[] = [];
    #motors: Motor[] = [];
    // Scratch for the grouped solve (groups are at most 3 rows), so the
    // velocity/position iterations allocate nothing.
    #groupRows: ConstraintRow[] = [undefined!, undefined!, undefined!];
    #k = new Float64Array(9);
    #rhs = new Float64Array(3);
    #lambda = new Float64Array(3);

    constructor(options: JointOptions<T>) {
        this.bodyA = options.bodyA;
        this.bodyB = options.bodyB;
        this.collideConnected = options.collideConnected ?? false;
    }

    /**
     * Refresh row Jacobians, biases, activation, and position errors from
     * current body state. Called in prepare and before each position
     * iteration.
     */
    protected abstract j(dt: number): void;

    /**
     * Fill out with this joint's coordinate and Jacobian; return false if the
     * joint has no scalar coordinate to couple.
     */
    coordinate(_out: JointCoordinate): boolean {
        return false;
    }

    /**
     * Add a motor row to this joint and return its handle: `const motor =
     * joint.addMotor(); motor.value = 2;` The define callback sets the row's
     * Jacobian from current state each step; specialized joints override
     * addMotor() with their own Jacobian. Motor rows solve before the joint's
     * structural rows, as in Box2D.
     */
    addMotor(define: (row: ConstraintRow) => void): Motor {
        const motor = new Motor(define);
        this.#motors.push(motor);
        return motor;
    }

    prepare(dt: number) {
        this.j(dt);
        for (let i = 0; i < this.#motors.length; i++) {
            const motor = this.#motors[i]!;
            motor.prepare(motor.row);
            motor.row.bias = -motor.value;
            motor.row.minImpulse = -motor.maxImpulse;
            motor.row.maxImpulse = motor.maxImpulse;
            motor.row.error = 0;
            motor.row.active = motor.enabled;
            motor.row.mass = this.#effectiveMass(motor.row);
            if (motor.row.active) {
                this.#applyRowImpulse(motor.row, motor.row.impulse);
            } else {
                motor.row.impulse = 0;
            }
        }
        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i]!;
            row.mass = this.#effectiveMass(row);
            if (!row.active) {
                row.impulse = 0;
                continue;
            }
            this.#applyRowImpulse(row, row.impulse);
        }
    }

    vSolve() {
        for (let i = 0; i < this.#motors.length; i++) {
            this.#solveRow(this.#motors[i]!.row);
        }
        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i]!;
            if (row.group !== 0) {
                i = this.#solveGroup(i, false) - 1;
                continue;
            }
            this.#solveRow(row);
        }
    }

    #solveRow(row: ConstraintRow) {
        if (!row.active) return;
        const cDot =
            row.ax * this.bodyA.vel.x +
            row.ay * this.bodyA.vel.y +
            row.aAngular * this.bodyA.omega +
            row.bx * this.bodyB.vel.x +
            row.by * this.bodyB.vel.y +
            row.bAngular * this.bodyB.omega +
            (this.bodyC
                ? row.cx * this.bodyC.vel.x +
                  row.cy * this.bodyC.vel.y +
                  row.cAngular * this.bodyC.omega
                : 0) +
            (this.bodyD
                ? row.dx * this.bodyD.vel.x +
                  row.dy * this.bodyD.vel.y +
                  row.dAngular * this.bodyD.omega
                : 0);
        let lambda = -row.mass * (cDot + row.bias + row.gamma * row.impulse);
        const oldImpulse = row.impulse;
        row.impulse = Math.max(
            row.minImpulse,
            Math.min(oldImpulse + lambda, row.maxImpulse),
        );
        lambda = row.impulse - oldImpulse;
        this.#applyRowImpulse(row, lambda);
    }

    pSolve(): number {
        this.j(0);
        let maxError = 0;
        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i]!;
            if (row.group !== 0) {
                const end = this.#solveGroup(i, true);
                for (let j = i; j < end; j++) {
                    const error = abs(this.rows[j]!.error);
                    if (error > maxError) maxError = error;
                }
                i = end - 1;
                continue;
            }
            if (!row.active) continue;
            maxError = max(maxError, abs(row.error));
            let lambda = -this.#effectiveMass(row) * row.error;
            // One-sided rows only push in their allowed direction.
            if (row.minImpulse === 0 && lambda < 0) lambda = 0;
            if (row.maxImpulse === 0 && lambda > 0) lambda = 0;
            if (lambda === 0) continue;
            const a = this.bodyA;
            const b = this.bodyB;
            a.pos.x += lambda * row.ax * a.invMass;
            a.pos.y += lambda * row.ay * a.invMass;
            a.theta += lambda * row.aAngular * a.invInertia;
            b.pos.x += lambda * row.bx * b.invMass;
            b.pos.y += lambda * row.by * b.invMass;
            b.theta += lambda * row.bAngular * b.invInertia;
            const c = this.bodyC;
            if (c) {
                c.pos.x += lambda * row.cx * c.invMass;
                c.pos.y += lambda * row.cy * c.invMass;
                c.theta += lambda * row.cAngular * c.invInertia;
            }
            const d = this.bodyD;
            if (d) {
                d.pos.x += lambda * row.dx * d.invMass;
                d.pos.y += lambda * row.dy * d.invMass;
                d.theta += lambda * row.dAngular * d.invInertia;
            }
        }
        return maxError;
    }

    /**
     * Coupled solve for grouped rows: lambda = -K^-1 (J v + bias) for velocity,
     * -K^-1 error for position, K = J M^-1 J^T. Groups are at most 3 rows.
     * Returns max position error for the position pass.
     */
    #solveGroup(start: number, position: boolean): number {
        const rows = this.rows;
        const group = rows[start]!.group;
        let end = start;
        while (end < rows.length && rows[end]!.group === group) end++;
        if (!rows[start]!.active) return end;
        const a = this.bodyA;
        const b = this.bodyB;
        // Drop rows with zero effective mass (e.g. the angle row of a weld
        // or prismatic joint between fixedRotation/static bodies): their
        // Jacobian is zero through M^-1, so they contribute nothing, but
        // keeping them makes K singular and the whole group unsolvable.
        let n = 0;
        for (let i = start; i < end; i++) {
            const row = rows[i]!;
            const diag =
                a.invMass * (row.ax * row.ax + row.ay * row.ay) +
                a.invInertia * row.aAngular * row.aAngular +
                b.invMass * (row.bx * row.bx + row.by * row.by) +
                b.invInertia * row.bAngular * row.bAngular;
            if (diag > 0) this.#groupRows[n++] = row;
        }
        if (n === 0) return end;
        const k = this.#k;
        const rhs = this.#rhs;
        for (let i = 0; i < n; i++) {
            const ri = this.#groupRows[i]!;
            rhs[i] = position
                ? -ri.error
                : -(
                      ri.ax * a.vel.x +
                      ri.ay * a.vel.y +
                      ri.aAngular * a.omega +
                      ri.bx * b.vel.x +
                      ri.by * b.vel.y +
                      ri.bAngular * b.omega +
                      ri.bias
                  );
            for (let j = 0; j < n; j++) {
                const rj = this.#groupRows[j]!;
                k[i * n + j] =
                    a.invMass * (ri.ax * rj.ax + ri.ay * rj.ay) +
                    a.invInertia * ri.aAngular * rj.aAngular +
                    b.invMass * (ri.bx * rj.bx + ri.by * rj.by) +
                    b.invInertia * ri.bAngular * rj.bAngular;
            }
        }
        if (!solveLinearSmall(k, n, rhs, this.#lambda)) return end;
        for (let i = 0; i < n; i++) {
            const row = this.#groupRows[i]!;
            const lambda = this.#lambda[i]!;
            if (lambda === 0) continue;
            if (position) {
                a.pos.x += lambda * row.ax * a.invMass;
                a.pos.y += lambda * row.ay * a.invMass;
                a.theta += lambda * row.aAngular * a.invInertia;
                b.pos.x += lambda * row.bx * b.invMass;
                b.pos.y += lambda * row.by * b.invMass;
                b.theta += lambda * row.bAngular * b.invInertia;
            } else {
                row.impulse += lambda;
                this.#applyRowImpulse(row, lambda);
            }
        }
        return end;
    }

    #effectiveMass(row: ConstraintRow): number {
        const a = this.bodyA;
        const b = this.bodyB;
        const c = this.bodyC;
        const d = this.bodyD;
        const invMass =
            a.invMass * (row.ax * row.ax + row.ay * row.ay) +
            a.invInertia * row.aAngular * row.aAngular +
            b.invMass * (row.bx * row.bx + row.by * row.by) +
            b.invInertia * row.bAngular * row.bAngular +
            (c
                ? c.invMass * (row.cx * row.cx + row.cy * row.cy) +
                  c.invInertia * row.cAngular * row.cAngular
                : 0) +
            (d
                ? d.invMass * (row.dx * row.dx + row.dy * row.dy) +
                  d.invInertia * row.dAngular * row.dAngular
                : 0) +
            row.gamma;
        return invMass > 0 ? 1 / invMass : 0;
    }

    #applyRowImpulse(row: ConstraintRow, lambda: number) {
        if (lambda === 0) return;
        const a = this.bodyA;
        const b = this.bodyB;
        a.vel.x += lambda * row.ax * a.invMass;
        a.vel.y += lambda * row.ay * a.invMass;
        a.omega += lambda * row.aAngular * a.invInertia;
        b.vel.x += lambda * row.bx * b.invMass;
        b.vel.y += lambda * row.by * b.invMass;
        b.omega += lambda * row.bAngular * b.invInertia;
        const c = this.bodyC;
        if (c) {
            c.vel.x += lambda * row.cx * c.invMass;
            c.vel.y += lambda * row.cy * c.invMass;
            c.omega += lambda * row.cAngular * c.invInertia;
        }
        const d = this.bodyD;
        if (d) {
            d.vel.x += lambda * row.dx * d.invMass;
            d.vel.y += lambda * row.dy * d.invMass;
            d.omega += lambda * row.dAngular * d.invInertia;
        }
    }

    /** World-space anchor point for a local anchor on a body. */
    protected worldAnchor(body: Body<T>, local: Vec2, out: Vec2): Vec2 {
        const cos = Math.cos(body.theta);
        const sin = Math.sin(body.theta);
        out.x = body.pos.x + local.x * cos - local.y * sin;
        out.y = body.pos.y + local.x * sin + local.y * cos;
        return out;
    }

    /**
     * Set a row to the point-coincidence constraint along unit direction (ux,
     * uy): anchors' relative velocity along u is zero, error is the anchor
     * separation along u.
     */
    protected setPointRow(
        row: ConstraintRow,
        ux: number,
        uy: number,
        rax: number,
        ray: number,
        rbx: number,
        rby: number,
        error: number,
    ) {
        row.ax = -ux;
        row.ay = -uy;
        row.aAngular = -(rax * uy - ray * ux);
        row.bx = ux;
        row.by = uy;
        row.bAngular = rbx * uy - rby * ux;
        row.error = error;
    }
}
