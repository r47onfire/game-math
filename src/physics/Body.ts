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

/**
 * Surface material, shareable between bodies and storable elsewhere (e.g. in a
 * registry). Changing a material affects every body using it from the next
 * contact onward, including mass (derived from cached area x density).
 */
export class Material {
    constructor(
        public density = 1,
        public friction = 0.3,
        public restitution = 0,
    ) {}
}

export const DEFAULT_MATERIAL = new Material();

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
    velocity?: Vec2;
    /** Radians per second. */
    angularVelocity?: number;
    material?: Material;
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
    /** Reassigning invalidates cached area/mass and the world shape. */
    set shape(shape: Shape) {
        this.#shape = shape;
        this.#area = undefined;
        this.#bboxSize = undefined;
        this.#savedDensity = NaN;
        this.#invInertiaKey = NaN;
        this.#invMassKey = NaN;
        this.worldShape = Shape_clone(shape);
        this.bumpVersion();
    }
    /** Mass is derived from this * cached area. */
    material: Material;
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

    /** Cached local bbox size, for the inertia approximation. */
    #bboxSize: Vec2 | undefined = undefined;
    //  Mass parameters are derived on read from cached area/bbox and the current
    //  material/isStatic/fixedRotation, so mutating any of those takes effect
    //  immediately with no invalidation bookkeeping. The cost is a few
    //  multiplies per read.
    #mass = -1;
    #savedDensity = NaN;
    get mass() {
        if (this.isStatic) return 0;
        const density = this.material.density;
        if (this.#savedDensity !== density || this.#area === undefined) {
            this.#mass = this.area * (this.#savedDensity = density);
        }
        return this.#mass;
    }
    #invMassCache = 0;
    #invMassKey = NaN;
    get invMass() {
        const mass = this.mass;
        if (this.#invMassKey !== mass) {
            this.#invMassKey = mass;
            this.#invMassCache = mass > 0 ? 1 / mass : 0;
        }
        return this.#invMassCache;
    }
    get inertia() {
        if (this.isStatic) return 0;
        const size = (this.#bboxSize ??= (() => {
            const bbox = Shape_bbox(this.#shape);
            return new Vec2(bbox.width, bbox.height);
        })());
        // Approximation from the local bbox (exact for a solid rectangle,
        // close for circles/ellipses/polygons).
        return (this.mass * Vec2_length_squared(size)) / 12;
    }
    #invInertiaCache = 0;
    #invInertiaKey = NaN;
    get invInertia() {
        if (this.fixedRotation) return 0;
        const inertia = this.inertia;
        if (this.#invInertiaKey !== inertia) {
            this.#invInertiaKey = inertia;
            this.#invInertiaCache = inertia <= 0 ? 0 : 1 / inertia;
        }
        return this.#invInertiaCache;
    }
    /**
     * Shape transformed to world space, refreshed each step.
     *
     * @private
     */
    worldShape: Shape;
    /** World bbox, refreshed each step. */
    bbox = new Rect(new Vec2(), 0, 0);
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
        this.material = options.material ?? DEFAULT_MATERIAL;
        this.linearDamping = options.linearDamping ?? 0;
        this.angularDamping = options.angularDamping ?? 0;
        this.gravityScale = options.gravityScale ?? 1;
        this.fixedRotation = options.fixedRotation ?? false;
        this.sensor = options.sensor ?? false;
        this.userData = options.userData;
    }

    applyForce(force: Vec2) {
        Vec2_add_m(this.force, force, this.force);
    }

    /**
     * If point is not given, the force is applied at the center of mass, i.e.
     * no torque.
     */
    applyImpulse(impulse: Vec2, point?: Vec2) {
        Vec2_addScaled_m(this.vel, impulse, this.invMass, this.vel);
        if (point) {
            const rx = point.x - this.pos.x;
            const ry = point.y - this.pos.y;
            this.omega += (rx * impulse.y - ry * impulse.x) * this.invInertia;
        }
    }

    /** Teleport */
    setTransform(position: Vec2, angle: number) {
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
     * Advance the broadphase version, wrapping at 2^30. Broadphases only
     * compare for equality with the last seen version, so wrapping is safe
     * unless 2^30 bumps happen between two updates.
     */
    bumpVersion() {
        this.version = (this.version + 1) & 0x3fffffff;
    }
}
