import { max, min, sqrt } from "lib0/math";
import { Vec2, Vec2_clone } from "../../linearAlgebra";
import { clamp } from "../../misc";
import { Joint, JointOptions } from "./Joint";

export interface RevoluteJointOptions<T> extends JointOptions<T> {
    /** World-space hinge point; anchors are derived from it. */
    anchor?: Vec2;
    anchorA?: Vec2;
    anchorB?: Vec2;
    /** Angle limits in radians, relative to the initial angle difference. */
    lowerAngle?: number;
    upperAngle?: number;
    enableLimit?: boolean;
    /** Motor target angular velocity, rad/s. */
    motorSpeed?: number;
    /** Maximum motor torque impulse per step. */
    maxMotorTorque?: number;
    enableMotor?: boolean;
}

/**
 * Hinge: anchor points coincide, bodies rotate freely (with optional angle
 * limits and motor).
 */
export class RevoluteJoint<T> extends Joint<T> {
    anchorA: Vec2;
    anchorB: Vec2;
    lowerAngle: number;
    upperAngle: number;
    enableLimit: boolean;
    motorSpeed: number;
    maxMotorTorque: number;
    enableMotor: boolean;
    #referenceAngle: number;

    #rax = 0;
    #ray = 0;
    #rbx = 0;
    #rby = 0;
    // Inverse 2x2 point-constraint mass matrix.
    #m00 = 0;
    #m01 = 0;
    #m11 = 0;
    #impulseX = 0;
    #impulseY = 0;
    #limitImpulse = 0;
    #motorImpulse = 0;
    #limitState = 0; // -1 lower, 0 inactive, 1 upper, 2 both
    #pA = new Vec2();
    #pB = new Vec2();

    constructor(options: RevoluteJointOptions<T>) {
        super(options);
        const a = this.bodyA;
        const b = this.bodyB;
        if (options.anchor) {
            this.anchorA = localAnchor(a, options.anchor);
            this.anchorB = localAnchor(b, options.anchor);
        } else {
            this.anchorA = options.anchorA
                ? Vec2_clone(options.anchorA)
                : new Vec2();
            this.anchorB = options.anchorB
                ? Vec2_clone(options.anchorB)
                : new Vec2();
        }
        this.#referenceAngle = b.theta - a.theta;
        this.lowerAngle = options.lowerAngle ?? 0;
        this.upperAngle = options.upperAngle ?? 0;
        this.enableLimit = options.enableLimit ?? false;
        this.motorSpeed = options.motorSpeed ?? 0;
        this.maxMotorTorque = options.maxMotorTorque ?? 0;
        this.enableMotor = options.enableMotor ?? false;
    }

    get jointAngle() {
        return this.bodyB.theta - this.bodyA.theta - this.#referenceAngle;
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
        const invMassSum = a.invMass + b.invMass;
        const k00 =
            invMassSum +
            a.invInertia * this.#ray * this.#ray +
            b.invInertia * this.#rby * this.#rby;
        const k01 =
            -a.invInertia * this.#rax * this.#ray -
            b.invInertia * this.#rbx * this.#rby;
        const k11 =
            invMassSum +
            a.invInertia * this.#rax * this.#rax +
            b.invInertia * this.#rbx * this.#rbx;
        const det = k00 * k11 - k01 * k01;
        if (det !== 0) {
            this.#m00 = k11 / det;
            this.#m01 = -k01 / det;
            this.#m11 = k00 / det;
        } else {
            this.#m00 = this.#m01 = this.#m11 = 0;
        }
        if (this.enableLimit) {
            const angle = this.jointAngle;
            if (this.upperAngle - this.lowerAngle < 0.01) {
                this.#limitState = 2;
            } else if (angle <= this.lowerAngle) {
                if (this.#limitState !== -1) this.#limitImpulse = 0;
                this.#limitState = -1;
            } else if (angle >= this.upperAngle) {
                if (this.#limitState !== 1) this.#limitImpulse = 0;
                this.#limitState = 1;
            } else {
                this.#limitState = 0;
                this.#limitImpulse = 0;
            }
        }
        // Warm start.
        this.applyImpulse(
            a,
            -this.#impulseX,
            -this.#impulseY,
            this.#rax,
            this.#ray,
        );
        this.applyImpulse(
            b,
            this.#impulseX,
            this.#impulseY,
            this.#rbx,
            this.#rby,
        );
        if (this.enableMotor) {
            a.omega -= this.#motorImpulse * a.invInertia;
            b.omega += this.#motorImpulse * b.invInertia;
        }
        if (this.enableLimit && this.#limitState !== 0) {
            a.omega -= this.#limitImpulse * a.invInertia;
            b.omega += this.#limitImpulse * b.invInertia;
        }
    }

    vSolve() {
        const a = this.bodyA;
        const b = this.bodyB;
        if (this.enableMotor && this.#limitState !== 2) {
            const cDot = b.omega - a.omega - this.motorSpeed;
            const invInertia = a.invInertia + b.invInertia;
            let impulse = invInertia > 0 ? -cDot / invInertia : 0;
            const oldImpulse = this.#motorImpulse;
            const maxImpulse = this.maxMotorTorque;
            this.#motorImpulse = clamp(
                oldImpulse + impulse,
                -maxImpulse,
                maxImpulse,
            );
            impulse = this.#motorImpulse - oldImpulse;
            a.omega -= impulse * a.invInertia;
            b.omega += impulse * b.invInertia;
        }
        if (this.enableLimit && this.#limitState !== 0) {
            const cDot = b.omega - a.omega;
            const invInertia = a.invInertia + b.invInertia;
            let impulse = invInertia > 0 ? -cDot / invInertia : 0;
            if (this.#limitState === -1) {
                const oldImpulse = this.#limitImpulse;
                this.#limitImpulse = max(oldImpulse + impulse, 0);
                impulse = this.#limitImpulse - oldImpulse;
            } else if (this.#limitState === 1) {
                const oldImpulse = this.#limitImpulse;
                this.#limitImpulse = min(oldImpulse + impulse, 0);
                impulse = this.#limitImpulse - oldImpulse;
            }
            a.omega -= impulse * a.invInertia;
            b.omega += impulse * b.invInertia;
        }
        // Point constraint.
        const dvx =
            b.vel.x - b.omega * this.#rby - (a.vel.x - a.omega * this.#ray);
        const dvy =
            b.vel.y + b.omega * this.#rbx - (a.vel.y + a.omega * this.#rax);
        const ix = -(this.#m00 * dvx + this.#m01 * dvy);
        const iy = -(this.#m01 * dvx + this.#m11 * dvy);
        this.#impulseX += ix;
        this.#impulseY += iy;
        this.applyImpulse(a, -ix, -iy, this.#rax, this.#ray);
        this.applyImpulse(b, ix, iy, this.#rbx, this.#rby);
    }

    pSolve(): number {
        const a = this.bodyA;
        const b = this.bodyB;
        let angularError = 0;
        if (this.enableLimit && this.#limitState !== 0) {
            const angle = this.jointAngle;
            let correction = 0;
            if (this.#limitState === -1) {
                correction = angle - this.lowerAngle;
                angularError = Math.max(this.lowerAngle - angle, 0);
            } else if (this.#limitState === 1) {
                correction = angle - this.upperAngle;
                angularError = Math.max(angle - this.upperAngle, 0);
            } else if (this.#limitState === 2) {
                correction = angle - this.lowerAngle;
                angularError = Math.abs(correction);
            }
            const invInertia = a.invInertia + b.invInertia;
            if (invInertia > 0) {
                const impulse = -correction / invInertia;
                a.theta -= impulse * a.invInertia;
                b.theta += impulse * b.invInertia;
            }
        }
        this.worldAnchor(a, this.anchorA, this.#pA);
        this.worldAnchor(b, this.anchorB, this.#pB);
        const rax = this.#pA.x - a.pos.x;
        const ray = this.#pA.y - a.pos.y;
        const rbx = this.#pB.x - b.pos.x;
        const rby = this.#pB.y - b.pos.y;
        const cx = this.#pB.x - this.#pA.x;
        const cy = this.#pB.y - this.#pA.y;
        const invMassSum = a.invMass + b.invMass;
        const k00 =
            invMassSum + a.invInertia * ray * ray + b.invInertia * rby * rby;
        const k01 = -a.invInertia * rax * ray - b.invInertia * rbx * rby;
        const k11 =
            invMassSum + a.invInertia * rax * rax + b.invInertia * rbx * rbx;
        const det = k00 * k11 - k01 * k01;
        if (det === 0) return angularError;
        const ix = -(k11 * cx - k01 * cy) / det;
        const iy = -(-k01 * cx + k00 * cy) / det;
        a.pos.x -= ix * a.invMass;
        a.pos.y -= iy * a.invMass;
        a.theta -= (rax * iy - ray * ix) * a.invInertia;
        b.pos.x += ix * b.invMass;
        b.pos.y += iy * b.invMass;
        b.theta += (rbx * iy - rby * ix) * b.invInertia;
        return max(sqrt(cx * cx + cy * cy), angularError);
    }
}

const localAnchor = (body: { pos: Vec2; theta: number }, world: Vec2): Vec2 => {
    const dx = world.x - body.pos.x;
    const dy = world.y - body.pos.y;
    const cos = Math.cos(body.theta);
    const sin = Math.sin(body.theta);
    return new Vec2(dx * cos + dy * sin, -dx * sin + dy * cos);
};
