import { abs, max, min } from "lib0/math";
import { Vec2, Vec2_clone } from "../../linearAlgebra";
import { clamp } from "../../misc";
import { Joint, JointOptions } from "./Joint";

export interface PrismaticJointOptions<T> extends JointOptions<T> {
    anchorA?: Vec2;
    anchorB?: Vec2;
    /** Slide axis in body A's local frame. @default (1, 0) */
    axis?: Vec2;
    /** Translation limits along the axis, pixels. */
    lowerTranslation?: number;
    upperTranslation?: number;
    enableLimit?: boolean;
    /** Motor target speed along the axis, px/s. */
    motorSpeed?: number;
    maxMotorForce?: number;
    enableMotor?: boolean;
}

/** Slider: bodies keep their relative angle and translate along one axis. */
export class PrismaticJoint<T> extends Joint<T> {
    anchorA: Vec2;
    anchorB: Vec2;
    axis: Vec2;
    lowerTranslation: number;
    upperTranslation: number;
    enableLimit: boolean;
    motorSpeed: number;
    maxMotorForce: number;
    enableMotor: boolean;
    #referenceAngle: number;

    #axisX = 1;
    #axisY = 0;
    #perpX = 0;
    #perpY = 1;
    #rax = 0;
    #ray = 0;
    #rbx = 0;
    #rby = 0;
    // 2x2 mass for (perpendicular, angular) constraint.
    #m00 = 0;
    #m01 = 0;
    #m11 = 0;
    #impulsePerp = 0;
    #impulseAngular = 0;
    #motorMass = 0;
    #motorImpulse = 0;
    #limitMass = 0;
    #limitImpulse = 0;
    #limitState = 0;
    #pA = new Vec2();
    #pB = new Vec2();

    constructor(options: PrismaticJointOptions<T>) {
        super(options);
        this.anchorA = options.anchorA
            ? Vec2_clone(options.anchorA)
            : new Vec2();
        this.anchorB = options.anchorB
            ? Vec2_clone(options.anchorB)
            : new Vec2();
        const axis = options.axis ?? new Vec2(1, 0);
        const len = Math.sqrt(axis.x * axis.x + axis.y * axis.y) || 1;
        this.axis = new Vec2(axis.x / len, axis.y / len);
        this.#referenceAngle = this.bodyB.theta - this.bodyA.theta;
        this.lowerTranslation = options.lowerTranslation ?? 0;
        this.upperTranslation = options.upperTranslation ?? 0;
        this.enableLimit = options.enableLimit ?? false;
        this.motorSpeed = options.motorSpeed ?? 0;
        this.maxMotorForce = options.maxMotorForce ?? 0;
        this.enableMotor = options.enableMotor ?? false;
    }

    get jointTranslation() {
        const a = this.bodyA;
        const b = this.bodyB;
        this.worldAnchor(a, this.anchorA, this.#pA);
        this.worldAnchor(b, this.anchorB, this.#pB);
        const cos = Math.cos(a.theta);
        const sin = Math.sin(a.theta);
        const axisX = this.axis.x * cos - this.axis.y * sin;
        const axisY = this.axis.x * sin + this.axis.y * cos;
        return (
            (this.#pB.x - this.#pA.x) * axisX +
            (this.#pB.y - this.#pA.y) * axisY
        );
    }

    prepare() {
        const a = this.bodyA;
        const b = this.bodyB;
        this.worldAnchor(a, this.anchorA, this.#pA);
        this.worldAnchor(b, this.anchorB, this.#pB);
        this.#rax = this.#pA.x - a.pos.x;
        this.#ray = this.#pA.y - a.pos.y;
        this.#rbx = this.#pB.x - b.pos.x;
        this.#rby = this.#pB.y - b.pos.y;
        const cos = Math.cos(a.theta);
        const sin = Math.sin(a.theta);
        this.#axisX = this.axis.x * cos - this.axis.y * sin;
        this.#axisY = this.axis.x * sin + this.axis.y * cos;
        this.#perpX = -this.#axisY;
        this.#perpY = this.#axisX;

        const invMassSum = a.invMass + b.invMass;
        const rnA = this.#rax * this.#perpY - this.#ray * this.#perpX;
        const rnB = this.#rbx * this.#perpY - this.#rby * this.#perpX;
        const k00 =
            invMassSum + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
        const k01 = a.invInertia * rnA + b.invInertia * rnB;
        const k11 = a.invInertia + b.invInertia;
        const det = k00 * k11 - k01 * k01;
        if (det !== 0) {
            this.#m00 = k11 / det;
            this.#m01 = -k01 / det;
            this.#m11 = k00 / det;
        } else {
            this.#m00 = this.#m01 = this.#m11 = 0;
        }
        const raAxis = this.#rax * this.#axisY - this.#ray * this.#axisX;
        const rbAxis = this.#rbx * this.#axisY - this.#rby * this.#axisX;
        const invMotorMass =
            invMassSum +
            a.invInertia * raAxis * raAxis +
            b.invInertia * rbAxis * rbAxis;
        this.#motorMass = invMotorMass > 0 ? 1 / invMotorMass : 0;
        this.#limitMass = this.#motorMass;

        if (this.enableLimit) {
            const translation = this.jointTranslation;
            if (this.upperTranslation - this.lowerTranslation < 0.01) {
                this.#limitState = 2;
            } else if (translation <= this.lowerTranslation) {
                if (this.#limitState !== -1) this.#limitImpulse = 0;
                this.#limitState = -1;
            } else if (translation >= this.upperTranslation) {
                if (this.#limitState !== 1) this.#limitImpulse = 0;
                this.#limitState = 1;
            } else {
                this.#limitState = 0;
                this.#limitImpulse = 0;
            }
        }
        // Warm start.
        const ix =
            this.#impulsePerp * this.#perpX +
            (this.#motorImpulse + this.#limitImpulse) * this.#axisX;
        const iy =
            this.#impulsePerp * this.#perpY +
            (this.#motorImpulse + this.#limitImpulse) * this.#axisY;
        this.applyImpulse(a, -ix, -iy, this.#rax, this.#ray);
        this.applyImpulse(b, ix, iy, this.#rbx, this.#rby);
        a.omega -= this.#impulseAngular * a.invInertia;
        b.omega += this.#impulseAngular * b.invInertia;
    }

    vSolve() {
        const a = this.bodyA;
        const b = this.bodyB;
        // Motor and limit along the axis.
        const dvx =
            b.vel.x - b.omega * this.#rby - (a.vel.x - a.omega * this.#ray);
        const dvy =
            b.vel.y + b.omega * this.#rbx - (a.vel.y + a.omega * this.#rax);
        if (this.enableMotor && this.#limitState !== 2) {
            const cDot =
                dvx * this.#axisX + dvy * this.#axisY - this.motorSpeed;
            let impulse = -this.#motorMass * cDot;
            const oldImpulse = this.#motorImpulse;
            this.#motorImpulse = clamp(
                oldImpulse + impulse,
                -this.maxMotorForce,
                this.maxMotorForce,
            );
            impulse = this.#motorImpulse - oldImpulse;
            this.applyImpulse(
                a,
                -impulse * this.#axisX,
                -impulse * this.#axisY,
                this.#rax,
                this.#ray,
            );
            this.applyImpulse(
                b,
                impulse * this.#axisX,
                impulse * this.#axisY,
                this.#rbx,
                this.#rby,
            );
        }
        if (this.enableLimit && this.#limitState !== 0) {
            const dvx2 =
                b.vel.x - b.omega * this.#rby - (a.vel.x - a.omega * this.#ray);
            const dvy2 =
                b.vel.y + b.omega * this.#rbx - (a.vel.y + a.omega * this.#rax);
            const cDot = dvx2 * this.#axisX + dvy2 * this.#axisY;
            let impulse = -this.#limitMass * cDot;
            if (this.#limitState === -1) {
                const oldImpulse = this.#limitImpulse;
                this.#limitImpulse = max(oldImpulse + impulse, 0);
                impulse = this.#limitImpulse - oldImpulse;
            } else if (this.#limitState === 1) {
                const oldImpulse = this.#limitImpulse;
                this.#limitImpulse = min(oldImpulse + impulse, 0);
                impulse = this.#limitImpulse - oldImpulse;
            }
            this.applyImpulse(
                a,
                -impulse * this.#axisX,
                -impulse * this.#axisY,
                this.#rax,
                this.#ray,
            );
            this.applyImpulse(
                b,
                impulse * this.#axisX,
                impulse * this.#axisY,
                this.#rbx,
                this.#rby,
            );
        }
        // Perpendicular + angular constraint.
        const dvx3 =
            b.vel.x - b.omega * this.#rby - (a.vel.x - a.omega * this.#ray);
        const dvy3 =
            b.vel.y + b.omega * this.#rbx - (a.vel.y + a.omega * this.#rax);
        const cDotPerp = dvx3 * this.#perpX + dvy3 * this.#perpY;
        const cDotAngular = b.omega - a.omega;
        const impulsePerp = -(this.#m00 * cDotPerp + this.#m01 * cDotAngular);
        const impulseAngular = -(
            this.#m01 * cDotPerp +
            this.#m11 * cDotAngular
        );
        this.#impulsePerp += impulsePerp;
        this.#impulseAngular += impulseAngular;
        this.applyImpulse(
            a,
            -impulsePerp * this.#perpX,
            -impulsePerp * this.#perpY,
            this.#rax,
            this.#ray,
        );
        this.applyImpulse(
            b,
            impulsePerp * this.#perpX,
            impulsePerp * this.#perpY,
            this.#rbx,
            this.#rby,
        );
        a.omega -= impulseAngular * a.invInertia;
        b.omega += impulseAngular * b.invInertia;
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
        const cos = Math.cos(a.theta);
        const sin = Math.sin(a.theta);
        const axisX = this.axis.x * cos - this.axis.y * sin;
        const axisY = this.axis.x * sin + this.axis.y * cos;
        const perpX = -axisY;
        const perpY = axisX;
        const dx = this.#pB.x - this.#pA.x;
        const dy = this.#pB.y - this.#pA.y;

        let limitError = 0;
        if (this.enableLimit && this.#limitState !== 0) {
            const translation = dx * axisX + dy * axisY;
            let correction = 0;
            if (this.#limitState === -1) {
                correction = translation - this.lowerTranslation;
                limitError = max(this.lowerTranslation - translation, 0);
            } else if (this.#limitState === 1) {
                correction = translation - this.upperTranslation;
                limitError = max(translation - this.upperTranslation, 0);
            } else if (this.#limitState === 2) {
                correction = translation - this.lowerTranslation;
                limitError = abs(correction);
            }
            const raAxis = rax * axisY - ray * axisX;
            const rbAxis = rbx * axisY - rby * axisX;
            const invMass =
                a.invMass +
                b.invMass +
                a.invInertia * raAxis * raAxis +
                b.invInertia * rbAxis * rbAxis;
            if (invMass > 0) {
                const impulse = -correction / invMass;
                a.pos.x -= impulse * axisX * a.invMass;
                a.pos.y -= impulse * axisY * a.invMass;
                a.theta -= impulse * raAxis * a.invInertia;
                b.pos.x += impulse * axisX * b.invMass;
                b.pos.y += impulse * axisY * b.invMass;
                b.theta += impulse * rbAxis * b.invInertia;
            }
        }

        const cPerp = dx * perpX + dy * perpY;
        const cAngular = b.theta - a.theta - this.#referenceAngle;
        const invMassSum = a.invMass + b.invMass;
        const rnA = rax * perpY - ray * perpX;
        const rnB = rbx * perpY - rby * perpX;
        const k00 =
            invMassSum + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
        const k01 = a.invInertia * rnA + b.invInertia * rnB;
        const k11 = a.invInertia + b.invInertia;
        const det = k00 * k11 - k01 * k01;
        if (det === 0) return limitError;
        const impulsePerp = -(k11 * cPerp - k01 * cAngular) / det;
        const impulseAngular = -(-k01 * cPerp + k00 * cAngular) / det;
        a.pos.x -= impulsePerp * perpX * a.invMass;
        a.pos.y -= impulsePerp * perpY * a.invMass;
        a.theta -= (impulsePerp * rnA + impulseAngular) * a.invInertia;
        b.pos.x += impulsePerp * perpX * b.invMass;
        b.pos.y += impulsePerp * perpY * b.invMass;
        b.theta += (impulsePerp * rnB + impulseAngular) * b.invInertia;
        return max(abs(cPerp), max(abs(cAngular), limitError));
    }
}
