import { Vec2, Vec2_addScaled_m, Vec2_set } from "../../linearAlgebra";
import { Body } from "../Body";
import { ConstraintRow, Joint, JointCoordinate } from "./Joint";

/**
 * Options for CoupledJoint: the joints to couple and coefficient rows over
 * their coordinates.
 */
export interface CoupledJointOptions<T> {
    /** Joints whose scalar coordinates are coupled. */
    joints: Joint<T>[];
    /**
     * Constraint rows over the coordinates: each row's coefficients times the
     * coordinates stays constant. One row [1, 1, 1] over three prismatic joints
     * is a hydraulic tee (2DOF: any two move, third compensates); two
     * non-parallel rows over three joints leaves 1DOF. Defaults to a single row
     * of all 1s.
     */
    coefficients: number[][];
    /** Constant per row; defaults to current coordinate combinations. */
    constants?: number[];
    /** Only pull (accumulated impulse <= 0), for pulley-style coupling. */
    oneSided?: boolean;
    /**
     * Whether the coupled joints' bodies still collide with each other.
     *
     * @default true
     */
    collideConnected?: boolean;
}

/**
 * Higher-order joint: couples scalar coordinates of other joints, measured
 * relative to those joints' own bodies -- so a gear pair on a rotating carrier
 * (planetary gears) behaves correctly. Revolute+revolute = gears,
 * revolute+prismatic = rack-and-pinion, prismatic+prismatic = hydraulics, three
 * prismatics with one [1,1,1] row = hydraulic tee, rope+rope one-sided =
 * pulley. Referenced joints still do their own constraining; add all joints to
 * the world.
 */
export class CoupledJoint<T> extends Joint<T> {
    /** Joints whose scalar coordinates are coupled. */
    readonly joints: Joint<T>[];
    /**
     * Constraint rows: each row's coefficients times the coordinates stays at
     * its constant.
     */
    coefficients: number[][];
    /**
     * Constant per coefficient row; defaults to the current coordinate
     * combinations.
     */
    constants: number[];
    /**
     * Only pull (accumulated impulse <= 0), for pulley-style coupling. @default
     * false
     */
    oneSided: boolean;
    #coords: JointCoordinate[] = [];
    #bodies: Body<T>[] = [];

    constructor(options: CoupledJointOptions<T>) {
        const joints = options.joints;
        const bodies: Body<T>[] = [];
        for (let i = 0; i < joints.length; i++) {
            for (const body of [joints[i]!.bodyA, joints[i]!.bodyB]) {
                if (bodies.indexOf(body) < 0) bodies.push(body);
            }
        }
        super({
            bodyA: bodies[0]!,
            bodyB: bodies[1] ?? bodies[0]!,
            collideConnected: options.collideConnected ?? true,
        });
        this.joints = joints;
        this.#bodies = bodies;
        this.extraBodies = bodies.slice(2);
        this.coefficients = options.coefficients;
        this.oneSided = options.oneSided ?? false;
        for (let i = 0; i < joints.length; i++) {
            const coord = new JointCoordinate();
            if (!joints[i]!.coordinate(coord)) {
                throw new Error(
                    "CoupledJoint: referenced joint has no scalar coordinate to couple",
                );
            }
            this.#coords.push(coord);
        }
        this.constants = this.coefficients.map((row, r) => {
            if (options.constants?.[r] !== undefined) {
                return options.constants[r]!;
            }
            let sum = 0;
            for (let i = 0; i < joints.length; i++) {
                sum += row[i]! * this.#coords[i]!.value;
            }
            return sum;
        });
        this.rows = this.coefficients.map(() => {
            const row = new ConstraintRow();
            if (this.oneSided) row.maxImpulse = 0;
            for (let e = 0; e < this.extraBodies.length; e++) {
                row.extra.push(new Vec2());
                row.extraAngular.push(0);
            }
            return row;
        });
    }

    /** First coupled joint. */
    get jointA() {
        return this.joints[0]!;
    }
    /** Second coupled joint. */
    get jointB() {
        return this.joints[1]!;
    }
    /** Coefficient of the second joint's coordinate in the first row. */
    get ratio() {
        return this.coefficients[0]![1]!;
    }
    /** Constant of the first coefficient row. */
    get constant() {
        return this.constants[0]!;
    }

    /** @internal True if the given joint is one of the coupled joints. */
    override referencesJoint(joint: Joint<T>): boolean {
        return this.joints.indexOf(joint) >= 0;
    }

    #accumulate(
        row: ConstraintRow,
        body: Body<T>,
        scale: number,
        v: Vec2,
        angular: number,
    ) {
        const slot = this.#bodies.indexOf(body);
        if (slot === 0) {
            Vec2_addScaled_m(row.a, v, scale, row.a);
            row.aAngular += scale * angular;
        } else if (slot === 1) {
            Vec2_addScaled_m(row.b, v, scale, row.b);
            row.bAngular += scale * angular;
        } else {
            Vec2_addScaled_m(
                row.extra[slot - 2]!,
                v,
                scale,
                row.extra[slot - 2]!,
            );
            row.extraAngular[slot - 2]! += scale * angular;
        }
    }

    protected j(_dt: number) {
        for (let i = 0; i < this.joints.length; i++) {
            this.joints[i]!.coordinate(this.#coords[i]!);
        }
        for (let r = 0; r < this.rows.length; r++) {
            const row = this.rows[r]!;
            Vec2_set(row.a, 0, 0);
            row.aAngular = 0;
            Vec2_set(row.b, 0, 0);
            row.bAngular = 0;
            for (let e = 0; e < row.extra.length; e++) {
                Vec2_set(row.extra[e]!, 0, 0);
                row.extraAngular[e] = 0;
            }
            let error = -this.constants[r]!;
            for (let i = 0; i < this.joints.length; i++) {
                const c = this.coefficients[r]![i]!;
                if (c === 0) continue;
                const coord = this.#coords[i]!;
                error += c * coord.value;
                this.#accumulate(
                    row,
                    this.joints[i]!.bodyA,
                    c,
                    coord.a,
                    coord.aAngular,
                );
                this.#accumulate(
                    row,
                    this.joints[i]!.bodyB,
                    c,
                    coord.b,
                    coord.bAngular,
                );
            }
            row.bias = 0;
            row.error = error;
            row.active = !this.oneSided || error > -0.5;
        }
    }
}
