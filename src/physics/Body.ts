import { Shape, Shape_area, Shape_bbox } from "../geometry/shape";
import { Rect } from "../geometry/shape/Rect";
import { Vec2, Vec2_clone } from "../linearAlgebra";

export const enum BodyType {
    STATIC = 0,
    KINEMATIC = 1,
    DYNAMIC = 2,
}

export interface BodyOptions {
    type?: BodyType;
    /** World position of the body origin (its center of mass). */
    position?: Vec2;
    /** Radians. */
    angle?: number;
    velocity?: Vec2;
    /** Radians per second. */
    angularVelocity?: number;
    density?: number;
    friction?: number;
    restitution?: number;
    linearDamping?: number;
    angularDamping?: number;
    gravityScale?: number;
    fixedRotation?: boolean;
    /** Sensors report contacts but produce no response. */
    sensor?: boolean;
    /**
     * Collision filtering: collide if (a.category & b.mask) && (b.category &
     * a.mask).
     */
    category?: number;
    mask?: number;
    /** Arbitrary user data (e.g. the Nova GameObj). */
    userData?: unknown;
}

let nextBodyId = 1;

/**
 * A rigid body: one shape (compound shapes are one body with many parts, as in
 * Box2D's fixtures) in local coordinates centered on the center of mass, plus
 * the usual Box2D state. Angles are radians.
 */
export class Body {
    readonly id = nextBodyId++;
    readonly shape: Shape;
    type: BodyType;
    pos: Vec2;
    theta: number;
    vel: Vec2;
    omega: number;
    force = new Vec2();
    torque = 0;
    density: number;
    friction: number;
    restitution: number;
    linearDamping: number;
    angularDamping: number;
    gravityScale: number;
    fixedRotation: boolean;
    sensor: boolean;
    category: number;
    mask: number;
    userData: unknown;

    mass = 0;
    invMass = 0;
    inertia = 0;
    invInertia = 0;
    /** Shape transformed to world space, refreshed each step. */
    worldShape: Shape;
    /** World bbox, refreshed each step. */
    bbox = new Rect(new Vec2(), 0, 0);
    /** Bumped whenever position/angle changes; broadphase version hook. */
    version = 0;

    constructor(shape: Shape, options: BodyOptions = {}) {
        this.shape = shape;
        this.worldShape = shape;
        this.type = options.type ?? BodyType.DYNAMIC;
        this.pos = options.position ? Vec2_clone(options.position) : new Vec2();
        this.theta = options.angle ?? 0;
        this.vel = options.velocity ? Vec2_clone(options.velocity) : new Vec2();
        this.omega = options.angularVelocity ?? 0;
        this.density = options.density ?? 1;
        this.friction = options.friction ?? 0.3;
        this.restitution = options.restitution ?? 0;
        this.linearDamping = options.linearDamping ?? 0;
        this.angularDamping = options.angularDamping ?? 0;
        this.gravityScale = options.gravityScale ?? 1;
        this.fixedRotation = options.fixedRotation ?? false;
        this.sensor = options.sensor ?? false;
        this.category = options.category ?? 0x0001;
        this.mask = options.mask ?? 0xffffffff;
        this.userData = options.userData;
        this.#computeMass();
    }

    #computeMass() {
        if (this.type !== BodyType.DYNAMIC) {
            this.mass = 0;
            this.invMass = 0;
            this.inertia = 0;
            this.invInertia = 0;
            return;
        }
        const area = Shape_area(this.shape);
        this.mass = area * this.density;
        this.invMass = this.mass > 0 ? 1 / this.mass : 0;
        // Inertia approximation from the local bbox (exact for a solid
        // rectangle, close for circles/ellipses/polygons). TODO: exact
        // per-shape formulas.
        const bbox = Shape_bbox(this.shape);
        this.inertia =
            (this.mass *
                (bbox.width * bbox.width + bbox.height * bbox.height)) /
            12;
        this.invInertia =
            this.fixedRotation || this.inertia <= 0 ? 0 : 1 / this.inertia;
    }

    get isDynamic() {
        return this.type === BodyType.DYNAMIC;
    }

    applyForce(force: Vec2) {
        this.force.x += force.x;
        this.force.y += force.y;
    }

    applyImpulse(impulse: Vec2, point?: Vec2) {
        this.vel.x += impulse.x * this.invMass;
        this.vel.y += impulse.y * this.invMass;
        if (point) {
            const rx = point.x - this.pos.x;
            const ry = point.y - this.pos.y;
            this.omega += (rx * impulse.y - ry * impulse.x) * this.invInertia;
        }
    }

    /** Teleport */
    setTransform(position: Vec2, angle: number) {
        this.pos.x = position.x;
        this.pos.y = position.y;
        this.theta = angle;
        this.version++;
    }
}
