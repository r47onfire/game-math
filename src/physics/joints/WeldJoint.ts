import { abs, max, sqrt } from "lib0/math";
import { Vec2, Vec2_clone } from "../../linearAlgebra";
import { Joint, JointOptions } from "./Joint";

export interface WeldJointOptions<T> extends JointOptions<T> {
    anchorA?: Vec2;
    anchorB?: Vec2;
}

/** Rigidly fixes two bodies together (anchor points and relative angle). */
export class WeldJoint<T> extends Joint<T> {
    anchorA: Vec2;
    anchorB: Vec2;
    #referenceAngle: number;

    #rax = 0;
    #ray = 0;
    #rbx = 0;
    #rby = 0;
    // 3x3 mass inverse for (x, y, angle), stored row-major.
    #m = new Float64Array(9);
    #impulseX = 0;
    #impulseY = 0;
    #impulseAngular = 0;
    #pA = new Vec2();
    #pB = new Vec2();

    constructor(options: WeldJointOptions<T>) {
        super(options);
        this.anchorA = options.anchorA
            ? Vec2_clone(options.anchorA)
            : new Vec2();
        this.anchorB = options.anchorB
            ? Vec2_clone(options.anchorB)
            : new Vec2();
        this.#referenceAngle = this.bodyB.theta - this.bodyA.theta;
    }

    #computeMassInverse(rax: number, ray: number, rbx: number, rby: number) {
        const a = this.bodyA;
        const b = this.bodyB;
        const invMassSum = a.invMass + b.invMass;
        const k00 =
            invMassSum + a.invInertia * ray * ray + b.invInertia * rby * rby;
        const k01 = -a.invInertia * rax * ray - b.invInertia * rbx * rby;
        const k02 = -a.invInertia * ray - b.invInertia * rby;
        const k11 =
            invMassSum + a.invInertia * rax * rax + b.invInertia * rbx * rbx;
        const k12 = a.invInertia * rax + b.invInertia * rbx;
        const k22 = a.invInertia + b.invInertia;
        // Invert symmetric 3x3 [[k00,k01,k02],[k01,k11,k12],[k02,k12,k22]].
        const det =
            k00 * (k11 * k22 - k12 * k12) -
            k01 * (k01 * k22 - k12 * k02) +
            k02 * (k01 * k12 - k11 * k02);
        const m = this.#m;
        if (det === 0) {
            m.fill(0);
            return;
        }
        const invDet = 1 / det;
        m[0] = (k11 * k22 - k12 * k12) * invDet;
        m[1] = (k02 * k12 - k01 * k22) * invDet;
        m[2] = (k01 * k12 - k02 * k11) * invDet;
        m[3] = m[1]!;
        m[4] = (k00 * k22 - k02 * k02) * invDet;
        m[5] = (k02 * k01 - k00 * k12) * invDet;
        m[6] = m[2]!;
        m[7] = m[5]!;
        m[8] = (k00 * k11 - k01 * k01) * invDet;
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
        this.#computeMassInverse(this.#rax, this.#ray, this.#rbx, this.#rby);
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
        a.omega -= this.#impulseAngular * a.invInertia;
        b.omega += this.#impulseAngular * b.invInertia;
    }

    vSolve() {
        const a = this.bodyA;
        const b = this.bodyB;
        const dvx =
            b.vel.x - b.omega * this.#rby - (a.vel.x - a.omega * this.#ray);
        const dvy =
            b.vel.y + b.omega * this.#rbx - (a.vel.y + a.omega * this.#rax);
        const dOmega = b.omega - a.omega;
        const m = this.#m;
        const ix = -(m[0]! * dvx + m[1]! * dvy + m[2]! * dOmega);
        const iy = -(m[3]! * dvx + m[4]! * dvy + m[5]! * dOmega);
        const iAngular = -(m[6]! * dvx + m[7]! * dvy + m[8]! * dOmega);
        this.#impulseX += ix;
        this.#impulseY += iy;
        this.#impulseAngular += iAngular;
        this.applyImpulse(a, -ix, -iy, this.#rax, this.#ray);
        this.applyImpulse(b, ix, iy, this.#rbx, this.#rby);
        a.omega -= iAngular * a.invInertia;
        b.omega += iAngular * b.invInertia;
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
        const cx = this.#pB.x - this.#pA.x;
        const cy = this.#pB.y - this.#pA.y;
        const cAngular = b.theta - a.theta - this.#referenceAngle;
        this.#computeMassInverse(rax, ray, rbx, rby);
        const m = this.#m;
        const ix = -(m[0]! * cx + m[1]! * cy + m[2]! * cAngular);
        const iy = -(m[3]! * cx + m[4]! * cy + m[5]! * cAngular);
        const iAngular = -(m[6]! * cx + m[7]! * cy + m[8]! * cAngular);
        a.pos.x -= ix * a.invMass;
        a.pos.y -= iy * a.invMass;
        a.theta -= (rax * iy - ray * ix + iAngular) * a.invInertia;
        b.pos.x += ix * b.invMass;
        b.pos.y += iy * b.invMass;
        b.theta += (rbx * iy - rby * ix + iAngular) * b.invInertia;
        return max(sqrt(cx * cx + cy * cy), abs(cAngular));
    }
}
