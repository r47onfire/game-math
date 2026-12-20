import { abs, max } from "lib0/math";
import { Vec2 } from "../../linearAlgebra";
import { Body } from "../Body";

export interface JointOptions<T> {
    bodyA: Body<T>;
    bodyB: Body<T>;
    /** Whether the two bodies still collide with each other. @default false */
    collideConnected?: boolean;
}

/**
 * One scalar constraint row: J . v + bias = 0, where v is (velA, omegaA, velB,
 * omegaB) and J is (ax, ay, aAngular, bx, by, bAngular). The solver applies
 * impulse lambda * J^T through the inverse masses. Motors and limits are rows
 * too: a motor is an angular row with bias = -motorSpeed and a symmetric clamp;
 * a limit is a row that is only active at the limit, with a one-sided clamp.
 * Inequality constraints (rope) likewise. Soft constraints (springs) set
 * gamma/bias.
 */
export interface ConstraintRow {
    ax: number;
    ay: number;
    aAngular: number;
    bx: number;
    by: number;
    bAngular: number;
    bias: number;
    gamma: number;
    /** Clamp range for the accumulated impulse. */
    minImpulse: number;
    maxImpulse: number;
    impulse: number;
    /** Position error C, refreshed by updateRows for the position solver. */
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
 * Base class for joints. A specialized joint defines its constraint rows
 * (Jacobian, bias, clamp, activation) in j(); the velocity and position
 * iteration bodies live here. Rows are solved sequentially (Gauss-Seidel, like
 * contacts), so coupled constraints (a hinge's x/y rows) converge over the
 * world's iteration count instead of needing a matrix inverse. Formulations
 * follow Box2D.
 */
export abstract class Joint<T> {
    bodyA: Body<T>;
    bodyB: Body<T>;
    collideConnected: boolean;
    protected rows: ConstraintRow[] = [];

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

    prepare(dt: number) {
        this.j(dt);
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
        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i]!;
            if (row.group !== 0) {
                i = this.#solveGroup(i, false) - 1;
                continue;
            }
            if (!row.active) continue;
            const cDot =
                row.ax * this.bodyA.vel.x +
                row.ay * this.bodyA.vel.y +
                row.aAngular * this.bodyA.omega +
                row.bx * this.bodyB.vel.x +
                row.by * this.bodyB.vel.y +
                row.bAngular * this.bodyB.omega;
            let lambda =
                -row.mass * (cDot + row.bias + row.gamma * row.impulse);
            const oldImpulse = row.impulse;
            row.impulse = Math.max(
                row.minImpulse,
                Math.min(oldImpulse + lambda, row.maxImpulse),
            );
            lambda = row.impulse - oldImpulse;
            this.#applyRowImpulse(row, lambda);
        }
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
        if (rows[start]!.active) {
            const n = end - start;
            const a = this.bodyA;
            const b = this.bodyB;
            // Build K and rhs.
            const k: number[] = [];
            const rhs: number[] = [];
            for (let i = 0; i < n; i++) {
                const ri = rows[start + i]!;
                if (position) {
                    rhs.push(-ri.error);
                } else {
                    rhs.push(
                        -(
                            ri.ax * a.vel.x +
                            ri.ay * a.vel.y +
                            ri.aAngular * a.omega +
                            ri.bx * b.vel.x +
                            ri.by * b.vel.y +
                            ri.bAngular * b.omega +
                            ri.bias
                        ),
                    );
                }
                for (let j = 0; j < n; j++) {
                    const rj = rows[start + j]!;
                    k.push(
                        a.invMass * (ri.ax * rj.ax + ri.ay * rj.ay) +
                            a.invInertia * ri.aAngular * rj.aAngular +
                            b.invMass * (ri.bx * rj.bx + ri.by * rj.by) +
                            b.invInertia * ri.bAngular * rj.bAngular,
                    );
                }
            }
            const lambda = solveLinear(k, rhs, n);
            if (lambda) {
                for (let i = 0; i < n; i++) {
                    const row = rows[start + i]!;
                    if (position) {
                        a.pos.x += lambda[i]! * row.ax * a.invMass;
                        a.pos.y += lambda[i]! * row.ay * a.invMass;
                        a.theta += lambda[i]! * row.aAngular * a.invInertia;
                        b.pos.x += lambda[i]! * row.bx * b.invMass;
                        b.pos.y += lambda[i]! * row.by * b.invMass;
                        b.theta += lambda[i]! * row.bAngular * b.invInertia;
                    } else {
                        row.impulse += lambda[i]!;
                        this.#applyRowImpulse(row, lambda[i]!);
                    }
                }
            }
        }
        return end;
    }

    #effectiveMass(row: ConstraintRow): number {
        const a = this.bodyA;
        const b = this.bodyB;
        const invMass =
            a.invMass * (row.ax * row.ax + row.ay * row.ay) +
            a.invInertia * row.aAngular * row.aAngular +
            b.invMass * (row.bx * row.bx + row.by * row.by) +
            b.invInertia * row.bAngular * row.bAngular +
            row.gamma;
        return invMass > 0 ? 1 / invMass : 0;
    }

    #applyRowImpulse(row: ConstraintRow, lambda: number) {
        const a = this.bodyA;
        const b = this.bodyB;
        a.vel.x += lambda * row.ax * a.invMass;
        a.vel.y += lambda * row.ay * a.invMass;
        a.omega += lambda * row.aAngular * a.invInertia;
        b.vel.x += lambda * row.bx * b.invMass;
        b.vel.y += lambda * row.by * b.invMass;
        b.omega += lambda * row.bAngular * b.invInertia;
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

/** Solve k x = rhs for n <= 3 via Cramer's rule; undefined if singular. */
const solveLinear = (
    k: number[],
    rhs: number[],
    n: number,
): number[] | undefined => {
    if (n === 1) {
        return k[0] !== 0 ? [rhs[0]! / k[0]!] : undefined;
    }
    if (n === 2) {
        const det = k[0]! * k[3]! - k[1]! * k[2]!;
        if (det === 0) return undefined;
        return [
            (rhs[0]! * k[3]! - k[1]! * rhs[1]!) / det,
            (k[0]! * rhs[1]! - rhs[0]! * k[2]!) / det,
        ];
    }
    const det =
        k[0]! * (k[4]! * k[8]! - k[5]! * k[7]!) -
        k[1]! * (k[3]! * k[8]! - k[5]! * k[6]!) +
        k[2]! * (k[3]! * k[7]! - k[4]! * k[6]!);
    if (det === 0) return undefined;
    const invDet = 1 / det;
    return [
        (rhs[0]! * (k[4]! * k[8]! - k[5]! * k[7]!) -
            k[1]! * (rhs[1]! * k[8]! - k[5]! * rhs[2]!) +
            k[2]! * (rhs[1]! * k[7]! - k[4]! * rhs[2]!)) *
            invDet,
        (k[0]! * (rhs[1]! * k[8]! - k[5]! * rhs[2]!) -
            rhs[0]! * (k[3]! * k[8]! - k[5]! * k[6]!) +
            k[2]! * (k[3]! * rhs[2]! - rhs[1]! * k[6]!)) *
            invDet,
        (k[0]! * (k[4]! * rhs[2]! - rhs[1]! * k[7]!) -
            k[1]! * (k[3]! * rhs[2]! - rhs[1]! * k[6]!) +
            rhs[0]! * (k[3]! * k[7]! - k[4]! * k[6]!)) *
            invDet,
    ];
};
