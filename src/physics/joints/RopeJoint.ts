import { Vec2, Vec2_clone } from "../../linearAlgebra";
import { constraintRow, Joint, JointCoordinate, JointOptions } from "./Joint";

export interface RopeJointOptions<T> extends JointOptions<T> {
    anchorA?: Vec2;
    anchorB?: Vec2;
    /** Maximum anchor distance. Defaults to the current distance. */
    maxLength?: number;
}

/** Like a distance joint, but only pulls when stretched past maxLength. */
export class RopeJoint<T> extends Joint<T> {
    anchorA: Vec2;
    anchorB: Vec2;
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
        const row = constraintRow();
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

    override coordinate(out: JointCoordinate): boolean {
        const a = this.bodyA;
        const b = this.bodyB;
        this.worldAnchor(a, this.anchorA, this.#pA);
        this.worldAnchor(b, this.anchorB, this.#pB);
        const dx = this.#pB.x - this.#pA.x;
        const dy = this.#pB.y - this.#pA.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        out.value = dist;
        out.ax = -ux;
        out.ay = -uy;
        out.aAngular =
            (this.#pA.y - a.pos.y) * ux - (this.#pA.x - a.pos.x) * uy;
        out.bx = ux;
        out.by = uy;
        out.bAngular =
            (this.#pB.x - b.pos.x) * uy - (this.#pB.y - b.pos.y) * ux;
        return true;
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
