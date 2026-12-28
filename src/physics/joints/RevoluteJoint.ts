import { Radians, RadiansPerSecond } from "../../angle";
import { cos, sin } from "../../common";
import { Vec2, Vec2_clone, Vec2_set } from "../../linearAlgebra";
import { Body } from "../Body";
import {
    ConstraintRow,
    Joint,
    JointCoordinate,
    JointOptions,
    Motor,
} from "./Joint";

/** Options for RevoluteJoint: hinge anchor, angle limits, and motor. */
export interface RevoluteJointOptions<T> extends JointOptions<T> {
    /** World-space hinge point; anchors are derived from it. */
    anchor?: Vec2;
    /**
     * Hinge anchor in bodyA local coordinates, pixels; derived from anchor when
     * given, else @default (0, 0).
     */
    anchorA?: Vec2;
    /**
     * Hinge anchor in bodyB local coordinates, pixels; derived from anchor when
     * given, else @default (0, 0).
     */
    anchorB?: Vec2;
    /** Angle limits in radians, relative to the initial angle difference. */
    lowerAngle?: Radians;
    /**
     * Upper angle limit, radians relative to the initial angle difference.
     *
     * @default 0
     */
    upperAngle?: Radians;
    /** Enforce the angle limits. @default false */
    enableLimit?: boolean;
    /** Motor target angular velocity. */
    motorSpeed?: RadiansPerSecond;
    /** Maximum motor torque impulse per step. */
    maxMotorTorque?: number;
    /** Create a motor from motorSpeed/maxMotorTorque. @default false */
    enableMotor?: boolean;
}

/**
 * Hinge: anchor points coincide, bodies rotate freely. Rows: point x, point y,
 * motor (clamped angular), limit (one-sided angular, active only at a limit).
 */
export class RevoluteJoint<T> extends Joint<T> {
    /** Hinge anchor in bodyA local coordinates, pixels. */
    anchorA: Vec2;
    /** Hinge anchor in bodyB local coordinates, pixels. */
    anchorB: Vec2;
    /**
     * Lower angle limit, radians relative to the initial angle difference.
     *
     * @default 0
     */
    lowerAngle: Radians;
    /**
     * Upper angle limit, radians relative to the initial angle difference.
     *
     * @default 0
     */
    upperAngle: Radians;
    /** Enforce the angle limits. @default false */
    enableLimit: boolean;
    /** The motor from options, if enableMotor was set. */
    motor?: Motor;
    #referenceAngle: Radians;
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
        this.#referenceAngle = (this.bodyB.theta - this.bodyA.theta) as Radians;
        this.lowerAngle = options.lowerAngle ?? (0 as Radians);
        this.upperAngle = options.upperAngle ?? (0 as Radians);
        this.enableLimit = options.enableLimit ?? false;
        this.rows = [
            new ConstraintRow(),
            new ConstraintRow(1),
            new ConstraintRow(1),
        ];
        if (options.enableMotor) {
            this.motor = this.addMotor();
            this.motor.value = options.motorSpeed ?? 0;
            this.motor.maxImpulse = options.maxMotorTorque ?? 0;
        }
    }

    /** Add an angular motor: drives relative angular velocity to motor.value. */
    override addMotor(): Motor {
        return super.addMotor((row) => {
            row.aAngular = -1;
            row.bAngular = 1;
        });
    }

    /** @internal Hinge-angle coordinate for coupled joints. */
    override coordinate(out: JointCoordinate): boolean {
        out.value = this.jointAngle;
        Vec2_set(out.a, 0, 0);
        out.aAngular = -1;
        Vec2_set(out.b, 0, 0);
        out.bAngular = 1;
        return true;
    }

    /** Current hinge angle, radians, relative to the initial angle difference. */
    get jointAngle(): Radians {
        return (this.bodyB.theta -
            this.bodyA.theta -
            this.#referenceAngle) as Radians;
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
            this.rows[1]!,
            1,
            0,
            rax,
            ray,
            rbx,
            rby,
            this.#pB.x - this.#pA.x,
        );
        this.setPointRow(
            this.rows[2]!,
            0,
            1,
            rax,
            ray,
            rbx,
            rby,
            this.#pB.y - this.#pA.y,
        );

        const limit = this.rows[0]!;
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
    const cos_ = cos(body.theta);
    const sin_ = sin(body.theta);
    return new Vec2(dx * cos_ + dy * sin_, -dx * sin_ + dy * cos_);
};
