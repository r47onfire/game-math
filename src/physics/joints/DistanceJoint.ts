import { Vec2, Vec2_clone, Vec2_distance } from "../../linearAlgebra";
import { ConstraintRow, Joint, JointCoordinate, JointOptions } from "./Joint";

/**
 * Options for DistanceJoint: anchors, rest length, and optional spring
 * behavior.
 */
export interface DistanceJointOptions<T> extends JointOptions<T> {
    /** Anchor point in bodyA local coordinates, pixels. @default (0, 0) */
    anchorA?: Vec2;
    /** Anchor point in bodyB local coordinates, pixels. @default (0, 0) */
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
    /** Anchor point in bodyA local coordinates, pixels. */
    anchorA: Vec2;
    /** Anchor point in bodyB local coordinates, pixels. */
    anchorB: Vec2;
    /**
     * Rest length between anchors, pixels; defaults to the anchor distance at
     * construction.
     */
    length: number;
    /** Spring frequency in Hz; 0 is a rigid rod. @default 0 */
    frequency: number;
    /** Spring damping ratio. @default 0.7 */
    dampingRatio: number;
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
        this.rows = [new ConstraintRow()];
        this.length = options.length ?? this.#anchorDistance();
    }

    #anchorDistance() {
        this.worldAnchor(this.bodyA, this.anchorA, this.#pA);
        this.worldAnchor(this.bodyB, this.anchorB, this.#pB);
        return Vec2_distance(this.#pA, this.#pB);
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

    protected j() {
        const a = this.bodyA;
        const b = this.bodyB;
        const row = this.rows[0]!;
        const dist = this.#anchorDistance();
        let ux = 1;
        let uy = 0;
        if (dist > 0) {
            ux = (this.#pB.x - this.#pA.x) / dist;
            uy = (this.#pB.y - this.#pA.y) / dist;
        }
        this.setPointRow(
            row,
            ux,
            uy,
            this.#pA.x - a.pos.x,
            this.#pA.y - a.pos.y,
            this.#pB.x - b.pos.x,
            this.#pB.y - b.pos.y,
            dist - this.length,
        );
        if (this.frequency > 0) {
            // Spring: soft row at the requested frequency.
            row.hertz = this.frequency;
            row.dampingRatio = this.dampingRatio;
        } else {
            row.hertz = 60;
            row.dampingRatio = 2;
        }
        row.active = true;
    }
}
