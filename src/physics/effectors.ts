import { max, sqrt } from "lib0/math";
import { deg2rad, Radians, RadiansPerSecond } from "../angle";
import { cos, sin, TAU } from "../common";
import { collideToManifold, Manifold } from "../geometry/narrowphase";
import {
    CompoundShape,
    Polygon,
    Rect,
    Shape,
    Shape_contains,
    Shape_transform,
    ShapeType,
} from "../geometry/shape";
import { V2_DOWN, Vec2, Vec2_length, Vec2_rotate_a_m } from "../linearAlgebra";
import { Body } from "./Body";
import { World, WorldPlugin } from "./World";

/*
Physics effectors, after Kaplay's (surface/area/point/platform/buoyancy),
each attached to a body.

Hosts: surface and platform hosts are solid; area/point/buoyancy hosts are
typically sensors (set `sensor: true` on the host body) so bodies pass
through the region. Register both: `effector.attach(world)` adds host and
plugin, or add them separately.

Kaplay has no rotation, so its effectors apply force at the center; these
apply impulses at the contact/submerged point where that matters, producing
torque, and angular drag is a first-class term.

Drag semantics are unified: `drag` and `angularDrag` are exponential rates in
1/s everywhere. A drag of d removes the fraction 1 - exp(-d  dt) of the
velocity error toward the target this step, independent of body mass and
stable at any dt (it can approach the target but never overshoot it). Angular
drag likewise toward the host's angular velocity, and respects
fixedRotation.

Effectors run in preSolve, after force integration, so they apply impulses
directly rather than accumulating body.force for the next step. Sensor bodies
are skipped as targets unless `affectSensors` is set.
*/

/** Options shared by body effectors. */
export interface EffectorOptions {
    /** Also apply to sensor bodies. @default false */
    affectSensors?: boolean;
}

// scratch points
const impulse = new Vec2();
const point = new Vec2();

/**
 * Base class for effectors attached to a host body; subclasses act on nearby
 * bodies in preSolve and/or veto contacts in filterContact.
 */
export abstract class BodyEffector<T> implements WorldPlugin<T> {
    /** Also apply to sensor bodies. @default false */
    affectSensors: boolean;
    #candidates: Body<T>[] = [];
    // Subclasses implement whichever hook they need.
    /**
     * @internal Optional WorldPlugin hook; subclasses that push bodies
     * implement it.
     */
    preSolve?(world: World<T>, dt: number): void;
    /**
     * @internal Optional WorldPlugin hook; subclasses that veto contacts
     * implement it.
     */
    filterContact?(
        world: World<T>,
        a: Body<T>,
        b: Body<T>,
        manifold: Manifold,
    ): boolean;
    constructor(
        /** Host body the effector is attached to. */
        public body: Body<T>,
        options: EffectorOptions = {},
    ) {
        this.affectSensors = options.affectSensors ?? false;
    }
    /** Add host body and this plugin to the world. */
    attach(world: World<T>): this {
        world.addBody(this.body);
        world.addPlugin(this);
        return this;
    }
    /**
     * Other bodies near the attached body. Includes the attached body itself
     * and static bodies; callers filter with isTarget (or their own rule, such
     * as for the surface effector). The array is scratch, reused next call.
     */
    protected candidates(world: World<T>): Body<T>[] {
        return world.queryBodies(this.body.bbox, this.#candidates);
    }
    /** A body this effector may act on: not the host, moving, not a sensor. */
    protected isTarget(body: Body<T>): boolean {
        return (
            body !== this.body &&
            !body.isStatic &&
            (this.affectSensors || !body.sensor)
        );
    }
    /**
     * Manifold of host vs body if they touch/overlap, else null. Also counts a
     * body center inside the host (deep inside a sensor region the manifold
     * still exists, but a small effector body inside a big other body would not
     * be caught by the center test alone, hence both).
     */
    protected overlap(other: Body<T>): Manifold | null {
        const a = this.body.bbox;
        const b = other.bbox;
        if (
            b.pos.x > a.pos.x + a.width ||
            b.pos.x + b.width < a.pos.x ||
            b.pos.y > a.pos.y + a.height ||
            b.pos.y + b.height < a.pos.y
        ) {
            return null;
        }
        const manifold = collideToManifold(
            this.body.worldShape,
            other.worldShape,
        );
        if (manifold) return manifold;
        return Shape_contains(this.body.worldShape, other.pos) ||
            Shape_contains(other.worldShape, this.body.pos)
            ? { normal: new Vec2(0, 1), points: [] }
            : null;
    }
    /**
     * Exponential drag of a body's velocity toward a target, applied at a point
     * (default center of mass). Rate in 1/s; see file header.
     */
    protected applyDrag(
        body: Body<T>,
        targetX: number,
        targetY: number,
        drag: number,
        dt: number,
        at?: Vec2,
    ) {
        if (drag <= 0) return;
        const factor = 1 - Math.exp(-drag * dt);
        impulse.x = (targetX - body.vel.x) * factor * body.mass;
        impulse.y = (targetY - body.vel.y) * factor * body.mass;
        body.applyImpulse(impulse, at);
    }
    /** Exponential angular drag toward the host's angular velocity. */
    protected applyAngularDrag(body: Body<T>, drag: number, dt: number) {
        if (drag <= 0 || body.invInertia === 0) return;
        const factor = 1 - Math.exp(-drag * dt);
        body.omega = (body.omega +
            (this.body.omega - body.omega) * factor) as RadiansPerSecond;
    }
}

/**
 * Conveyor belt / tank tread: the host is solid, and bodies contacting it are
 * driven toward the belt surface velocity at the contact point.
 *
 * `direction` is host-local (default (1,0), the belt's top surface runs that
 * way); the underside runs opposite, as a belt loop does, which is what makes a
 * reversed belt under a vehicle work as treads. The drive uses contact-point
 * velocities on both sides (omega x r included) and the pair's effective mass
 * along the belt, so it is self-limiting -- it cannot spin a body up past belt
 * speed -- and the reaction impulse goes to the host, pushing a free host the
 * other way. Give the host low friction (0 works): ordinary contact friction
 * treats the host surface as stationary and fights the drive, while the
 * effector is the friction.
 */
export class SurfaceEffector<T> extends BodyEffector<T> {
    /** Belt direction, host-local. @default (1, 0) */
    direction: Vec2;
    /** Surface speed along direction, px/s. Negative reverses. */
    speed: number;
    /** Drive rate toward surface velocity, 1/s. @default 30 */
    rate: number;
    #dirWorld = new Vec2();
    constructor(
        host: Body<T>,
        options: {
            speed: number;
            direction?: Vec2;
            rate?: number;
        } & EffectorOptions,
    ) {
        super(host, options);
        this.speed = options.speed;
        this.direction = options.direction ?? new Vec2(1, 0);
        this.rate = options.rate ?? 30;
    }
    /**
     * @internal Drive contacting bodies toward the belt surface velocity at the
     * contact points.
     */
    preSolve(world: World<T>, dt: number) {
        const body = this.body;
        const dir = Vec2_rotate_a_m(this.direction, body.theta, this.#dirWorld);
        const dirLen = Vec2_length(dir) || 1;
        const tx = dir.x / dirLen;
        const ty = dir.y / dirLen;
        // Belt "up" (away from the top surface): direction rotated -90
        // degrees, so (1,0) -> (0,-1) in y-down coordinates.
        const upX = ty;
        const upY = -tx;
        const factor = 1 - Math.exp(-max(0, this.rate) * dt);
        const bodies = this.candidates(world);
        for (let i = 0; i < bodies.length; i++) {
            const other = bodies[i]!;
            // Unlike the other effectors, a static other body still counts:
            // a tread host driving against static ground is the tank case,
            // where only the reaction on the host is applied.
            if (
                other === body ||
                (other.isStatic && body.isStatic) ||
                (!this.affectSensors && other.sensor)
            ) {
                continue;
            }
            const manifold = this.overlap(other);
            if (!manifold || manifold.points.length === 0) continue;
            const share = factor / manifold.points.length;
            for (let p = 0; p < manifold.points.length; p++) {
                const mp = manifold.points[p]!;
                const px = mp.point.x;
                const py = mp.point.y;
                const rbx = px - other.pos.x;
                const rby = py - other.pos.y;
                const rhx = px - body.pos.x;
                const rhy = py - body.pos.y;
                // Top surface runs +direction, underside -direction.
                const side = rhx * upX + rhy * upY >= 0 ? 1 : -1;
                // Contact-point velocities, omega x r included.
                const bvx = other.vel.x - other.omega * rby;
                const bvy = other.vel.y + other.omega * rbx;
                const hvx =
                    body.vel.x - body.omega * rhy + tx * this.speed * side;
                const hvy =
                    body.vel.y + body.omega * rhx + ty * this.speed * side;
                const error = (hvx - bvx) * tx + (hvy - bvy) * ty;
                // Effective mass along the belt for the pair: linear plus
                // angular terms both sides, so the impulse that would
                // exactly match surface velocity is error / k, and the
                // rate factor only ever takes a fraction of it.
                const crossB = rbx * ty - rby * tx;
                const crossH = rhx * ty - rhy * tx;
                const k =
                    other.invMass +
                    body.invMass +
                    crossB * crossB * other.invInertia +
                    crossH * crossH * body.invInertia;
                if (k <= 0) continue;
                const lambda = (error * share) / k;
                impulse.x = tx * lambda;
                impulse.y = ty * lambda;
                point.x = px;
                point.y = py;
                other.applyImpulse(impulse, point);
                impulse.x = -impulse.x;
                impulse.y = -impulse.y;
                body.applyImpulse(impulse, point);
            }
        }
    }
}

/**
 * Wind/current region: constant force (host-local, so it rotates with the host)
 * plus drag toward the host's velocity plus an optional local flow. Host is
 * typically a sensor.
 */
export class AreaEffector<T> extends BodyEffector<T> {
    /** Force in {@link body}-local coordinates. */
    force: Vec2;
    /** Local flow velocity drag pulls toward (plus self velocity). */
    flow: Vec2;
    /** Exponential drag rate toward host velocity plus flow, 1/s. @default 0 */
    drag: number;
    /** Exponential angular drag rate toward the host's omega, 1/s. @default 0 */
    angularDrag: number;
    #scratch = new Vec2();
    constructor(
        host: Body<T>,
        options: {
            force: Vec2;
            flow?: Vec2;
            drag?: number;
            angularDrag?: number;
        } & EffectorOptions,
    ) {
        super(host, options);
        this.force = options.force;
        this.flow = options.flow ?? new Vec2();
        this.drag = options.drag ?? 0;
        this.angularDrag = options.angularDrag ?? 0;
    }
    /**
     * @internal Apply force and drag to target bodies overlapping the host
     * region.
     */
    preSolve(world: World<T>, dt: number) {
        const body = this.body;
        const force = Vec2_rotate_a_m(this.force, body.theta, this.#scratch);
        const fx = force.x;
        const fy = force.y;
        const flow = Vec2_rotate_a_m(this.flow, body.theta, this.#scratch);
        const targetX = body.vel.x + flow.x;
        const targetY = body.vel.y + flow.y;
        const bodies = this.candidates(world);
        for (let i = 0; i < bodies.length; i++) {
            const other = bodies[i]!;
            if (!this.isTarget(other) || !this.overlap(other)) continue;
            impulse.x = fx * dt;
            impulse.y = fy * dt;
            other.applyImpulse(impulse);
            this.applyDrag(other, targetX, targetY, this.drag, dt);
            this.applyAngularDrag(other, this.angularDrag, dt);
        }
    }
}

/**
 * Distance falloff for PointEffector force: constant, 1/dist, or 1/dist^2 (with
 * distanceScale).
 */
export type PointForceMode = "constant" | "inverseLinear" | "inverseSquared";

/**
 * Attractor/hole: force toward (positive magnitude) or away from the host's
 * center (plus a host-local offset), for bodies overlapping the host region.
 * Host is typically a sensor sized to the field's reach.
 *
 * Inverse modes follow Kaplay's scaling (force / (dist * distanceScale / 10),
 * squared for inverseSquared) but are capped at `maxForce` (default the
 * magnitude itself), so they cannot blow up at the center.
 */
export class PointEffector<T> extends BodyEffector<T> {
    /** Force magnitude; positive attracts toward the point, negative repels. */
    forceMagnitude: number;
    /** Scales distance in the inverse falloff modes. @default 1 */
    distanceScale: number;
    /** Distance falloff mode. @default "inverseLinear" */
    forceMode: PointForceMode;
    /**
     * Cap on force magnitude, so inverse modes cannot blow up at the center.
     *
     * @default |forceMagnitude|
     */
    maxForce: number;
    /** Host-local offset of the point from the host center. */
    offset: Vec2;
    /** Exponential drag rate toward the host's velocity, 1/s. @default 0 */
    drag: number;
    /** Exponential angular drag rate toward the host's omega, 1/s. @default 0 */
    angularDrag: number;
    #scratch = new Vec2();
    constructor(
        host: Body<T>,
        options: {
            forceMagnitude: number;
            distanceScale?: number;
            forceMode?: PointForceMode;
            maxForce?: number;
            offset?: Vec2;
            drag?: number;
            angularDrag?: number;
        } & EffectorOptions,
    ) {
        super(host, options);
        this.forceMagnitude = options.forceMagnitude;
        this.distanceScale = options.distanceScale ?? 1;
        this.forceMode = options.forceMode ?? "inverseLinear";
        this.maxForce = options.maxForce ?? Math.abs(options.forceMagnitude);
        this.offset = options.offset ?? new Vec2();
        this.drag = options.drag ?? 0;
        this.angularDrag = options.angularDrag ?? 0;
    }
    /**
     * @internal Apply point force and drag to target bodies overlapping the
     * host region.
     */
    preSolve(world: World<T>, dt: number) {
        const body = this.body;
        const offset = Vec2_rotate_a_m(this.offset, body.theta, this.#scratch);
        const cx = body.pos.x + offset.x;
        const cy = body.pos.y + offset.y;
        const bodies = this.candidates(world);
        for (let i = 0; i < bodies.length; i++) {
            const other = bodies[i]!;
            if (!this.isTarget(other) || !this.overlap(other)) continue;
            const dx = cx - other.pos.x;
            const dy = cy - other.pos.y;
            const dist = sqrt(dx * dx + dy * dy);
            if (dist < 1e-9) continue;
            const scaled = (dist * this.distanceScale) / 10;
            let magnitude =
                this.forceMode === "constant"
                    ? this.forceMagnitude
                    : this.forceMode === "inverseLinear"
                      ? this.forceMagnitude / scaled
                      : this.forceMagnitude / (scaled * scaled);
            if (magnitude > this.maxForce) magnitude = this.maxForce;
            if (magnitude < -this.maxForce) magnitude = -this.maxForce;
            const f = (magnitude * dt) / dist;
            impulse.x = dx * f;
            impulse.y = dy * f;
            other.applyImpulse(impulse);
            this.applyDrag(other, body.vel.x, body.vel.y, this.drag, dt);
            this.applyAngularDrag(other, this.angularDrag, dt);
        }
    }
}

/**
 * One-way platform: the (solid) host only collides with bodies approaching from
 * the solid side. `solidNormal` is host-local, pointing from the solid side
 * into the platform (default (0,1): solid from above). Bodies jumping up
 * through it, or hitting its sides/underside, pass through. Uses the
 * WorldPlugin.filterContact hook; approach velocity is relative to the host, so
 * a moving platform behaves.
 */
export class PlatformEffector<T> extends BodyEffector<T> {
    /** Host-local direction from the solid side into the platform. */
    solidNormal: Vec2;
    #scratch = new Vec2();
    constructor(
        host: Body<T>,
        options: { solidNormal?: Vec2 } & EffectorOptions = {},
    ) {
        super(host, options);
        this.solidNormal = options.solidNormal ?? V2_DOWN;
    }
    /** @internal Veto contacts that do not approach from the solid side. */
    filterContact(
        _world: World<T>,
        a: Body<T>,
        b: Body<T>,
        manifold: Manifold,
    ): boolean {
        let other: Body<T>;
        let nx: number;
        let ny: number;
        if (b === this.body) {
            other = a;
            nx = manifold.normal.x;
            ny = manifold.normal.y;
        } else if (a === this.body) {
            other = b;
            nx = -manifold.normal.x;
            ny = -manifold.normal.y;
        } else {
            return true;
        }
        const normal = Vec2_rotate_a_m(
            this.solidNormal,
            this.body.theta,
            this.#scratch,
        );
        const len = Vec2_length(normal) || 1;
        const snx = normal.x / len;
        const sny = normal.y / len;
        // Normal (other -> host) must align with the solid direction, and
        // the other body must not be moving away through it (relative to
        // the host).
        if (nx * snx + ny * sny < 0.5) return false;
        const approach =
            (other.vel.x - this.body.vel.x) * snx +
            (other.vel.y - this.body.vel.y) * sny;
        return approach > -1;
    }
}

// --- buoyancy ---------------------------------------------------------------

/** Scratch polygon vertices, reused; grown as needed, never shrunk. */
const scratchPts: Vec2[] = [];
const scratchClipped: Vec2[] = [];
const scratchShape: { current: Shape | undefined } = { current: undefined };

const scratch = (pool: Vec2[], i: number, x: number, y: number) => {
    const v = (pool[i] ??= new Vec2());
    v.x = x;
    v.y = y;
    return v;
};

/**
 * Write a shape's outline (world coordinates) into scratchPts, return the
 * vertex count. Compound shapes return -1: the caller recurses into parts so
 * submerged area sums over all of them.
 */
const outlineOf = (shape: Shape): number => {
    switch (shape.type) {
        case ShapeType.POLYGON: {
            const pts = (shape as Polygon).pts;
            for (let i = 0; i < pts.length; i++) {
                scratch(scratchPts, i, pts[i]!.x, pts[i]!.y);
            }
            return pts.length;
        }
        case ShapeType.RECTANGLE: {
            const { pos, width, height } = shape as Rect;
            scratch(scratchPts, 0, pos.x, pos.y);
            scratch(scratchPts, 1, pos.x + width, pos.y);
            scratch(scratchPts, 2, pos.x + width, pos.y + height);
            scratch(scratchPts, 3, pos.x, pos.y + height);
            return 4;
        }
        case ShapeType.CIRCLE:
        case ShapeType.ELLIPSE: {
            const rx =
                shape.type === ShapeType.CIRCLE ? shape.radius : shape.radiusX;
            const ry =
                shape.type === ShapeType.CIRCLE ? shape.radius : shape.radiusY;
            const angle =
                shape.type === ShapeType.ELLIPSE
                    ? deg2rad(shape.angle)
                    : (0 as Radians);
            const ca = cos(angle);
            const sa = sin(angle);
            for (let i = 0; i < 16; i++) {
                const t = ((i / 16) * TAU) as Radians;
                const ex = cos(t) * rx;
                const ey = sin(t) * ry;
                scratch(
                    scratchPts,
                    i,
                    shape.center.x + ex * ca - ey * sa,
                    shape.center.y + ex * sa + ey * ca,
                );
            }
            return 16;
        }
        default:
            return -1;
    }
};

interface SubmergedAcc {
    area: number;
    /** Area-weighted centroid sums. */
    cx: number;
    cy: number;
}

/**
 * Accumulate the part of a shape below `level` (y-down: submerged is y > level)
 * into acc: clip the outline against the level line (Sutherland-Hodgman, one
 * plane), shoelace area + centroid. Compounds recurse over parts.
 */
const accumulateSubmerged = (
    shape: Shape,
    level: number,
    acc: SubmergedAcc,
) => {
    if (shape.type === ShapeType.COMPOUND) {
        const compound = shape as CompoundShape;
        for (let i = 0; i < compound.parts.length; i++) {
            scratchShape.current = Shape_transform(
                compound.parts[i]!,
                compound.transform,
                scratchShape.current,
            );
            accumulateSubmerged(scratchShape.current, level, acc);
        }
        return;
    }
    const n = outlineOf(shape);
    if (n < 3) return;
    let m = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) {
        const px = scratchPts[i]!.x;
        const py = scratchPts[i]!.y;
        const qx = scratchPts[j]!.x;
        const qy = scratchPts[j]!.y;
        const pIn = py >= level;
        const qIn = qy >= level;
        if (pIn !== qIn) {
            const t = (level - qy) / (py - qy);
            scratch(scratchClipped, m++, qx + t * (px - qx), level);
        }
        if (pIn) scratch(scratchClipped, m++, px, py);
    }
    if (m < 3) return;
    let crossSum = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0, j = m - 1; i < m; j = i++) {
        const q = scratchClipped[j]!;
        const p = scratchClipped[i]!;
        const cross = q.x * p.y - p.x * q.y;
        crossSum += cross;
        cx += (q.x + p.x) * cross;
        cy += (q.y + p.y) * cross;
    }
    if (crossSum === 0) return;
    const area = crossSum / 2;
    // Signed area: centroid divides by 6*area = 3*crossSum either winding;
    // accumulate absolute area with the true centroid.
    const centroidX = cx / (3 * crossSum);
    const centroidY = cy / (3 * crossSum);
    const absArea = area < 0 ? -area : area;
    acc.area += absArea;
    acc.cx += centroidX * absArea;
    acc.cy += centroidY * absArea;
};

/**
 * Buoyancy without particles: bodies overlapping the host region get an upward
 * force proportional to submerged area (outline clipped at the surface level),
 * applied at the submerged centroid so it torques, plus drag toward the host
 * velocity plus optional local flow. The surface level is the host's top edge,
 * so the host's height is the water depth; host is typically a sensor. Drag is
 * the unified exponential rate, scaled by displaced/body mass (added mass: the
 * water a light body must shove aside dominates its inertia); because the
 * factor is 1 - exp(-rate * dt) it approaches the target but never overshoots,
 * so light bodies settle instead of oscillating with growing amplitude.
 */
export class BuoyancyEffector<T> extends BodyEffector<T> {
    /** Fluid density (mass per area, same units as Body density). */
    density: number;
    /**
     * Exponential drag rate toward host velocity plus flow, 1/s, scaled by
     * displaced/body mass. @default 1
     */
    drag: number;
    /**
     * Exponential angular drag rate toward the host's omega, 1/s, scaled by
     * submerged fraction. @default 0.2
     */
    angularDrag: number;
    /** Local flow velocity drag pulls toward (plus host velocity). */
    flow: Vec2;
    #scratch = new Vec2();
    #acc: SubmergedAcc = { area: 0, cx: 0, cy: 0 };
    constructor(
        host: Body<T>,
        options: {
            density?: number;
            drag?: number;
            angularDrag?: number;
            flow?: Vec2;
        } & EffectorOptions = {},
    ) {
        super(host, options);
        this.density = options.density ?? 1;
        this.drag = options.drag ?? 1;
        this.angularDrag = options.angularDrag ?? 0.2;
        this.flow = options.flow ?? new Vec2();
    }
    /**
     * @internal Apply buoyancy at the submerged centroid, plus drag, to
     * overlapping bodies.
     */
    preSolve(world: World<T>, dt: number) {
        const body = this.body;
        const level = body.bbox.pos.y;
        const flow = Vec2_rotate_a_m(this.flow, body.theta, this.#scratch);
        const targetX = body.vel.x + flow.x;
        const targetY = body.vel.y + flow.y;
        const bodies = this.candidates(world);
        for (let i = 0; i < bodies.length; i++) {
            const other = bodies[i]!;
            if (!this.isTarget(other)) continue;
            if (other.bbox.pos.y + other.bbox.height <= level) continue;
            if (!this.overlap(other)) continue;
            const acc = this.#acc;
            acc.area = 0;
            acc.cx = 0;
            acc.cy = 0;
            accumulateSubmerged(other.worldShape, level, acc);
            if (acc.area <= 0) continue;
            const displaced = this.density * acc.area;
            impulse.x = -world.gravity.x * displaced * dt;
            impulse.y = -world.gravity.y * displaced * dt;
            point.x = acc.cx / acc.area;
            point.y = acc.cy / acc.area;
            other.applyImpulse(impulse, point);
            const fraction =
                other.area > 0 ? Math.min(1, acc.area / other.area) : 1;
            this.applyDrag(
                other,
                targetX,
                targetY,
                this.drag * (other.mass > 0 ? displaced / other.mass : 1),
                dt,
                point,
            );
            this.applyAngularDrag(other, this.angularDrag * fraction, dt);
        }
    }
}
