import { Shape, Shape_area, Shape_bbox, Shape_clone } from "../geometry/shape";
import { Rect } from "../geometry/shape/Rect";
import {
    Vec2,
    Vec2_add_m,
    Vec2_addScaled_m,
    Vec2_clone,
    Vec2_copy,
    Vec2_isZero,
    Vec2_length_squared,
} from "../linearAlgebra";

export interface BodyOptions<T = unknown> {
    /**
     * Static bodies ignore gravity/forces and have infinite mass, but still
     * move at their set velocity.
     */
    isStatic?: boolean;
    /** World position of the body origin (its center of mass). */
    pos?: Vec2;
    /** Radians. */
    angle?: number;
    /** Initial value. */
    velocity?: Vec2;
    /** Initial value. Radians per second. */
    angularVelocity?: number;
    /** If specified, overrides density. */
    mass?: number;
    inertia?: number;
    density?: number;
    friction?: number;
    restitution?: number;
    linearDamping?: number;
    angularDamping?: number;
    gravityScale?: number;
    fixedRotation?: boolean;
    /** Sensors report contacts but produce no response. */
    sensor?: boolean;
    /** Arbitrary user data (e.g. the Nova GameObj). */
    userData?: T;
}

let nextBodyId = 1;

/**
 * A rigid body: one shape (compound shapes are one body with many parts, as in
 * Box2D's fixtures) in local coordinates centered on the center of mass, plus
 * the usual Box2D state. Angles are radians.
 */
export class Body<T> {
    readonly id = nextBodyId++;
    #shape: Shape;
    isStatic: boolean;
    /** Cached shape area; invalidated when the shape is reassigned. */
    #area: number | undefined = undefined;
    /**
     * Which of the world's broadphases this body currently sits in, tracked by
     * the world so {@link isStatic} changes between steps can move it.
     *
     * @private
     */
    broadphaseKind: "dynamic" | "static" | undefined = undefined;

    get shape() {
        return this.#shape;
    }
    /**
     * Reassigning shape keeps the same {@link density}, so {@link mass} may
     * change. Mutating the shape in place is not tracked: area, mass, and
     * inertia will be stale until the shape is reassigned (assigning the same
     * shape back counts).
     */
    set shape(shape: Shape) {
        const density = this.density;
        this.#shape = shape;
        this.#area = undefined;
        this.#bboxSize = undefined;
        this.mass = density * this.area;
        this.inertia = this.#defaultInertia();
        this.worldShape = Shape_clone(shape);
        this.bumpVersion();
    }
    /**
     * Implicit material properties, Kaplay-style: plain fields on the body, no
     * shared Material object. Mass and inertia are direct properties defaulted
     * to the calculation, so custom mass/MOI (hidden geometry) is just
     * assignment. One friction/restitution per body; regions with different
     * properties are separate bodies on a weld joint.
     */
    friction: number;
    restitution: number;
    mass: number;
    inertia: number;
    /** Computed from mass and area; setting it rescales mass and inertia. */
    get density() {
        return this.area > 0 ? this.mass / this.area : 0;
    }
    set density(density: number) {
        this.mass = density * this.area;
        this.inertia = this.#defaultInertia();
    }
    #defaultInertia() {
        const size = (this.#bboxSize ??= (() => {
            const bbox = Shape_bbox(this.#shape);
            return new Vec2(bbox.width, bbox.height);
        })());
        // Approximation from the local bbox (exact for a solid rectangle,
        // close for circles/ellipses/polygons).
        return (this.mass * Vec2_length_squared(size)) / 12;
    }
    get area() {
        return (this.#area ??= Shape_area(this.#shape));
    }
    /** Current world-space position */
    pos: Vec2;
    /** Current world-space angle */
    theta: number;
    /** Linear velocity */
    vel: Vec2;
    /** Angular velocity */
    omega: number;
    /** True if the body has nonzero velocity. */
    isMoving() {
        return !Vec2_isZero(this.vel) || this.omega !== 0;
    }
    force = new Vec2();
    torque = 0;
    linearDamping: number;
    angularDamping: number;
    gravityScale: number;
    fixedRotation: boolean;
    sensor: boolean;
    userData?: T;
    /**
     * Sleeping bodies are skipped by integration and the solver until woken
     * (contact with an awake body, joint, impulse/force, teleport, or
     * {@link wake}). Managed by the world; read-only for user code.
     */
    isSleeping = false;
    /** Seconds spent below the sleep thresholds. @private */
    sleepTimer = 0;
    /** Island union-find index for the current step. @private */
    /**
     * Bodies linked by contacts/joints as of the last step; wake() propagates
     * through these. @private
     */
    neighbors: Body<T>[] = [];
    #wakeStamp = 0;
    static #wakeGeneration = 0;
    /** Wake this body and everything connected to it by contacts/joints. */
    wake() {
        const generation = ++Body.#wakeGeneration;
        Body.#wakeGeneration &= 0x7fffffff;
        const stack: Body<T>[] = [this];
        while (stack.length) {
            const body = stack.pop()!;
            if (body.#wakeStamp === generation) continue;
            body.#wakeStamp = generation;
            body.wakeSelf();
            for (let i = 0; i < body.neighbors.length; i++) {
                stack.push(body.neighbors[i]!);
            }
        }
    }
    /** Wake only this body, not its group. @private */
    wakeSelf() {
        this.isSleeping = false;
        this.sleepTimer = 0;
    }

    /** Cached local bbox size, for the inertia approximation. */
    #bboxSize: Vec2 | undefined = undefined;
    /**
     * Prefer multiplying by invMass instead of dividing by mass, since setting
     * {@link isStatic} to true makes invMass zero but does not change mass.
     */
    get invMass() {
        return this.isStatic || this.mass <= 0 ? 0 : 1 / this.mass;
    }
    /**
     * Prefer multiplying by invInertia instead of dividing by inertia, since
     * setting {@link isStatic} or {@link fixedRotation} to true makes invInertia
     * zero but does not change inertia.
     */
    get invInertia() {
        return this.isStatic || this.fixedRotation || this.inertia <= 0
            ? 0
            : 1 / this.inertia;
    }
    /**
     * Shape transformed to world space, refreshed each step.
     *
     * @private
     */
    worldShape: Shape;
    /** World bbox, refreshed each step. */
    bbox = new Rect(new Vec2(), new Vec2());
    /** Bumped whenever position/angle changes; broadphase version hook. */
    version = 0;

    constructor(shape: Shape, options: BodyOptions<T> = {}) {
        this.#shape = shape;
        // Clone: Shape_transform writes into its out param in place for
        // Polygon/Line/Point/Compound, so aliasing shape here would
        // overwrite the local shape with world coordinates.
        this.worldShape = Shape_clone(shape);
        this.isStatic = options.isStatic ?? false;
        this.pos = options.pos ? Vec2_clone(options.pos) : new Vec2();
        this.theta = options.angle ?? 0;
        this.vel = options.velocity ? Vec2_clone(options.velocity) : new Vec2();
        this.omega = options.angularVelocity ?? 0;
        this.friction = options.friction ?? 0.3;
        this.restitution = options.restitution ?? 0;
        this.mass = options.mass ?? (options.density ?? 1) * this.area;
        this.inertia = options.inertia ?? this.#defaultInertia();
        this.linearDamping = options.linearDamping ?? 0;
        this.angularDamping = options.angularDamping ?? 0;
        this.gravityScale = options.gravityScale ?? 1;
        this.fixedRotation = options.fixedRotation ?? false;
        this.sensor = options.sensor ?? false;
        this.userData = options.userData;
    }

    applyForce(force: Vec2) {
        this.wake();
        Vec2_add_m(this.force, force, this.force);
    }

    /**
     * If point is not given, the force is applied at the center of mass, i.e.
     * no torque.
     */
    applyImpulse(impulse: Vec2, point?: Vec2) {
        this.wake();
        Vec2_addScaled_m(this.vel, impulse, this.invMass, this.vel);
        if (point) {
            const rx = point.x - this.pos.x;
            const ry = point.y - this.pos.y;
            this.omega += (rx * impulse.y - ry * impulse.x) * this.invInertia;
        }
    }

    /** Teleport */
    setTransform(position: Vec2, angle: number) {
        this.wake();
        Vec2_copy(position, this.pos);
        this.theta = angle;
        this.bumpVersion();
    }

    /**
     * Zero velocity, angular velocity, force, and torque. Switching isStatic
     * deliberately does not clear velocity; call this for that.
     */
    stop() {
        this.vel.x = 0;
        this.vel.y = 0;
        this.omega = 0;
        this.force.x = 0;
        this.force.y = 0;
        this.torque = 0;
    }

    /**
     * Advance the broadphase version.
     *
     * Wraps at 2^30. (Broadphases only compare for equality with the last seen
     * version, so wrapping is safe unless 2^30 bumps happen between two
     * updates, which is pretty much impossible.)
     */
    bumpVersion() {
        this.version = (this.version + 1) & 0x3fffffff;
    }
}
