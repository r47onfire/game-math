import { Radians, RadiansPerSecond } from "../angle";
import { Shape, Shape_area, Shape_bbox, Shape_clone } from "../geometry/shape";
import { Rect } from "../geometry/shape/Rect";
import {
    V2_ZERO,
    Vec2,
    Vec2_add_m,
    Vec2_addScaled_m,
    Vec2_clone,
    Vec2_copy,
    Vec2_isZero,
    Vec2_length_squared,
    Vec2_set,
} from "../linearAlgebra";

/**
 * Options for Body: placement, velocity, mass properties, material, and user
 * data.
 */
export interface BodyOptions<T = unknown> {
    /**
     * Static bodies ignore gravity/forces and have infinite mass, but still
     * move at their set velocity.
     */
    isStatic?: boolean;
    /** World position of the body origin (its center of mass). */
    pos?: Vec2;
    /** Initial angle. */
    angle?: Radians;
    /** Initial value. */
    velocity?: Vec2;
    /** Initial angular velocity. */
    angularVelocity?: RadiansPerSecond;
    /** If specified, overrides density. */
    mass?: number;
    /** Moment of inertia; overrides the bounding-box approximation. */
    inertia?: number;
    /** Mass per unit area (px^2); ignored when mass is given. @default 1 */
    density?: number;
    /** Friction coefficient. @default 0.3 */
    friction?: number;
    /** Restitution (bounciness). @default 0 */
    restitution?: number;
    /** Linear velocity damping rate, 1/s. @default 0 */
    linearDamping?: number;
    /** Angular velocity damping rate, 1/s. @default 0 */
    angularDamping?: number;
    /** Multiplier on world gravity for this body. @default 1 */
    gravityScale?: number;
    /** True gives infinite rotational inertia (invInertia is 0). @default false */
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
    /** Unique body id, assigned at construction. */
    readonly id = nextBodyId++;
    #shape: Shape;
    /**
     * Static bodies have infinite mass and ignore gravity/forces, but still
     * move at their set velocity.
     */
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

    /**
     * Local shape, centered on the center of mass (see the setter for
     * reassignment semantics).
     */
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
    /** Restitution (bounciness) of contacts involving this body. */
    restitution: number;
    /**
     * Mass; defaults to density times shape area. Static bodies keep this value
     * but act as infinite mass.
     */
    mass: number;
    /**
     * Moment of inertia; defaults to a bounding-box approximation from mass and
     * shape size.
     */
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
    /** Shape area in px^2 (cached; refreshed when shape is reassigned). */
    get area() {
        return (this.#area ??= Shape_area(this.#shape));
    }
    /** Current world-space position */
    pos: Vec2;
    /** Current world-space angle. */
    theta: Radians;
    /** Linear velocity */
    vel: Vec2;
    /** Angular velocity. */
    omega: RadiansPerSecond;
    /** True if the body has nonzero velocity. */
    isMoving() {
        return !Vec2_isZero(this.vel) || this.omega !== 0;
    }
    /**
     * Accumulated force (mass*px/s^2), integrated next step and cleared after
     * it.
     */
    force = new Vec2();
    /** Accumulated torque, integrated next step and cleared after it. */
    torque = 0;
    /**
     * Linear velocity damping rate, 1/s: velocity scales by 1/(1 +
     * h*linearDamping) per substep.
     */
    linearDamping: number;
    /**
     * Angular velocity damping rate, 1/s: omega scales by 1/(1 +
     * h*angularDamping) per substep.
     */
    angularDamping: number;
    /** Multiplier on world gravity for this body. */
    gravityScale: number;
    /**
     * True gives infinite rotational inertia (invInertia is 0); theta does not
     * change from torques/impulses.
     */
    fixedRotation: boolean;
    /** Sensors report contacts but produce no collision response. */
    sensor: boolean;
    /** Arbitrary user data (e.g. the Nova GameObj). */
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
            body.#wakeSelf();
            for (let i = 0; i < body.neighbors.length; i++) {
                stack.push(body.neighbors[i]!);
            }
        }
    }
    #wakeSelf() {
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
        this.theta = options.angle ?? (0 as Radians);
        this.vel = options.velocity ? Vec2_clone(options.velocity) : new Vec2();
        this.omega = options.angularVelocity ?? (0 as RadiansPerSecond);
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

    /** Accumulate a force (mass*px/s^2) for the next step and wake the body. */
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
            this.omega = (this.omega +
                (rx * impulse.y - ry * impulse.x) *
                    this.invInertia) as RadiansPerSecond;
        }
    }

    /** Teleport */
    setTransform(position: Vec2, angle: Radians) {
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
        Vec2_copy(Vec2_copy(V2_ZERO, this.vel), this.force);
        this.omega = 0 as RadiansPerSecond;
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
