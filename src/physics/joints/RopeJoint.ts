import { Vec2, Vec2_clone } from "../../linearAlgebra";
import { ConstraintRow, Joint, JointCoordinate, JointOptions } from "./Joint";

/** Options for RopeJoint: anchors and maximum length. */
export interface RopeJointOptions<T> extends JointOptions<T> {
    /** Anchor point in bodyA local coordinates, pixels. @default (0, 0) */
    anchorA?: Vec2;
    /** Anchor point in bodyB local coordinates, pixels. @default (0, 0) */
    anchorB?: Vec2;
    /** Maximum anchor distance. Defaults to the current distance. */
    maxLength?: number;
}

/** Like a distance joint, but only pulls when stretched past maxLength. */
export class RopeJoint<T> extends Joint<T> {
    /** Anchor point in bodyA local coordinates, pixels. */
    anchorA: Vec2;
    /** Anchor point in bodyB local coordinates, pixels. */
    anchorB: Vec2;
    /**
     * Maximum anchor distance, pixels; defaults to the anchor distance at
     * construction.
     */
    maxLength: number;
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
        const row = new ConstraintRow();
        row.maxImpulse = 0; // only pulls
        this.rows = [row];
        this.maxLength = options.maxLength ?? this.#anchorDistance();
    }

    #anchorDistance() {
        this.worldAnchor(this.bodyA, this.anchorA, this.#pA);
        this.worldAnchor(this.bodyB, this.anchorB, this.#pB);
        const dx = this.#pB.x - this.#pA.x;
        const dy = this.#pB.y - this.#pA.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    /** @internal Anchor-distance coordinate for coupled joints. */
    override coordinate(out: JointCoordinate): boolean {
        return this.anchorDistanceCoordinate(
            out,
            this.anchorA,
            this.anchorB,
            this.#pA,
            this.#pB,
        );
    }

    protected j(_dt: number) {
        const a = this.bodyA;
        const b = this.bodyB;
        const row = this.rows[0]!;
        const dist = this.#anchorDistance();
        row.active = dist > this.maxLength;
        if (!row.active) return;
        this.setPointRow(
            row,
            (this.#pB.x - this.#pA.x) / dist,
            (this.#pB.y - this.#pA.y) / dist,
            this.#pA.x - a.pos.x,
            this.#pA.y - a.pos.y,
            this.#pB.x - b.pos.x,
            this.#pB.y - b.pos.y,
            dist - this.maxLength,
        );
    }
}
