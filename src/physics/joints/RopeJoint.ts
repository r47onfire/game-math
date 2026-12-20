import { min, sqrt } from "lib0/math";
import { Vec2, Vec2_clone } from "../../linearAlgebra";
import { Joint, JointOptions } from "./Joint";

export interface RopeJointOptions<T> extends JointOptions<T> {
    anchorA?: Vec2;
    anchorB?: Vec2;
    /** Maximum anchor distance. Defaults to the current distance. */
    maxLength?: number;
}

/** Like a distance joint, but only pulls when stretched past maxLength. */
export class RopeJoint<T> extends Joint<T> {
    anchorA: Vec2;
    anchorB: Vec2;
    maxLength: number;

    #ux = 0;
    #uy = 0;
    #rax = 0;
    #ray = 0;
    #rbx = 0;
    #rby = 0;
    #mass = 0;
    #impulse = 0;
    #active = false;
    #pA = new Vec2();
    #pB = new Vec2();

    constructor(options: RopeJointOptions<T>) {
        super(options);
        this.anchorA = options.anchorA
            ? Vec2_clone(options.anchorA)
            : new Vec2();
        this.anchorB = options.anchorB
            ? Vec2_clone(options.anchorB)
            : new Vec2();
        if (options.maxLength !== undefined) {
            this.maxLength = options.maxLength;
        } else {
            this.worldAnchor(this.bodyA, this.anchorA, this.#pA);
            this.worldAnchor(this.bodyB, this.anchorB, this.#pB);
            const dx = this.#pB.x - this.#pA.x;
            const dy = this.#pB.y - this.#pA.y;
            this.maxLength = Math.sqrt(dx * dx + dy * dy);
        }
    }

    prepare(_dt: number) {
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
        const dist = Math.sqrt(dx * dx + dy * dy);
        this.#active = dist > this.maxLength;
        if (!this.#active) {
            this.#impulse = 0;
            return;
        }
        dx /= dist;
        dy /= dist;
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
        if (!this.#active) return;
        const a = this.bodyA;
        const b = this.bodyB;
        const dvx =
            b.vel.x - b.omega * this.#rby - (a.vel.x - a.omega * this.#ray);
        const dvy =
            b.vel.y + b.omega * this.#rbx - (a.vel.y + a.omega * this.#rax);
        const cDot = dvx * this.#ux + dvy * this.#uy;
        let impulse = -this.#mass * cDot;
        const oldImpulse = this.#impulse;
        // Rope only pulls: accumulated impulse is clamped to <= 0 in the
        // sign convention where positive pushes the anchors apart... here
        // impulse along +u on B separates, so clamp accumulated to <= 0.
        this.#impulse = min(oldImpulse + impulse, 0);
        impulse = this.#impulse - oldImpulse;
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
        const error = dist - this.maxLength;
        if (error <= 0) return 0;
        dx /= dist;
        dy /= dist;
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
        return error;
    }
}
