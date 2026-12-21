import { Vec2, Vec2_clone, Vec2_distance } from "../../linearAlgebra";
import { ConstraintRow, Joint, JointCoordinate, JointOptions } from "./Joint";

export interface DistanceJointOptions<T> extends JointOptions<T> {
    anchorA?: Vec2;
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
    anchorA: Vec2;
    anchorB: Vec2;
    length: number;
    frequency: number;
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

    override coordinate(out: JointCoordinate): boolean {
        return this.anchorDistanceCoordinate(
            out,
            this.anchorA,
            this.anchorB,
            this.#pA,
            this.#pB,
        );
    }

    protected j(dt: number) {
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
        if (this.frequency > 0 && dt > 0) {
            // Soft constraint (Box2D spring-damper via gamma/bias); the
            // position solver is skipped for springs.
            const omega = 2 * Math.PI * this.frequency;
            const rnA = row.aAngular;
            const rnB = row.bAngular;
            const invMass =
                a.invMass +
                b.invMass +
                a.invInertia * rnA * rnA +
                b.invInertia * rnB * rnB;
            const mass = invMass > 0 ? 1 / invMass : 0;
            const d = 2 * mass * this.dampingRatio * omega;
            const k = mass * omega * omega;
            row.gamma = 1 / (dt * (d + dt * k));
            row.bias = row.error * dt * k * row.gamma;
            row.active = true;
        } else if (this.frequency > 0) {
            row.active = false; // position pass: springs don't correct
        } else {
            row.gamma = 0;
            row.bias = 0;
            row.active = true;
        }
    }
}
