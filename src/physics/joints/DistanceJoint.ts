import { abs, sqrt } from "lib0/math";
import { Vec2, Vec2_clone, Vec2_distance } from "../../linearAlgebra";
import { Joint, JointOptions } from "./Joint";

export interface DistanceJointOptions<T> extends JointOptions<T> {
    anchorA?: Vec2;
    anchorB?: Vec2;
    /** Rest length. Defaults to the current anchor distance. */
    length?: number;
    /** Spring frequency in Hz; 0 (default) is a rigid rod. */
    frequency?: number;
    /** Spring damping ratio. @default 0.7 */
    dampingRatio?: number;
}

/** Keeps two anchor points at a fixed distance (rigid rod or spring). */
export class DistanceJoint<T> extends Joint<T> {
    anchorA: Vec2;
    anchorB: Vec2;
    length: number;
    frequency: number;
    dampingRatio: number;

    #ux = 0;
    #uy = 0;
    #rax = 0;
    #ray = 0;
    #rbx = 0;
    #rby = 0;
    #mass = 0;
    #impulse = 0;
    #gamma = 0;
    #bias = 0;
    #pA = new Vec2();
    #pB = new Vec2();

    constructor(options: DistanceJointOptions<T>) {
        super(options);
        this.anchorA = options.anchorA
            ? Vec2_clone(options.anchorA)
            : new Vec2();
        this.anchorB = options.anchorB
            ? Vec2_clone(options.anchorB)
            : new Vec2();
        this.frequency = options.frequency ?? 0;
        this.dampingRatio = options.dampingRatio ?? 0.7;
        if (options.length !== undefined) {
            this.length = options.length;
        } else {
            this.worldAnchor(this.bodyA, this.anchorA, this.#pA);
            this.worldAnchor(this.bodyB, this.anchorB, this.#pB);
            this.length = Vec2_distance(this.#pA, this.#pB);
        }
    }

    prepare(dt: number) {
        const a = this.bodyA;
        const b = this.bodyB;
        this.worldAnchor(a, this.anchorA, this.#pA);
        this.worldAnchor(b, this.anchorB, this.#pB);
        this.#rax = this.#pA.x - a.pos.x;
        this.#ray = this.#pA.y - a.pos.y;
        this.#rbx = this.#pB.x - b.pos.x;
        this.#rby = this.#pB.y - b.pos.y;
        let dx = this.#pB.x - this.#pA.x;
        let dy = this.#pB.y - this.#pA.y;
        const dist = sqrt(dx * dx + dy * dy);
        if (dist > 0) {
            dx /= dist;
            dy /= dist;
        } else {
            dx = 1;
            dy = 0;
        }
        this.#ux = dx;
        this.#uy = dy;
        const rnA = this.#rax * dy - this.#ray * dx;
        const rnB = this.#rbx * dy - this.#rby * dx;
        const invMass =
            a.invMass +
            b.invMass +
            a.invInertia * rnA * rnA +
            b.invInertia * rnB * rnB;
        this.#mass = invMass > 0 ? 1 / invMass : 0;

        if (this.frequency > 0) {
            // Soft constraint (Box2D): spring-damper via gamma/bias.
            const omega = 2 * Math.PI * this.frequency;
            const d = 2 * this.#mass * this.dampingRatio * omega;
            const k = this.#mass * omega * omega;
            const h = dt;
            this.#gamma = h * (d + h * k) > 0 ? 1 / (h * (d + h * k)) : 0;
            this.#bias = (dist - this.length) * h * k * this.#gamma;
            this.#mass =
                invMass + this.#gamma > 0 ? 1 / (invMass + this.#gamma) : 0;
        } else {
            this.#gamma = 0;
            this.#bias = 0;
        }
        // Warm start.
        this.applyImpulse(
            a,
            -this.#impulse * dx,
            -this.#impulse * dy,
            this.#rax,
            this.#ray,
        );
        this.applyImpulse(
            b,
            this.#impulse * dx,
            this.#impulse * dy,
            this.#rbx,
            this.#rby,
        );
    }

    vSolve() {
        const a = this.bodyA;
        const b = this.bodyB;
        const dvx =
            b.vel.x - b.omega * this.#rby - (a.vel.x - a.omega * this.#ray);
        const dvy =
            b.vel.y + b.omega * this.#rbx - (a.vel.y + a.omega * this.#rax);
        const cDot = dvx * this.#ux + dvy * this.#uy;
        const impulse =
            -this.#mass * (cDot + this.#bias + this.#gamma * this.#impulse);
        this.#impulse += impulse;
        this.applyImpulse(
            a,
            -impulse * this.#ux,
            -impulse * this.#uy,
            this.#rax,
            this.#ray,
        );
        this.applyImpulse(
            b,
            impulse * this.#ux,
            impulse * this.#uy,
            this.#rbx,
            this.#rby,
        );
    }

    pSolve(): number {
        if (this.frequency > 0) return 0;
        const a = this.bodyA;
        const b = this.bodyB;
        this.worldAnchor(a, this.anchorA, this.#pA);
        this.worldAnchor(b, this.anchorB, this.#pB);
        const rax = this.#pA.x - a.pos.x;
        const ray = this.#pA.y - a.pos.y;
        const rbx = this.#pB.x - b.pos.x;
        const rby = this.#pB.y - b.pos.y;
        let dx = this.#pB.x - this.#pA.x;
        let dy = this.#pB.y - this.#pA.y;
        const dist = sqrt(dx * dx + dy * dy);
        if (dist > 0) {
            dx /= dist;
            dy /= dist;
        } else {
            dx = 1;
            dy = 0;
        }
        const error = dist - this.length;
        const rnA = rax * dy - ray * dx;
        const rnB = rbx * dy - rby * dx;
        const invMass =
            a.invMass +
            b.invMass +
            a.invInertia * rnA * rnA +
            b.invInertia * rnB * rnB;
        if (invMass === 0) return 0;
        const impulse = -error / invMass;
        a.pos.x -= impulse * dx * a.invMass;
        a.pos.y -= impulse * dy * a.invMass;
        a.theta -= impulse * rnA * a.invInertia;
        b.pos.x += impulse * dx * b.invMass;
        b.pos.y += impulse * dy * b.invMass;
        b.theta += impulse * rnB * b.invInertia;
        return abs(error);
    }
}
