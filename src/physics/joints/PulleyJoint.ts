import { sqrt } from "lib0/math";
import { Vec2, Vec2_clone } from "../../linearAlgebra";
import { constraintRow, Joint, JointOptions } from "./Joint";

export interface PulleyJointOptions<T> extends JointOptions<T> {
    anchorA?: Vec2;
    anchorB?: Vec2;
    /** World-space fixed pulley points the rope runs over. */
    groundAnchorA: Vec2;
    groundAnchorB: Vec2;
    /**
     * LengthA + ratio * lengthB stays constant. Ratio > 1 gives body B
     * mechanical advantage (block and tackle).
     */
    ratio?: number;
    /** Total rope length; defaults to the current length. */
    length?: number;
}

/**
 * Pulley: two bodies hang from fixed points on one rope, Box2D V2 style.
 * Enforces lengthA + ratio * lengthB = length. One-sided like a rope: it only
 * pulls, so a body resting on the ground lets the rope go slack (error < 0
 * deactivates the row).
 */
export class PulleyJoint<T> extends Joint<T> {
    anchorA: Vec2;
    anchorB: Vec2;
    groundAnchorA: Vec2;
    groundAnchorB: Vec2;
    ratio: number;
    length: number;
    #pA = new Vec2();
    #pB = new Vec2();

    constructor(options: PulleyJointOptions<T>) {
        super(options);
        this.anchorA = options.anchorA
            ? Vec2_clone(options.anchorA)
            : new Vec2();
        this.anchorB = options.anchorB
            ? Vec2_clone(options.anchorB)
            : new Vec2();
        this.groundAnchorA = Vec2_clone(options.groundAnchorA);
        this.groundAnchorB = Vec2_clone(options.groundAnchorB);
        this.ratio = options.ratio ?? 1;
        const row = constraintRow();
        row.maxImpulse = 0; // only pulls
        this.rows = [row];
        this.length = options.length ?? this.#ropeLength();
    }

    #ropeLength() {
        this.worldAnchor(this.bodyA, this.anchorA, this.#pA);
        this.worldAnchor(this.bodyB, this.anchorB, this.#pB);
        const dax = this.#pA.x - this.groundAnchorA.x;
        const day = this.#pA.y - this.groundAnchorA.y;
        const dbx = this.#pB.x - this.groundAnchorB.x;
        const dby = this.#pB.y - this.groundAnchorB.y;
        return (
            sqrt(dax * dax + day * day) +
            this.ratio * sqrt(dbx * dbx + dby * dby)
        );
    }

    protected j(_dt: number) {
        const row = this.rows[0]!;
        const total = this.#ropeLength();
        row.error = total - this.length;
        row.active = row.error > -0.5;
        if (!row.active) return;
        const a = this.bodyA;
        const b = this.bodyB;
        const dax = this.#pA.x - this.groundAnchorA.x;
        const day = this.#pA.y - this.groundAnchorA.y;
        const dbx = this.#pB.x - this.groundAnchorB.x;
        const dby = this.#pB.y - this.groundAnchorB.y;
        const lenA = sqrt(dax * dax + day * day) || 1;
        const lenB = sqrt(dbx * dbx + dby * dby) || 1;
        const uax = dax / lenA;
        const uay = day / lenA;
        const ubx = (this.ratio * dbx) / lenB;
        const uby = (this.ratio * dby) / lenB;
        // C = lengthA + ratio*lengthB - length; J is dC/d(positions).
        // Impulse sign: row.maxImpulse = 0 keeps lambda <= 0, pulling
        // each body toward its pulley point.
        row.ax = uax;
        row.ay = uay;
        row.aAngular =
            (this.#pA.x - a.pos.x) * uay - (this.#pA.y - a.pos.y) * uax;
        row.bx = ubx;
        row.by = uby;
        row.bAngular =
            (this.#pB.x - b.pos.x) * uby - (this.#pB.y - b.pos.y) * ubx;
        row.bias = 0;
    }
}
