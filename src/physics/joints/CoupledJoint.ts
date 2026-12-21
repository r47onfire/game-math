import { Vec2, Vec2_addScaled_m, Vec2_set } from "../../linearAlgebra";
import { Body } from "../Body";
import { ConstraintRow, Joint, JointCoordinate } from "./Joint";

export interface CoupledJointOptions<T> {
    jointA: Joint<T>;
    jointB: Joint<T>;
    /**
     * CoordinateA + ratio * coordinateB stays constant. A coordinate is
     * whatever the referenced joint exposes: hinge angle, slider translation,
     * rope/distance length.
     */
    ratio?: number;
    /** Constant value; defaults to the current coordinate combination. */
    constant?: number;
    /**
     * Only pull (accumulated impulse <= 0, active only when stretched), for
     * pulley-style coupling of two ropes.
     */
    oneSided?: boolean;
    collideConnected?: boolean;
}

/**
 * Higher-order joint: couples the scalar coordinates of two other joints,
 * measured relative to those joints' own bodies -- so a gear pair mounted on a
 * rotating carrier (planetary gears) behaves correctly, which a world-angle
 * coupling would not.
 *
 * Common combinations: revolute+revolute = gears, revolute+prismatic =
 * rack-and-pinion, prismatic+prismatic = hydraulic coupling, rope+rope
 * one-sided = pulley. The referenced joints still do their own constraining;
 * this only ties their coordinates together. Add all three joints to the
 * world.
 */
export class CoupledJoint<T> extends Joint<T> {
    readonly jointA: Joint<T>;
    readonly jointB: Joint<T>;
    ratio: number;
    constant: number;
    oneSided: boolean;
    #coordA = new JointCoordinate();
    #coordB = new JointCoordinate();
    #bodies: Body<T>[] = [];

    constructor(options: CoupledJointOptions<T>) {
        const bodies: Body<T>[] = [];
        const add = (body: Body<T>) => {
            if (bodies.indexOf(body) < 0) bodies.push(body);
        };
        add(options.jointA.bodyA);
        add(options.jointA.bodyB);
        add(options.jointB.bodyA);
        add(options.jointB.bodyB);
        super({
            bodyA: bodies[0]!,
            bodyB: bodies[1] ?? bodies[0]!,
            // Coupling alone should not disable collisions between the
            // bodies; the referenced joints decide that.
            collideConnected: options.collideConnected ?? true,
        });
        this.#bodies = bodies;
        this.bodyC = bodies[2];
        this.bodyD = bodies[3];
        this.jointA = options.jointA;
        this.jointB = options.jointB;
        this.ratio = options.ratio ?? 1;
        this.oneSided = options.oneSided ?? false;
        const row = new ConstraintRow();
        if (this.oneSided) row.maxImpulse = 0;
        this.rows = [row];
        if (
            !this.jointA.coordinate(this.#coordA) ||
            !this.jointB.coordinate(this.#coordB)
        ) {
            throw new Error(
                "CoupledJoint: referenced joint has no scalar coordinate to couple",
            );
        }
        this.constant =
            options.constant ??
            this.#coordA.value + this.ratio * this.#coordB.value;
    }

    override referencesJoint(joint: Joint<T>): boolean {
        return joint === this.jointA || joint === this.jointB;
    }

    #accumulate(body: Body<T>, scale: number, v: Vec2, angular: number) {
        const row = this.rows[0]!;
        const slot = this.#bodies.indexOf(body);
        if (slot === 0) {
            Vec2_addScaled_m(row.a, v, scale, row.a);
            row.aAngular += scale * angular;
        } else if (slot === 1) {
            Vec2_addScaled_m(row.b, v, scale, row.b);
            row.bAngular += scale * angular;
        } else if (slot === 2) {
            Vec2_addScaled_m(row.c, v, scale, row.c);
            row.cAngular += scale * angular;
        } else {
            Vec2_addScaled_m(row.d, v, scale, row.d);
            row.dAngular += scale * angular;
        }
    }

    protected j(_dt: number) {
        const row = this.rows[0]!;
        Vec2_set(row.a, 0, 0);
        row.aAngular = 0;
        Vec2_set(row.b, 0, 0);
        row.bAngular = 0;
        Vec2_set(row.c, 0, 0);
        row.cAngular = 0;
        Vec2_set(row.d, 0, 0);
        row.dAngular = 0;
        this.jointA.coordinate(this.#coordA);
        this.jointB.coordinate(this.#coordB);
        const a = this.#coordA;
        const b = this.#coordB;
        this.#accumulate(this.jointA.bodyA, 1, a.a, a.aAngular);
        this.#accumulate(this.jointA.bodyB, 1, a.b, a.bAngular);
        this.#accumulate(this.jointB.bodyA, this.ratio, b.a, b.aAngular);
        this.#accumulate(this.jointB.bodyB, this.ratio, b.b, b.bAngular);
        row.bias = 0;
        row.error = a.value + this.ratio * b.value - this.constant;
        row.active = !this.oneSided || row.error > -0.5;
    }
}
