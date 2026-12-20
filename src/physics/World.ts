import { max, min, sqrt } from "lib0/math";
import { EventDispatcher } from "../events";
import { BroadphaseAlgorithm } from "../geometry/broadphase";
import { collideToManifold, Manifold } from "../geometry/narrowphase";
import { Shape_bbox, Shape_transform } from "../geometry/shape";
import { szudzikPair, unszudzik } from "../hash";
import { Mat23, Vec2 } from "../linearAlgebra";
import { clamp } from "../misc";
import { Body, BodyType } from "./Body";

export interface WorldOptions<T> {
    /** @default new Vec2(0, 980) // 100 pixels per meter, y-down */
    gravity?: Vec2;
    /** Broadphase instance. {@link BVHTree} is recommended for most things. */
    broadphase: BroadphaseAlgorithm<Body<T>>;
    /**
     * Global collision filtering; return false to veto the pair. Called during
     * broadphase pair iteration, so keep it cheap. If omitted, everything collides.
     */
    shouldCollide?: (a: Body<T>, b: Body<T>) => boolean;
    /** @default 8 */
    velSteps?: number;
    /** @default 3 */
    posSteps?: number;
    /**
     * Fraction of penetration corrected per position iteration.
     *
     * @default 0.2
     */
    beta?: number;
    /**
     * Penetration allowed before correction kicks in (slop).
     *
     * @default 0.5
     */
    slop?: number;
}

export interface WorldEvents<T> {
    contactbegin: [a: Body<T>, b: Body<T>, manifold: Manifold];
    contactend: [a: Body<T>, b: Body<T>];
}

interface ContactPoint {
    point: Vec2;
    normal: Vec2;
    separation: number;
    id: number;
    normalImpulse: number;
    tangentImpulse: number;
    normalMass: number;
    tangentMass: number;
    velocityBias: number;
    // Lever arms, recomputed in prepare.
    rax: number;
    ray: number;
    rbx: number;
    rby: number;
}

interface Contact<T> {
    a: Body<T>;
    b: Body<T>;
    friction: number;
    restitution: number;
    sensor: boolean;
    points: ContactPoint[];
    /** Pair key for the warm-start cache. */
    key: number;
}

/**
 * Box2D-style world: semi-implicit Euler integration, sequential-impulse
 * velocity solver with warm starting, split positional correction.
 *
 * Step order (Box2D's): integrate forces -> broadphase + manifolds -> solve
 * velocity constraints (contacts, iterated) -> integrate positions -> solve
 * position constraints (push out penetration, iterated).
 */
export class World<T> extends EventDispatcher<WorldEvents<T>> {
    gravity: Vec2;
    broadphase: BroadphaseAlgorithm<Body<T>>;
    /**
     * Global collision filtering; return false to veto the pair. Called during
     * broadphase pair iteration, so keep it cheap. If not given, everything collides.
     */
    shouldCollide?: (a: Body<T>, b: Body<T>) => boolean;
    velSteps: number;
    posSteps: number;
    beta: number;
    slop: number;

    #bodies: Body<T>[] = [];
    #contacts: Contact<T>[] = [];
    /** Warm-start impulses by pair key -> point id -> [normal, tangent]. */
    #impulseCache = new Map<number, Map<number, [number, number]>>();
    #touchingPairs = new Set<number>();
    #transform = new Mat23();

    constructor(options: WorldOptions<T>) {
        super();
        this.gravity = options.gravity ?? new Vec2(0, 980);
        this.broadphase = options.broadphase;
        this.shouldCollide = options.shouldCollide;
        this.velSteps = options.velSteps ?? 8;
        this.posSteps = options.posSteps ?? 3;
        this.beta = options.beta ?? 0.2;
        this.slop = options.slop ?? 0.5;
    }

    addBody(body: Body<T>): Body<T> {
        this.#bodies.push(body);
        this.broadphase.add(body);
        this.#refreshWorldShape(body);
        return body;
    }

    removeBody(body: Body<T>) {
        const index = this.#bodies.indexOf(body);
        if (index >= 0) {
            this.#bodies[index] = this.#bodies[this.#bodies.length - 1]!;
            this.#bodies.length--;
        }
        this.broadphase.remove(body);
    }

    get bodies(): readonly Body<T>[] {
        return this.#bodies;
    }

    #refreshWorldShape(body: Body<T>) {
        const cos = Math.cos(body.theta);
        const sin = Math.sin(body.theta);
        const t = this.#transform;
        t.a = cos;
        t.b = sin;
        t.c = -sin;
        t.d = cos;
        t.e = body.pos.x;
        t.f = body.pos.y;
        body.worldShape = Shape_transform(body.shape, t, body.worldShape);
        Shape_bbox(body.worldShape, body.bbox);
    }

    step(dt: number) {
        if (dt <= 0) return;
        const bodies = this.#bodies;

        // Integrate forces (semi-implicit Euler: velocity first).
        for (let i = 0; i < bodies.length; i++) {
            const body = bodies[i]!;
            if (body.type === BodyType.DYNAMIC) {
                body.vel.x +=
                    dt *
                    (this.gravity.x * body.gravityScale +
                        body.force.x * body.invMass);
                body.vel.y +=
                    dt *
                    (this.gravity.y * body.gravityScale +
                        body.force.y * body.invMass);
                body.omega += dt * body.torque * body.invInertia;
                const linearDamp = 1 / (1 + dt * body.linearDamping);
                body.vel.x *= linearDamp;
                body.vel.y *= linearDamp;
                body.omega *= 1 / (1 + dt * body.angularDamping);
            }
            body.force.x = 0;
            body.force.y = 0;
            body.torque = 0;
            this.#refreshWorldShape(body);
        }

        // Broadphase + narrowphase.
        this.broadphase.update(
            (body) => body.bbox,
            (body) => body.version,
        );
        this.#buildContacts();

        // Solve velocity constraints.
        for (let i = 0; i < this.#contacts.length; i++) {
            this.#prepareContact(this.#contacts[i]!);
        }
        for (let iteration = 0; iteration < this.velSteps; iteration++) {
            for (let i = 0; i < this.#contacts.length; i++) {
                const contact = this.#contacts[i]!;
                if (!contact.sensor) this.#solveVelocity(contact);
            }
        }
        this.#storeImpulses();

        // Integrate positions.
        for (let i = 0; i < bodies.length; i++) {
            const body = bodies[i]!;
            if (body.type === BodyType.STATIC) continue;
            body.pos.x += dt * body.vel.x;
            body.pos.y += dt * body.vel.y;
            body.theta += dt * body.omega;
            body.version++;
            this.#refreshWorldShape(body);
        }

        // Solve position constraints: push out penetration.
        for (let j = 0; j < this.posSteps; j++) {
            let maxPenetration = 0;
            for (let k = 0; k < this.#contacts.length; k++) {
                const contact = this.#contacts[k]!;
                if (contact.sensor) continue;
                const penetration = this.#solvePosition(contact);
                if (penetration > maxPenetration) {
                    maxPenetration = penetration;
                }
            }
            if (maxPenetration <= this.slop) break;
        }
        for (let n = 0; n < bodies.length; n++) {
            const body = bodies[n]!;
            if (body.type !== BodyType.STATIC) {
                body.version++;
                this.#refreshWorldShape(body);
            }
        }
    }

    #buildContacts() {
        this.#contacts.length = 0;
        const touchingNow = new Set<number>();
        this.broadphase.iterPairs(
            () => true,
            (a, b) => {
                if (a.type === BodyType.STATIC && b.type === BodyType.STATIC) {
                    return;
                }
                if (this.shouldCollide && !this.shouldCollide(a, b)) {
                    return;
                }
                const manifold = collideToManifold(a.worldShape, b.worldShape);
                if (!manifold || manifold.points.length === 0) return;
                const key = szudzikPair(min(a.id, b.id), max(a.id, b.id));
                touchingNow.add(key);
                const cached = this.#impulseCache.get(key);
                const points: ContactPoint[] = [];
                for (let i = 0; i < manifold.points.length; i++) {
                    const p = manifold.points[i]!;
                    const warm = cached?.get(p.id);
                    points.push({
                        point: p.point,
                        normal: p.normal,
                        separation: p.separation,
                        id: p.id,
                        normalImpulse: warm ? warm[0] : 0,
                        tangentImpulse: warm ? warm[1] : 0,
                        normalMass: 0,
                        tangentMass: 0,
                        velocityBias: 0,
                        rax: 0,
                        ray: 0,
                        rbx: 0,
                        rby: 0,
                    });
                }
                this.#contacts.push({
                    a,
                    b,
                    friction: sqrt(a.material.friction * b.material.friction),
                    restitution: max(
                        a.material.restitution,
                        b.material.restitution,
                    ),
                    sensor: a.sensor || b.sensor,
                    points,
                    key,
                });
                if (!this.#touchingPairs.has(key)) {
                    this.emit("contactbegin", [a, b, manifold]);
                }
            },
        );
        if (this.numListeners("contactend") > 0) {
            for (const key of this.#touchingPairs) {
                if (!touchingNow.has(key)) {
                    // Bodies for the ended pair are recovered by id lookup.
                    const { 0: idA, 1: idB } = unszudzik(key);
                    const a = this.#bodyById(idA);
                    const b = this.#bodyById(idB);
                    if (a && b) this.emit("contactend", [a, b]);
                }
            }
        }
        this.#touchingPairs = touchingNow;
    }

    #bodyById(id: number): Body<T> | undefined {
        for (let i = 0; i < this.#bodies.length; i++) {
            if (this.#bodies[i]!.id === id) return this.#bodies[i];
        }
        return undefined;
    }

    #prepareContact(contact: Contact<T>) {
        const { a, b } = contact;
        for (let i = 0; i < contact.points.length; i++) {
            const p = contact.points[i]!;
            p.rax = p.point.x - a.pos.x;
            p.ray = p.point.y - a.pos.y;
            p.rbx = p.point.x - b.pos.x;
            p.rby = p.point.y - b.pos.y;
            const nx = p.normal.x;
            const ny = p.normal.y;
            const tx = -ny;
            const ty = nx;
            const rnA = p.rax * ny - p.ray * nx;
            const rnB = p.rbx * ny - p.rby * nx;
            const rtA = p.rax * ty - p.ray * tx;
            const rtB = p.rbx * ty - p.rby * tx;
            const kn =
                a.invMass +
                b.invMass +
                a.invInertia * rnA * rnA +
                b.invInertia * rnB * rnB;
            const kt =
                a.invMass +
                b.invMass +
                a.invInertia * rtA * rtA +
                b.invInertia * rtB * rtB;
            p.normalMass = kn > 0 ? 1 / kn : 0;
            p.tangentMass = kt > 0 ? 1 / kt : 0;

            // Restitution bias from pre-solve relative normal velocity.
            const rvx = b.vel.x - b.omega * p.rby - (a.vel.x - a.omega * p.ray);
            const rvy = b.vel.y + b.omega * p.rbx - (a.vel.y + a.omega * p.rax);
            const vn = rvx * nx + rvy * ny;
            p.velocityBias = vn < -50 ? -contact.restitution * vn : 0;

            // Warm start: apply last step's accumulated impulses.
            if (p.normalImpulse !== 0 || p.tangentImpulse !== 0) {
                const ix = nx * p.normalImpulse + tx * p.tangentImpulse;
                const iy = ny * p.normalImpulse + ty * p.tangentImpulse;
                this.#applyImpulse(a, -ix, -iy, p.rax, p.ray);
                this.#applyImpulse(b, ix, iy, p.rbx, p.rby);
            }
        }
    }

    #applyImpulse(
        body: Body<T>,
        ix: number,
        iy: number,
        rx: number,
        ry: number,
    ) {
        body.vel.x += ix * body.invMass;
        body.vel.y += iy * body.invMass;
        body.omega += (rx * iy - ry * ix) * body.invInertia;
    }

    #solveVelocity(contact: Contact<T>) {
        const { a, b } = contact;
        for (let i = 0; i < contact.points.length; i++) {
            const p = contact.points[i]!;
            const nx = p.normal.x;
            const ny = p.normal.y;
            const tx = -ny;
            const ty = nx;

            // Friction first (Box2D order), clamped by normal impulse.
            let rvx = b.vel.x - b.omega * p.rby - (a.vel.x - a.omega * p.ray);
            let rvy = b.vel.y + b.omega * p.rbx - (a.vel.y + a.omega * p.rax);
            const vt = rvx * tx + rvy * ty;
            let lambda = -vt * p.tangentMass;
            const maxFriction = contact.friction * p.normalImpulse;
            const newTangent = clamp(
                p.tangentImpulse + lambda,
                -maxFriction,
                maxFriction,
            );
            lambda = newTangent - p.tangentImpulse;
            p.tangentImpulse = newTangent;
            this.#applyImpulse(a, -tx * lambda, -ty * lambda, p.rax, p.ray);
            this.#applyImpulse(b, tx * lambda, ty * lambda, p.rbx, p.rby);

            // Normal: drive relative normal velocity to velocityBias,
            // accumulated impulse clamped >= 0 (contacts only push).
            rvx = b.vel.x - b.omega * p.rby - (a.vel.x - a.omega * p.ray);
            rvy = b.vel.y + b.omega * p.rbx - (a.vel.y + a.omega * p.rax);
            const vn = rvx * nx + rvy * ny;
            lambda = (p.velocityBias - vn) * p.normalMass;
            const newNormal = max(p.normalImpulse + lambda, 0);
            lambda = newNormal - p.normalImpulse;
            p.normalImpulse = newNormal;
            this.#applyImpulse(a, -nx * lambda, -ny * lambda, p.rax, p.ray);
            this.#applyImpulse(b, nx * lambda, ny * lambda, p.rbx, p.rby);
        }
    }

    /** Returns the deepest penetration found (for early-out). */
    #solvePosition(contact: Contact<T>): number {
        const { a, b } = contact;
        // Recompute the manifold at current positions.
        this.#refreshWorldShape(a);
        this.#refreshWorldShape(b);
        const manifold = collideToManifold(a.worldShape, b.worldShape);
        if (!manifold) return 0;
        let maxPenetration = 0;
        const invMassSum = a.invMass + b.invMass;
        if (invMassSum === 0) return 0;
        for (let i = 0; i < manifold.points.length; i++) {
            const p = manifold.points[i]!;
            const penetration = -p.separation;
            if (penetration > maxPenetration) maxPenetration = penetration;
            const correction =
                (this.beta * max(penetration - this.slop, 0)) / invMassSum;
            const cx = p.normal.x * correction;
            const cy = p.normal.y * correction;
            a.pos.x -= cx * a.invMass;
            a.pos.y -= cy * a.invMass;
            b.pos.x += cx * b.invMass;
            b.pos.y += cy * b.invMass;
            // Angular positional correction (NGS-lite): rotate by the
            // penetration torque, scaled the same way.
            const rax = p.point.x - a.pos.x;
            const ray = p.point.y - a.pos.y;
            const rbx = p.point.x - b.pos.x;
            const rby = p.point.y - b.pos.y;
            a.theta -=
                this.beta *
                max(penetration - this.slop, 0) *
                a.invInertia *
                (rax * p.normal.y - ray * p.normal.x) *
                a.mass *
                0.1;
            b.theta +=
                this.beta *
                max(penetration - this.slop, 0) *
                b.invInertia *
                (rbx * p.normal.y - rby * p.normal.x) *
                b.mass *
                0.1;
        }
        return maxPenetration;
    }

    #storeImpulses() {
        this.#impulseCache.clear();
        for (let i = 0; i < this.#contacts.length; i++) {
            const contact = this.#contacts[i]!;
            let byPoint = this.#impulseCache.get(contact.key);
            if (!byPoint) {
                byPoint = new Map();
                this.#impulseCache.set(contact.key, byPoint);
            }
            for (let j = 0; j < contact.points.length; j++) {
                const p = contact.points[j]!;
                byPoint.set(p.id, [p.normalImpulse, p.tangentImpulse]);
            }
        }
    }
}
