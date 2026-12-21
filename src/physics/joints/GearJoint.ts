import { Vec2, Vec2_clone, Vec2_copy, Vec2_dot } from "../../linearAlgebra";
import { constraintRow, Joint, JointOptions } from "./Joint";

export interface GearJointOptions<T> extends JointOptions<T> {
    /**
     * Gear ratio: coordinateA + ratio * coordinateB stays constant, where a
     * coordinate is body angle (revolute) or displacement along an axis
     * (prismatic, when axisA/axisB is given). Negative ratio reverses
     * direction, as meshing gears do.
     */
    ratio?: number;
    /** Prismatic axis for body A (world space); omit for a revolute gear. */
    axisA?: Vec2;
    /** Prismatic axis for body B (world space); omit for a revolute gear. */
    axisB?: Vec2;
}

/**
 * Gear: couples two bodies' joint coordinates, Box2D V2 style. The bodies are
 * expected to already be constrained by their own revolute/prismatic joints
 * (typically to a static mount); this joint only enforces coordinateA + ratio *
 * coordinateB = constant, so it does not hold the bodies in place by itself.
 * Mixing one axis and one angle gives rack-and-pinion.
 */
export class GearJoint<T> extends Joint<T> {
    ratio: number;
    axisA?: Vec2;
    axisB?: Vec2;
    #constant: number;

    constructor(options: GearJointOptions<T>) {
        super(options);
        this.ratio = options.ratio ?? 1;
        this.axisA = options.axisA ? Vec2_clone(options.axisA) : undefined;
        this.axisB = options.axisB ? Vec2_clone(options.axisB) : undefined;
        this.rows = [constraintRow()];
        this.#constant = this.#coordinateA() + this.ratio * this.#coordinateB();
    }

    #coordinateA() {
        return this.axisA
            ? Vec2_dot(this.axisA, this.bodyA.pos)
            : this.bodyA.theta;
    }
    #coordinateB() {
        return this.axisB
            ? Vec2_dot(this.axisB, this.bodyB.pos)
            : this.bodyB.theta;
    }

    protected j() {
        const row = this.rows[0]!;
        if (this.axisA) {
            row.ax = this.axisA.x;
            row.ay = this.axisA.y;
            row.aAngular = 0;
        } else {
            row.ax = 0;
            row.ay = 0;
            row.aAngular = 1;
        }
        if (this.axisB) {
            row.bx = this.ratio * this.axisB.x;
            row.by = this.ratio * this.axisB.y;
            row.bAngular = 0;
        } else {
            row.bx = 0;
            row.by = 0;
            row.bAngular = this.ratio;
        }
        row.bias = 0;
        row.error =
            this.#coordinateA() +
            this.ratio * this.#coordinateB() -
            this.#constant;
    }
}
