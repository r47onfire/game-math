import { Radians } from "../../angle";
import { Vec2, Vec2_clone } from "../../linearAlgebra";
import { ConstraintRow, Joint, JointOptions } from "./Joint";

/** Options for WeldJoint: the two anchor points fixed together. */
export interface WeldJointOptions<T> extends JointOptions<T> {
    /** Anchor point in bodyA local coordinates, pixels. @default (0, 0) */
    anchorA?: Vec2;
    /** Anchor point in bodyB local coordinates, pixels. @default (0, 0) */
    anchorB?: Vec2;
}

/** Rigidly fixes two bodies together: point x, point y, and angle rows. */
export class WeldJoint<T> extends Joint<T> {
    /** Anchor point in bodyA local coordinates, pixels. */
    anchorA: Vec2;
    /** Anchor point in bodyB local coordinates, pixels. */
    anchorB: Vec2;
    #referenceAngle: Radians;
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
        this.#referenceAngle = (this.bodyB.theta - this.bodyA.theta) as Radians;
        this.rows = [
            new ConstraintRow(1),
            new ConstraintRow(1),
            new ConstraintRow(1),
        ];
    }

    /**
     * Weld joints cannot have a motor as they have 0 degrees of freedom. At
     * runtime this is undefined.
     */
    override addMotor = undefined as any;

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
            this.rows[0]!,
            1,
            0,
            rax,
            ray,
            rbx,
            rby,
            this.#pB.x - this.#pA.x,
        );
        this.setPointRow(
            this.rows[1]!,
            0,
            1,
            rax,
            ray,
            rbx,
            rby,
            this.#pB.y - this.#pA.y,
        );
        const angle = this.rows[2]!;
        angle.aAngular = -1;
        angle.bAngular = 1;
        angle.error = b.theta - a.theta - this.#referenceAngle;
    }
}
