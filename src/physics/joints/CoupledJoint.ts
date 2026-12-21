import { Body } from "../Body";
import {
    constraintRow,
    Joint,
    JointCoordinate,
    jointCoordinate,
} from "./Joint";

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
    #coordA: JointCoordinate = jointCoordinate();
    #coordB: JointCoordinate = jointCoordinate();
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
        const row = constraintRow();
        if (this.oneSided) row.maxImpulse = 0;
        this.rows = [row];
        this.constant = options.constant ?? this.#combined();
    }

    #combined() {
        this.jointA.coordinate(this.#coordA);
        this.jointB.coordinate(this.#coordB);
        return this.#coordA.value + this.ratio * this.#coordB.value;
    }

    #accumulate(
        body: Body<T>,
        scale: number,
        x: number,
        y: number,
        angular: number,
    ) {
        const row = this.rows[0]!;
        const slot = this.#bodies.indexOf(body);
        if (slot === 0) {
            row.ax += scale * x;
            row.ay += scale * y;
            row.aAngular += scale * angular;
        } else if (slot === 1) {
            row.bx += scale * x;
            row.by += scale * y;
            row.bAngular += scale * angular;
        } else if (slot === 2) {
            row.cx += scale * x;
            row.cy += scale * y;
            row.cAngular += scale * angular;
        } else {
            row.dx += scale * x;
            row.dy += scale * y;
            row.dAngular += scale * angular;
        }
    }

    protected j(_dt: number) {
        const row = this.rows[0]!;
        row.ax = 0;
        row.ay = 0;
        row.aAngular = 0;
        row.bx = 0;
        row.by = 0;
        row.bAngular = 0;
        row.cx = 0;
        row.cy = 0;
        row.cAngular = 0;
        row.dx = 0;
        row.dy = 0;
        row.dAngular = 0;
        this.jointA.coordinate(this.#coordA);
        this.jointB.coordinate(this.#coordB);
        const a = this.#coordA;
        const b = this.#coordB;
        this.#accumulate(this.jointA.bodyA, 1, a.ax, a.ay, a.aAngular);
        this.#accumulate(this.jointA.bodyB, 1, a.bx, a.by, a.bAngular);
        this.#accumulate(this.jointB.bodyA, this.ratio, b.ax, b.ay, b.aAngular);
        this.#accumulate(this.jointB.bodyB, this.ratio, b.bx, b.by, b.bAngular);
        row.bias = 0;
        row.error = a.value + this.ratio * b.value - this.constant;
        row.active = !this.oneSided || row.error > -0.5;
    }
}
