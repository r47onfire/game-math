import { Radians } from "../../angle";
import { cos, sin } from "../../common";
import { Vec2, Vec2_clone, Vec2_set } from "../../linearAlgebra";
import {
    ConstraintRow,
    Joint,
    JointCoordinate,
    JointOptions,
    Motor,
} from "./Joint";

/**
 * Options for PrismaticJoint: anchors, slide axis, translation limits, and
 * motor.
 */
export interface PrismaticJointOptions<T> extends JointOptions<T> {
    /** Anchor point in bodyA local coordinates, pixels. @default (0, 0) */
    anchorA?: Vec2;
    /** Anchor point in bodyB local coordinates, pixels. @default (0, 0) */
    anchorB?: Vec2;
    /** Slide axis in body A's local frame. @default (1, 0) */
    axis?: Vec2;
    /** Translation limits along the axis, pixels. */
    lowerTranslation?: number;
    /** Upper translation limit along the axis, pixels. @default 0 */
    upperTranslation?: number;
    /** Enforce the translation limits. @default false */
    enableLimit?: boolean;
    /** Motor target speed along the axis, px/s. */
    motorSpeed?: number;
    /** Maximum motor impulse per step. */
    maxMotorForce?: number;
    /** Create a motor from motorSpeed/maxMotorForce. @default false */
    enableMotor?: boolean;
}

/**
 * Slider: relative angle fixed, translation along one axis free. Rows:
 * perpendicular point, angle, motor (clamped, along axis), limit (one-sided,
 * along axis, active only at a limit).
 */
export class PrismaticJoint<T> extends Joint<T> {
    /** Anchor point in bodyA local coordinates, pixels. */
    anchorA: Vec2;
    /** Anchor point in bodyB local coordinates, pixels. */
    anchorB: Vec2;
    /** Slide axis in bodyA local coordinates, normalized at construction. */
    axis: Vec2;
    /** Lower translation limit along the axis, pixels. @default 0 */
    lowerTranslation: number;
    /** Upper translation limit along the axis, pixels. @default 0 */
    upperTranslation: number;
    /** Enforce the translation limits. @default false */
    enableLimit: boolean;
    /** The motor from options, if enableMotor was set. */
    motor?: Motor;
    #rax = 0;
    #ray = 0;
    #rbx = 0;
    #rby = 0;
    #axisX = 1;
    #axisY = 0;
    #referenceAngle: Radians;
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
        this.#referenceAngle = (this.bodyB.theta - this.bodyA.theta) as Radians;
        this.lowerTranslation = options.lowerTranslation ?? 0;
        this.upperTranslation = options.upperTranslation ?? 0;
        this.enableLimit = options.enableLimit ?? false;
        this.rows = [
            new ConstraintRow(),
            new ConstraintRow(1),
            new ConstraintRow(1),
        ];
        if (options.enableMotor) {
            this.motor = this.addMotor();
            this.motor.value = options.motorSpeed ?? 0;
            this.motor.maxImpulse = options.maxMotorForce ?? 0;
        }
    }

    /** Add a linear motor: drives along-axis velocity to motor.value. */
    override addMotor(): Motor {
        return super.addMotor((row) => {
            this.setPointRow(
                row,
                this.#axisX,
                this.#axisY,
                this.#rax,
                this.#ray,
                this.#rbx,
                this.#rby,
                0,
            );
        });
    }

    /** @internal Along-axis translation coordinate for coupled joints. */
    override coordinate(out: JointCoordinate): boolean {
        const a = this.bodyA;
        const b = this.bodyB;
        this.worldAnchor(a, this.anchorA, this.#pA);
        this.worldAnchor(b, this.anchorB, this.#pB);
        const cos_ = cos(a.theta);
        const sin_ = sin(a.theta);
        const axisX = this.axis.x * cos_ - this.axis.y * sin_;
        const axisY = this.axis.x * sin_ + this.axis.y * cos_;
        const dx = this.#pB.x - this.#pA.x;
        const dy = this.#pB.y - this.#pA.y;
        const rax = this.#pA.x - a.pos.x;
        const ray = this.#pA.y - a.pos.y;
        const rbx = this.#pB.x - b.pos.x;
        const rby = this.#pB.y - b.pos.y;
        out.value = dx * axisX + dy * axisY;
        Vec2_set(out.a, -axisX, -axisY);
        // d/dthetaA: anchor A moves, and the axis itself rotates with A.
        out.aAngular = ray * axisX - rax * axisY + (dx * -axisY + dy * axisX);
        Vec2_set(out.b, axisX, axisY);
        out.bAngular = rbx * axisY - rby * axisX;
        return true;
    }

    /** Current translation along the axis, pixels. */
    get jointTranslation() {
        const a = this.bodyA;
        this.worldAnchor(a, this.anchorA, this.#pA);
        this.worldAnchor(this.bodyB, this.anchorB, this.#pB);
        const cos_ = cos(a.theta);
        const sin_ = sin(a.theta);
        const axisX = this.axis.x * cos_ - this.axis.y * sin_;
        const axisY = this.axis.x * sin_ + this.axis.y * cos_;
        return (
            (this.#pB.x - this.#pA.x) * axisX +
            (this.#pB.y - this.#pA.y) * axisY
        );
    }

    protected j() {
        const a = this.bodyA;
        const b = this.bodyB;
        this.worldAnchor(a, this.anchorA, this.#pA);
        this.worldAnchor(b, this.anchorB, this.#pB);
        const rax = this.#pA.x - a.pos.x;
        const ray = this.#pA.y - a.pos.y;
        const rbx = this.#pB.x - b.pos.x;
        const rby = this.#pB.y - b.pos.y;
        const cos_ = cos(a.theta);
        const sin_ = sin(a.theta);
        const axisX = this.axis.x * cos_ - this.axis.y * sin_;
        const axisY = this.axis.x * sin_ + this.axis.y * cos_;
        const dx = this.#pB.x - this.#pA.x;
        const dy = this.#pB.y - this.#pA.y;
        this.#rax = rax;
        this.#ray = ray;
        this.#rbx = rbx;
        this.#rby = rby;
        this.#axisX = axisX;
        this.#axisY = axisY;

        this.setPointRow(
            this.rows[1]!,
            -axisY,
            axisX,
            rax,
            ray,
            rbx,
            rby,
            dx * -axisY + dy * axisX,
        );
        const angle = this.rows[2]!;
        angle.aAngular = -1;
        angle.bAngular = 1;
        angle.error = b.theta - a.theta - this.#referenceAngle;

        const limit = this.rows[0]!;
        const translation = dx * axisX + dy * axisY;
        this.setPointRow(limit, axisX, axisY, rax, ray, rbx, rby, 0);
        limit.bias = 0;
        if (!this.enableLimit) {
            limit.active = false;
        } else if (this.upperTranslation - this.lowerTranslation < 0.01) {
            limit.active = true;
            limit.minImpulse = -Infinity;
            limit.maxImpulse = Infinity;
            limit.error = translation - this.lowerTranslation;
        } else if (translation <= this.lowerTranslation) {
            limit.active = true;
            limit.minImpulse = 0;
            limit.maxImpulse = Infinity;
            limit.error = translation - this.lowerTranslation;
        } else if (translation >= this.upperTranslation) {
            limit.active = true;
            limit.minImpulse = -Infinity;
            limit.maxImpulse = 0;
            limit.error = translation - this.upperTranslation;
        } else {
            limit.active = false;
        }
    }
}
