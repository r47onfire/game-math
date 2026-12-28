import { max, min } from "lib0/math";
import type { RadiansPerSecond } from "../../angle";
import { cos, sin } from "../../common";
import {
    solveLinearSmall,
    Vec2,
    Vec2_addScaled_m,
    Vec2_dot,
    Vec2_set,
} from "../../linearAlgebra";
import { Body } from "../Body";

/** Options shared by joints: the two bodies and whether they still collide. */
export interface JointOptions<T> {
    /** First body joined. */
    bodyA: Body<T>;
    /** Second body joined. */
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
 * force/torque. Soft constraints give the row a stiffness in hertz and a
 * damping ratio (see ConstraintRow.hertz).
 *
 * Rows are solved sequentially (projected Gauss-Seidel / sequential impulses)
 * once per substep, warm-started from last step's accumulated impulse. Rows
 * that converge too slowly sequentially -- point coincidence with a long lever
 * arm, where the x and y rows fight through the angular terms -- are solved as
 * a coupled group, with the small matrix K = J M^-1 J^T inverted directly.
 *
 * One scalar constraint row. J is (ax, ay, aAngular, bx, by, bAngular).
 */
export class ConstraintRow {
    /** Jacobian linear coefficients for bodyA. */
    a = new Vec2();
    /** Jacobian angular coefficient for bodyA. */
    aAngular = 0;
    /** Jacobian linear coefficients for bodyB. */
    b = new Vec2();
    /** Jacobian angular coefficient for bodyB. */
    bAngular = 0;
    /**
     * Extra bodies beyond bodyA/bodyB (coupled joints), parallel to
     * Joint.extraBodies.
     */
    extra: Vec2[] = [];
    /** Jacobian angular coefficients for extra bodies, parallel to extra. */
    extraAngular: number[] = [];
    /** Velocity bias term: the row drives J.v + bias to 0. */
    bias = 0;
    /**
     * Soft-constraint stiffness (Box2D v3 style): the row is a spring-damper
     * with this frequency/damping, solved in substeps. 0 hertz is a rigid row
     * (motors). Rigid joints default to 60Hz, damping ratio 2: stiff enough
     * that anchor error is sub-pixel under load, soft enough to stay stable at
     * 4 substeps.
     */
    hertz = 60;
    /** Soft-constraint damping ratio. @default 2 */
    dampingRatio = 2;
    /** Soft coefficients derived in prepare from hertz/dampingRatio/substep. */
    massCoeff = 1;
    /**
     * Soft coefficient derived in prepare from hertz/dampingRatio/substep
     * length.
     */
    impulseCoeff = 0;
    /**
     * Soft coefficient derived in prepare from hertz/dampingRatio/substep
     * length.
     */
    biasCoeff = 0;
    /** Clamp range for the accumulated impulse. */
    minImpulse = -Infinity;
    /** Upper clamp for the accumulated impulse (minImpulse is the lower clamp). */
    maxImpulse = Infinity;
    /** Accumulated impulse, warm-started from the previous step. */
    impulse = 0;
    /** Position error C, refreshed by j for the position solver. */
    error = 0;
    /** Whether the row participates in the current substep. */
    active = true;
    /** Effective mass, computed by the solver in prepare. */
    mass = 0;
    /**
     * Rows sharing a nonzero group are solved coupled (matrix inverse), for
     * constraints where sequential rows converge too slowly (point coincidence
     * with a long lever arm). Grouped rows must be unclamped.
     */
    constructor(public group = 0) {}
}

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
    /** False makes the motor row inactive. @default true */
    enabled = true;
    /** @internal */
    row: ConstraintRow;
    /** @internal */
    prepare: (row: ConstraintRow) => void;

    constructor(define: (row: ConstraintRow) => void) {
        this.row = new ConstraintRow();
        this.row.hertz = 0; // motors are rigid velocity rows
        this.prepare = define;
    }
}

/**
 * A joint's scalar coordinate (hinge angle, slider translation, rope length)
 * and its Jacobian with respect to bodyA/bodyB velocities. Coupled joints
 * combine two joints' coordinates.
 */
export class JointCoordinate {
    /**
     * Coordinate value: radians for hinge-like joints, pixels for
     * slider/rope-like joints.
     */
    value = 0;
    /** Jacobian linear coefficients for bodyA (d(value)/d(velA)). */
    a = new Vec2();
    /** Jacobian angular coefficient for bodyA (d(value)/d(omegaA)). */
    aAngular = 0;
    /** Jacobian linear coefficients for bodyB (d(value)/d(velB)). */
    b = new Vec2();
    /** Jacobian angular coefficient for bodyB (d(value)/d(omegaB)). */
    bAngular = 0;
}

/**
 * Base class for joints. A specialized joint only defines its constraint rows
 * (Jacobian, bias, clamp, activation) in j(); the velocity and position
 * iteration bodies live here. See ConstraintRow for the math.
 */
export abstract class Joint<T> {
    // Readonly: the world caches the non-colliding pair key from these at
    // addJoint time, so mutating them afterwards would desync that cache.
    /**
     * First body joined (readonly: the world caches the non-colliding pair from
     * it).
     */
    readonly bodyA: Body<T>;
    /**
     * Second body joined (readonly: the world caches the non-colliding pair
     * from it).
     */
    readonly bodyB: Body<T>;
    /** Whether the two bodies still collide with each other. @default false */
    readonly collideConnected: boolean;
    /** Extra bodies a coupled joint's rows may act on. */
    extraBodies: Body<T>[] = [];
    protected rows: ConstraintRow[] = [];
    #motor: Motor | undefined;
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
     * Refresh row Jacobians, activation, and position errors from current body
     * state. Called in prepare, once per substep.
     */
    protected abstract j(dt: number): void;

    /**
     * Fill out with this joint's coordinate and Jacobian; return false if the
     * joint has no scalar coordinate to couple.
     */
    coordinate(_out: JointCoordinate): boolean {
        return false;
    }

    /** Whether removing this body should also remove this joint. */
    referencesBody(body: Body<T>): boolean {
        return (
            body === this.bodyA ||
            body === this.bodyB ||
            this.extraBodies.indexOf(body) >= 0
        );
    }

    /** Whether removing that joint should also remove this joint. */
    referencesJoint(_joint: Joint<T>): boolean {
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
        return (this.#motor ??= new Motor(define));
    }

    /**
     * @internal Refresh rows and motor for a substep of dt seconds and
     * warm-start impulses (scaled by impulseScale).
     */
    prepare(dt: number, impulseScale = 1) {
        this.j(dt);
        const motor = this.#motor;
        if (motor) {
            motor.prepare(motor.row);
            const row = motor.row;
            row.bias = -motor.value;
            row.minImpulse = -motor.maxImpulse * impulseScale;
            row.maxImpulse = motor.maxImpulse * impulseScale;
            row.error = 0;
            row.active = motor.enabled;
            row.mass = this.#effectiveMass(row);
            if (row.active) {
                this.#applyRowImpulse(row, row.impulse);
            } else {
                row.impulse = 0;
            }
        }
        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i]!;
            row.mass = this.#effectiveMass(row);
            if (row.hertz > 0 && dt > 0) {
                // Soft coefficients (Catto's formulation): with
                // omega = 2*pi*hertz, a1 = 2*zeta + h*omega,
                // a2 = h*omega*a1, a3 = 1/(1+a2):
                //   bias = (omega/a1) * error   (velocity bias)
                //   deltaImpulse = -mass*(a2*a3)*(Cdot + bias) - a3*impulse
                const omega = 2 * Math.PI * row.hertz;
                // One-sided rows (limits, ropes) are contacts in
                // disguise: contact-grade damping, or they bounce off
                // the limit and drift away once the row deactivates.
                const zeta =
                    row.minImpulse === 0 || row.maxImpulse === 0
                        ? max(row.dampingRatio, 10)
                        : row.dampingRatio;
                const a1 = 2 * zeta + dt * omega;
                const a2 = dt * omega * a1;
                const a3 = 1 / (1 + a2);
                row.biasCoeff = omega / a1;
                row.massCoeff = a2 * a3;
                row.impulseCoeff = a3;
                // One-sided rows (limits, ropes) only bias back from
                // violation; biasing toward the limit from inside would
                // push the joint off it and then deactivate.
                const violating =
                    row.minImpulse === 0
                        ? min(row.error, 0)
                        : row.maxImpulse === 0
                          ? max(row.error, 0)
                          : row.error;
                row.bias = row.biasCoeff * violating;
            } else {
                row.biasCoeff = 0;
                row.massCoeff = 1;
                row.impulseCoeff = 0;
            }
            if (!row.active) {
                row.impulse = 0;
                continue;
            }
            // Warm start every substep: reapplying last substep's impulse
            // cancels this substep's gravity. One-sided rows too: their
            // accumulated impulse is the soft spring's memory, and
            // resetting it each substep makes stopping distance (and
            // limit overshoot) depend on substep count.
            this.#applyRowImpulse(row, row.impulse);
        }
    }

    /** @internal Solve the motor row, then the constraint rows, once. */
    solve() {
        if (this.#motor) {
            this.#solveRow(this.#motor.row);
        }
        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i]!;
            if (row.group !== 0) {
                i = this.#solveGroup(i) - 1;
                continue;
            }
            this.#solveRow(row);
        }
    }

    #solveRow(row: ConstraintRow) {
        if (!row.active) return;
        const cDot =
            Vec2_dot(row.a, this.bodyA.vel) +
            row.aAngular * this.bodyA.omega +
            Vec2_dot(row.b, this.bodyB.vel) +
            row.bAngular * this.bodyB.omega +
            this.#extraDot(row, false);
        let lambda =
            -row.mass * row.massCoeff * (cDot + row.bias) -
            row.impulseCoeff * row.impulse;
        // One-sided rows (limits, ropes) stop motion into the constraint
        // and return from violation at most at the bias velocity
        // (cDot -> -bias): reversing faster would bounce the joint off
        // its limit, where the row deactivates and it drifts away, but
        // clamping at zero velocity strands it at whatever overshoot it
        // arrived with -- and overshoot grows with substep count.
        if (row.maxImpulse === 0 && cDot >= -row.bias) {
            lambda = Math.max(lambda, -row.mass * (cDot + row.bias));
        } else if (row.minImpulse === 0 && cDot <= -row.bias) {
            lambda = Math.min(lambda, -row.mass * (cDot + row.bias));
        }
        const oldImpulse = row.impulse;
        row.impulse = Math.max(
            row.minImpulse,
            Math.min(oldImpulse + lambda, row.maxImpulse),
        );
        lambda = row.impulse - oldImpulse;
        this.#applyRowImpulse(row, lambda);
    }

    /**
     * Coupled solve for grouped rows: delta = massCoeff * -K^-1 (J v + bias)
     *
     * - ImpulseCoeff * impulse, K = J M^-1 J^T. Groups are at most 3 rows.
     *   Returns the index past the group.
     */
    #solveGroup(start: number): number {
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
                a.invMass * Vec2_dot(row.a, row.a) +
                a.invInertia * row.aAngular * row.aAngular +
                b.invMass * Vec2_dot(row.b, row.b) +
                b.invInertia * row.bAngular * row.bAngular;
            if (diag > 0) this.#groupRows[n++] = row;
        }
        if (n === 0) return end;
        const k = this.#k;
        const rhs = this.#rhs;
        for (let i = 0; i < n; i++) {
            const ri = this.#groupRows[i]!;
            rhs[i] = -(
                Vec2_dot(ri.a, a.vel) +
                ri.aAngular * a.omega +
                Vec2_dot(ri.b, b.vel) +
                ri.bAngular * b.omega +
                ri.bias
            );
            for (let j = 0; j < n; j++) {
                const rj = this.#groupRows[j]!;
                k[i * n + j] =
                    a.invMass * Vec2_dot(ri.a, rj.a) +
                    a.invInertia * ri.aAngular * rj.aAngular +
                    b.invMass * Vec2_dot(ri.b, rj.b) +
                    b.invInertia * ri.bAngular * rj.bAngular;
            }
        }
        if (!solveLinearSmall(k, n, rhs, this.#lambda)) return end;
        for (let i = 0; i < n; i++) {
            const row = this.#groupRows[i]!;
            const lambda =
                row.massCoeff * this.#lambda[i]! -
                row.impulseCoeff * row.impulse;
            if (lambda === 0) continue;
            row.impulse += lambda;
            this.#applyRowImpulse(row, lambda);
        }
        return end;
    }

    #extraDot(row: ConstraintRow, _position: boolean): number {
        let sum = 0;
        for (let e = 0; e < this.extraBodies.length; e++) {
            const body = this.extraBodies[e]!;
            sum +=
                Vec2_dot(row.extra[e]!, body.vel) +
                row.extraAngular[e]! * body.omega;
        }
        return sum;
    }

    #effectiveMass(row: ConstraintRow): number {
        const a = this.bodyA;
        const b = this.bodyB;
        let invMass =
            a.invMass * Vec2_dot(row.a, row.a) +
            a.invInertia * row.aAngular * row.aAngular +
            b.invMass * Vec2_dot(row.b, row.b) +
            b.invInertia * row.bAngular * row.bAngular +
            0;
        for (let e = 0; e < this.extraBodies.length; e++) {
            const body = this.extraBodies[e]!;
            invMass +=
                body.invMass * Vec2_dot(row.extra[e]!, row.extra[e]!) +
                body.invInertia * row.extraAngular[e]! * row.extraAngular[e]!;
        }
        return invMass > 0 ? 1 / invMass : 0;
    }

    #applyRowImpulse(row: ConstraintRow, lambda: number) {
        if (lambda === 0) return;
        const a = this.bodyA;
        const b = this.bodyB;
        Vec2_addScaled_m(a.vel, row.a, lambda * a.invMass, a.vel);
        a.omega = (a.omega +
            lambda * row.aAngular * a.invInertia) as RadiansPerSecond;
        Vec2_addScaled_m(b.vel, row.b, lambda * b.invMass, b.vel);
        b.omega = (b.omega +
            lambda * row.bAngular * b.invInertia) as RadiansPerSecond;
        for (let e = 0; e < this.extraBodies.length; e++) {
            const body = this.extraBodies[e]!;
            Vec2_addScaled_m(
                body.vel,
                row.extra[e]!,
                lambda * body.invMass,
                body.vel,
            );
            body.omega = (body.omega +
                lambda *
                    row.extraAngular[e]! *
                    body.invInertia) as RadiansPerSecond;
        }
    }

    /** World-space anchor point for a local anchor on a body. */
    protected worldAnchor(body: Body<T>, local: Vec2, out: Vec2): Vec2 {
        const cos_ = cos(body.theta);
        const sin_ = sin(body.theta);
        out.x = body.pos.x + local.x * cos_ - local.y * sin_;
        out.y = body.pos.y + local.x * sin_ + local.y * cos_;
        return out;
    }

    /**
     * Fill out with the anchor-distance coordinate (rope/distance length) and
     * its Jacobian.
     */
    protected anchorDistanceCoordinate(
        out: JointCoordinate,
        anchorA: Vec2,
        anchorB: Vec2,
        pA: Vec2,
        pB: Vec2,
    ): boolean {
        const a = this.bodyA;
        const b = this.bodyB;
        this.worldAnchor(a, anchorA, pA);
        this.worldAnchor(b, anchorB, pB);
        const dx = pB.x - pA.x;
        const dy = pB.y - pA.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        out.value = dist;
        Vec2_set(out.a, -ux, -uy);
        out.aAngular = (pA.y - a.pos.y) * ux - (pA.x - a.pos.x) * uy;
        Vec2_set(out.b, ux, uy);
        out.bAngular = (pB.x - b.pos.x) * uy - (pB.y - b.pos.y) * ux;
        return true;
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
        Vec2_set(row.a, -ux, -uy);
        row.aAngular = -(rax * uy - ray * ux);
        Vec2_set(row.b, ux, uy);
        row.bAngular = rbx * uy - rby * ux;
        row.error = error;
    }
}
