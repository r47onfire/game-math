import { Shape, Shape_area, Shape_bbox, Shape_clone } from "../geometry/shape";
import { Rect } from "../geometry/shape/Rect";
import {
    Vec2,
    Vec2_add_m,
    Vec2_addScaled_m,
    Vec2_clone,
    Vec2_copy,
} from "../linearAlgebra";

export const enum BodyType {
    STATIC = 0,
    KINEMATIC = 1,
    DYNAMIC = 2,
}

/**
 * Surface material, shareable between bodies and storable elsewhere (e.g. in a
 * registry). Changing a material affects every body using it from the next
 * contact onward. Mutating density in place does not recompute mass; reassign
 * the material (even to itself) to force recomputation.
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
    type?: BodyType;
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
    #type: BodyType;
    #material: Material;
    /** Cached shape area; invalidated when the shape is reassigned. */
    #area: number | undefined = undefined;
    /**
     * Which of the world's broadphases this body currently sits in, tracked by
     * the world so type changes between steps can move it. Internal.
     */
    broadphaseKind: "dynamic" | "static" | undefined = undefined;

    get shape() {
        return this.#shape;
    }
    /** Reassigning invalidates cached area/mass and the world shape. */
    set shape(shape: Shape) {
        this.#shape = shape;
        this.#area = undefined;
        this.worldShape = Shape_clone(shape);
        this.version++;
        this.#computeMass();
    }
    get type() {
        return this.#type;
    }
    /**
     * Switch static/kinematic/dynamic at will between steps; the world moves
     * the body between its broadphases and recomputes mass.
     */
    set type(type: BodyType) {
        this.#type = type;
        this.version++;
        this.#computeMass();
    }
    get material() {
        return this.#material;
    }
    /** Reassigning recomputes mass from the cached area. */
    set material(material: Material) {
        this.#material = material;
        this.#computeMass();
    }
    get area() {
        return (this.#area ??= Shape_area(this.#shape));
    }
    pos: Vec2;
    theta: number;
    vel: Vec2;
    omega: number;
    force = new Vec2();
    torque = 0;
    linearDamping: number;
    angularDamping: number;
    gravityScale: number;
    #fixedRotation: boolean;
    get fixedRotation() {
        return this.#fixedRotation;
    }
    /** Toggling recomputes inverse inertia. */
    set fixedRotation(fixedRotation: boolean) {
        this.#fixedRotation = fixedRotation;
        this.#computeMass();
    }
    sensor: boolean;
    userData?: T;

    #mass = 0;
    #invMass = 0;
    #inertia = 0;
    #invInertia = 0;
    get mass() {
        return this.#mass;
    }
    get invMass() {
        return this.#invMass;
    }
    get inertia() {
        return this.#inertia;
    }
    get invInertia() {
        return this.#invInertia;
    }
    /** Shape transformed to world space, refreshed each step. */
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
        this.#type = options.type ?? BodyType.DYNAMIC;
        this.pos = options.pos ? Vec2_clone(options.pos) : new Vec2();
        this.theta = options.angle ?? 0;
        this.vel = options.velocity ? Vec2_clone(options.velocity) : new Vec2();
        this.omega = options.angularVelocity ?? 0;
        this.#material = options.material ?? DEFAULT_MATERIAL;
        this.linearDamping = options.linearDamping ?? 0;
        this.angularDamping = options.angularDamping ?? 0;
        this.gravityScale = options.gravityScale ?? 1;
        this.#fixedRotation = options.fixedRotation ?? false;
        this.sensor = options.sensor ?? false;
        this.userData = options.userData;
        this.#computeMass();
    }

    #computeMass() {
        if (this.type !== BodyType.DYNAMIC) {
            this.#mass = 0;
            this.#invMass = 0;
            this.#inertia = 0;
            this.#invInertia = 0;
            return;
        }
        this.#mass = this.area * this.#material.density;
        this.#invMass = this.#mass > 0 ? 1 / this.#mass : 0;
        // Inertia approximation from the local bbox (exact for a solid
        // rectangle, close for circles/ellipses/polygons).
        const bbox = Shape_bbox(this.#shape);
        this.#inertia =
            (this.#mass *
                (bbox.width * bbox.width + bbox.height * bbox.height)) /
            12;
        this.#invInertia =
            this.#fixedRotation || this.#inertia <= 0 ? 0 : 1 / this.#inertia;
    }

    get isDynamic() {
        return this.type === BodyType.DYNAMIC;
    }

    applyForce(force: Vec2) {
        Vec2_add_m(this.force, force, this.force);
    }

    /**
     * If point is not given, the force is applied at the center of mass, i.e.
     * no torque.
     */
    applyImpulse(impulse: Vec2, point?: Vec2) {
        Vec2_addScaled_m(this.vel, impulse, this.#invMass, this.vel);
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
        this.version++;
    }
}
