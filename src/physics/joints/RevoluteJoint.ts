import { Vec2, Vec2_clone } from "../../linearAlgebra";
import { Body } from "../Body";
import { constraintRow, Joint, JointOptions } from "./Joint";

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
 * Hinge: anchor points coincide, bodies rotate freely. Rows: point x, point y,
 * motor (clamped angular), limit (one-sided angular, active only at a limit).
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
    #pA = new Vec2();
    #pB = new Vec2();

    constructor(options: RevoluteJointOptions<T>) {
        super(options);
        if (options.anchor) {
            this.anchorA = localAnchor(this.bodyA, options.anchor);
            this.anchorB = localAnchor(this.bodyB, options.anchor);
        } else {
            this.anchorA = options.anchorA
                ? Vec2_clone(options.anchorA)
                : new Vec2();
            this.anchorB = options.anchorB
                ? Vec2_clone(options.anchorB)
                : new Vec2();
        }
        this.#referenceAngle = this.bodyB.theta - this.bodyA.theta;
        this.lowerAngle = options.lowerAngle ?? 0;
        this.upperAngle = options.upperAngle ?? 0;
        this.enableLimit = options.enableLimit ?? false;
        this.motorSpeed = options.motorSpeed ?? 0;
        this.maxMotorTorque = options.maxMotorTorque ?? 0;
        this.enableMotor = options.enableMotor ?? false;
        this.rows = [
            constraintRow(),
            constraintRow(),
            constraintRow(1),
            constraintRow(1),
        ];
    }

    get jointAngle() {
        return this.bodyB.theta - this.bodyA.theta - this.#referenceAngle;
    }

    protected j(_dt: number) {
        const a = this.bodyA;
        const b = this.bodyB;
        this.worldAnchor(a, this.anchorA, this.#pA);
        this.worldAnchor(b, this.anchorB, this.#pB);
        const rax = this.#pA.x - a.pos.x;
        const ray = this.#pA.y - a.pos.y;
        const rbx = this.#pB.x - b.pos.x;
        const rby = this.#pB.y - b.pos.y;
        this.setPointRow(
            this.rows[2]!,
            1,
            0,
            rax,
            ray,
            rbx,
            rby,
            this.#pB.x - this.#pA.x,
        );
        this.setPointRow(
            this.rows[3]!,
            0,
            1,
            rax,
            ray,
            rbx,
            rby,
            this.#pB.y - this.#pA.y,
        );

        const motor = this.rows[0]!;
        motor.aAngular = -1;
        motor.bAngular = 1;
        motor.bias = -this.motorSpeed;
        motor.minImpulse = -this.maxMotorTorque;
        motor.maxImpulse = this.maxMotorTorque;
        motor.error = 0;
        motor.active = this.enableMotor;

        const limit = this.rows[1]!;
        limit.aAngular = -1;
        limit.bAngular = 1;
        limit.bias = 0;
        const angle = this.jointAngle;
        if (!this.enableLimit) {
            limit.active = false;
        } else if (this.upperAngle - this.lowerAngle < 0.01) {
            limit.active = true;
            limit.minImpulse = -Infinity;
            limit.maxImpulse = Infinity;
            limit.error = angle - this.lowerAngle;
        } else if (angle <= this.lowerAngle) {
            limit.active = true;
            limit.minImpulse = 0;
            limit.maxImpulse = Infinity;
            limit.error = angle - this.lowerAngle;
        } else if (angle >= this.upperAngle) {
            limit.active = true;
            limit.minImpulse = -Infinity;
            limit.maxImpulse = 0;
            limit.error = angle - this.upperAngle;
        } else {
            limit.active = false;
        }
    }
}

const localAnchor = (body: Body<unknown>, world: Vec2): Vec2 => {
    const dx = world.x - body.pos.x;
    const dy = world.y - body.pos.y;
    const cos = Math.cos(body.theta);
    const sin = Math.sin(body.theta);
    return new Vec2(dx * cos + dy * sin, -dx * sin + dy * cos);
};
