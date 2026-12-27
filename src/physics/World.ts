import { max, min, sqrt } from "lib0/math";
import { cos, sin } from "../common";
import { EventDispatcher } from "../events";
import { BroadphaseAlgorithm } from "../geometry/broadphase";
import { cached_collideToManifold, Manifold } from "../geometry/narrowphase";
import { Rect, Shape_bbox, Shape_transform } from "../geometry/shape";
import { szudzikPair } from "../hash";
import {
    Mat23,
    Vec2,
    Vec2_addScaled_m,
    Vec2_length,
    Vec2_scaleC_m,
} from "../linearAlgebra";
import { clamp } from "../misc";
import { Body } from "./Body";
import { Fluid } from "./fluid/Fluid";
import { Joint } from "./joints/Joint";

const pairKey = (a: Body<unknown>, b: Body<unknown>) =>
    szudzikPair(min(a.id, b.id), max(a.id, b.id));

export interface WorldOptions<T> {
    /** @default new Vec2(0, 980) // 100 pixels per meter, y-down */
    gravity?: Vec2;
    /**
     * Broadphase for dynamic bodies. {@link BVHTree} is recommended for most
     * things. Dynamic bodies pair among themselves through this one.
     */
    dynamicBroadphase: BroadphaseAlgorithm<Body<T>>;
    /**
     * Broadphase for kinematic/static bodies, since two static or kinematic
     * bodies can never collide. Keeping them separate (kaplayjs/kaplay#1191,
     * Box2D V3's dynamic/static trees) means static geometry never churns the
     * dynamic structure.
     */
    staticBroadphase: BroadphaseAlgorithm<Body<T>>;
    /**
     * Global collision filtering; return false to veto the pair. Called during
     * broadphase pair iteration, so keep it cheap. If omitted, everything
     * collides.
     */
    shouldCollide?: (a: Body<T>, b: Body<T>) => boolean;
    /**
     * Solver substeps per step (Box2D v3 style): constraints are soft
     * spring-dampers solved once per substep, positions integrated per substep.
     * More substeps = stiffer, stabler stacks and joints.
     *
     * @default 8
     */
    substeps?: number;
    /**
     * Contact stiffness in hertz. Box2D v3 defaults to 30 in meter units; 45
     * suits this library's pixel scale (30 was unstable in stacks). Higher is
     * stiffer but needs more substeps to stay stable.
     *
     * @default 45
     */
    contactHertz?: number;
    /**
     * Contact damping ratio (Box2D v3 default 10, heavily overdamped so the
     * bias does not bounce).
     *
     * @default 10
     */
    contactDampingRatio?: number;
    /**
     * Penetration allowed before correction kicks in.
     *
     * @default 0.5
     */
    slop?: number;
    /**
     * Scale for velocity-scaled speculative contacts (Box2D v3 style): pairs
     * with high relative velocity towards each other generate contacts up to
     * min(closingSpeed * dt + slop, 256) * scale px before touching, and the
     * solver caps approach speed at separation / dt so fast bodies can stop at
     * the surface instead of tunneling. 0 disables it. The 256px cap bounds
     * broadphase query expansion; at 60Hz that still covers ~15000 px/s closing
     * speed.
     *
     * @default 1
     */
    speculativeMargin?: number;
    /**
     * Islands (connected components via contacts and joints; static bodies are
     * boundaries, sensors do not connect) sleep when every dynamic body stays
     * below the sleep thresholds for {@link sleepTime} seconds. Sleeping bodies
     * skip integration and solving until woken by a contact or joint with an
     * awake body, an impulse/force, or a teleport. Sleep and wake emit no
     * contact events by themselves: touching pairs stay touching across the
     * transition.
     *
     * @default true
     */
    allowSleep?: boolean;
    /** Seconds below thresholds before an island sleeps. @default 0.5 */
    sleepTime?: number;
    /** Linear sleep threshold, px/s. @default 5 */
    sleepLinearThreshold?: number;
    /** Angular sleep threshold, rad/s. @default 0.1 */
    sleepAngularThreshold?: number;
}

/**
 * Hookable plugin addition to the world step (fluids, electronics, ...).
 * preSolve runs after forces are integrated and before the velocity solver, so
 * plugins can apply impulses bodies then solve with; postStep runs after
 * position solving.
 */
export interface WorldPlugin<T> {
    preSolve?(world: World<T>, dt: number): void;
    postStep?(world: World<T>, dt: number): void;
    /**
     * Veto a contact pair before it enters the solver (one-way platforms).
     * Return false to skip the pair entirely this step. Called with the
     * manifold, normal pointing a -> b.
     */
    filterContact?(
        world: World<T>,
        a: Body<T>,
        b: Body<T>,
        manifold: Manifold,
    ): boolean;
    /**
     * Declare extra island links beyond contacts/joints (e.g. bodies whose
     * motors share an electric circuit sleep/wake as one island). Called during
     * island rebuild each step: union(a, b) merges two bodies' islands,
     * keepAwake(body) prevents that body's island from sleeping this step (and
     * wakes it if asleep).
     */
    islandLinks?(
        world: World<T>,
        union: (a: Body<T>, b: Body<T>) => void,
        keepAwake: (body: Body<T>) => void,
    ): void;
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
    warmNormal: number;
    warmTangent: number;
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
    /** Cached manifold the points came from; impulses written back to it. */
    manifold: Manifold;
    // Body positions at last prepare, for updating point separation by
    // relative displacement between substeps.
    prevAx: number;
    prevAy: number;
    prevBx: number;
    prevBy: number;
}

const Body_getBbox = (body: Body<any>) => body.bbox;
const Body_getVersion = (body: Body<any>) => body.version;

/**
 * Box2D v3-style world: semi-implicit Euler, soft constraints solved in
 * substeps with warm starting. No separate position solver: penetration enters
 * the velocity solve as a bias velocity derived from the contact stiffness, and
 * positions integrate per substep.
 *
 * Step order: integrate forces -> broadphase + manifolds -> plugins -> per
 * substep: prepare constraints, solve velocity constraints, integrate
 * positions.
 */
export class World<T> extends EventDispatcher<WorldEvents<T>> {
    gravity: Vec2;
    dynamicBroadphase: BroadphaseAlgorithm<Body<T>>;
    staticBroadphase: BroadphaseAlgorithm<Body<T>>;
    /**
     * Global collision filtering; return false to veto the pair. Called during
     * broadphase pair iteration, so keep it cheap. If not given, everything
     * collides.
     */
    shouldCollide?: (a: Body<T>, b: Body<T>) => boolean;
    substeps: number;
    contactHertz: number;
    contactDampingRatio: number;
    slop: number;
    speculativeMargin: number;
    allowSleep: boolean;
    sleepTime: number;
    sleepLinearThreshold: number;
    sleepAngularThreshold: number;

    #bodies: Body<T>[] = [];
    #plugins: WorldPlugin<T>[] = [];
    #joints: Joint<T>[] = [];
    /**
     * Pair keys (szudzik of body ids) that must not collide because a joint
     * connects them, refcounted since several joints can share a pair.
     * Maintained on add/removeJoint so pair iteration is an O(1) lookup.
     */
    #nonCollidingPairs = new Map<number, number>();
    #stepping = false;
    /** AddBody/removeBody calls made from callbacks during a step. */
    #pendingMutations: [isAdd: boolean, Body<T>][] = [];
    #pendingPluginMutations: [isAdd: boolean, WorldPlugin<T>][] = [];
    #contacts: Contact<T>[] = [];
    /**
     * Warm-start manifold cache, keyed by pair key. Points carry last step's
     * normal/tangent impulses (written back after the velocity solve), matched
     * by feature id in cached_collideToManifold.
     */
    #manifoldCache = new Map<number, Manifold>();
    /**
     * Touching pairs by key, kept so contactend can name both bodies even after
     * one of them has been removed from the world.
     */
    #touchingPairs = new Map<number, Contact<T>>();
    #scratchTransform = new Mat23();
    #scratchRect = new Rect(new Vec2(), new Vec2());
    #stepDt = 0;
    // Contact soft coefficients for the current substep length.
    #kContactMass = 1;
    #kContactImpulse = 0;
    #kContactBias = 0;
    #queryOut: Body<T>[] | undefined;
    #queryCb = (body: Body<T>) => {
        this.#queryOut!.push(body);
        return false;
    };

    constructor(options: WorldOptions<T>) {
        super();
        this.gravity = options.gravity ?? new Vec2(0, 980);
        this.dynamicBroadphase = options.dynamicBroadphase;
        this.staticBroadphase = options.staticBroadphase;
        this.shouldCollide = options.shouldCollide;
        this.substeps = options.substeps ?? 8;
        this.contactHertz = options.contactHertz ?? 45;
        this.contactDampingRatio = options.contactDampingRatio ?? 10;
        this.slop = options.slop ?? 0.5;
        this.speculativeMargin = options.speculativeMargin ?? 1;
        this.allowSleep = options.allowSleep ?? true;
        this.sleepTime = options.sleepTime ?? 0.5;
        this.sleepLinearThreshold = options.sleepLinearThreshold ?? 5;
        this.sleepAngularThreshold = options.sleepAngularThreshold ?? 0.1;
    }

    /**
     * Adding a plugin already present is a no-op. During a step, add and remove
     * are deferred until the step finishes (like bodies), so a plugin removing
     * itself in preSolve cannot skip the next plugin.
     */
    addPlugin<P extends WorldPlugin<T>>(plugin: P): P {
        if (this.#stepping) {
            this.#pendingPluginMutations.push([true, plugin]);
            return plugin;
        }
        if (!this.#plugins.includes(plugin)) this.#plugins.push(plugin);
        return plugin;
    }

    removePlugin(plugin: WorldPlugin<T>) {
        if (this.#stepping) {
            this.#pendingPluginMutations.push([false, plugin]);
            return;
        }
        const index = this.#plugins.indexOf(plugin);
        if (index >= 0) this.#plugins.splice(index, 1);
    }

    /**
     * Adding a body already in the world is a no-op. Called from a callback
     * during {@link step} (e.g. contactbegin), the add is deferred until the
     * step finishes, so it cannot disturb broadphase iteration.
     */
    addBody(body: Body<T>): Body<T> {
        if (this.#stepping) {
            this.#pendingMutations.push([true, body]);
            return body;
        }
        if (this.#bodies.includes(body)) return body;
        this.#bodies.push(body);
        this.#refreshWorldShape(body);
        this.#syncBroadphase(body);
        return body;
    }

    /**
     * Put the body in the broadphase matching its current type, moving it if
     * the type changed since last step. Bodies are monitored this way so user
     * code can switch static/kinematic/dynamic between steps at will.
     */
    #syncBroadphase(body: Body<T>) {
        const kind = body.isStatic ? "static" : "dynamic";
        if (body.broadphaseKind === kind) return;
        if (body.broadphaseKind === "dynamic") {
            this.dynamicBroadphase.remove(body);
        } else if (body.broadphaseKind === "static") {
            this.staticBroadphase.remove(body);
        }
        body.broadphaseKind = kind;
        if (kind === "dynamic") this.dynamicBroadphase.add(body);
        else this.staticBroadphase.add(body);
        body.bumpVersion();
    }

    /**
     * Removing a body that is not in the world is a no-op. Called from a
     * callback during {@link step} (e.g. contactbegin), the removal is deferred
     * until the step finishes: the body still solves for the rest of that step,
     * and broadphase iteration is not disturbed.
     */
    removeBody(body: Body<T>) {
        if (this.#stepping) {
            this.#pendingMutations.push([false, body]);
            return;
        }
        const index = this.#bodies.indexOf(body);
        if (index < 0) return;
        this.#bodies[index] = this.#bodies[this.#bodies.length - 1]!;
        this.#bodies.length--;
        if (body.broadphaseKind === "dynamic") {
            this.dynamicBroadphase.remove(body);
        } else if (body.broadphaseKind === "static") {
            this.staticBroadphase.remove(body);
        }
        body.broadphaseKind = undefined;
        // Collect first: removeJoint swap-removes and cascades to joints
        // referencing a removed joint, so removing in place while iterating
        // would skip (or run past) entries.
        const doomed: Joint<T>[] = [];
        for (let i = 0; i < this.#joints.length; i++) {
            const joint = this.#joints[i]!;
            if (joint.referencesBody(body)) doomed.push(joint);
        }
        for (let i = 0; i < doomed.length; i++) {
            this.removeJoint(doomed[i]!);
        }
        // End any contacts the body was in, so contactbegin/contactend stay
        // paired even when a body is removed mid-contact (the sensor-pickup
        // pattern removes it from inside contactbegin; the queued removal
        // lands here when the step finishes). Collect first: a handler may
        // remove other bodies.
        const ended: Contact<T>[] = [];
        this.#touchingPairs.forEach((contact, key) => {
            if (contact.a === body || contact.b === body) {
                ended.push(contact);
                this.#touchingPairs.delete(key);
            }
        });
        for (let i = 0; i < ended.length; i++) {
            const contact = ended[i]!;
            contact.a.wake();
            contact.b.wake();
            this.emit("contactend", [contact.a, contact.b]);
        }
    }

    #flushPendingMutations() {
        for (let i = 0; i < this.#pendingPluginMutations.length; i++) {
            const { 0: isAdd, 1: plugin } = this.#pendingPluginMutations[i]!;
            if (isAdd) this.addPlugin(plugin);
            else this.removePlugin(plugin);
        }
        this.#pendingPluginMutations.length = 0;
        for (let i = 0; i < this.#pendingMutations.length; i++) {
            const { 0: isAdd, 1: body } = this.#pendingMutations[i]!;
            if (isAdd) this.addBody(body);
            else this.removeBody(body);
        }
        this.#pendingMutations.length = 0;
    }

    get bodies(): readonly Body<T>[] {
        return this.#bodies;
    }

    /**
     * Bodies whose bbox may overlap `rect`, from both broadphases (dynamic and
     * static), appended into `out` (cleared first) and returned. Candidates
     * only: bboxes may not actually overlap. Broadphases are refreshed before
     * preSolve, so queries from plugins see current positions.
     */
    queryBodies(rect: Rect, out: Body<T>[]): Body<T>[] {
        out.length = 0;
        this.#queryOut = out;
        this.dynamicBroadphase.retrieve(rect, this.#queryCb);
        this.staticBroadphase.retrieve(rect, this.#queryCb);
        this.#queryOut = undefined;
        return out;
    }

    get joints(): readonly Joint<T>[] {
        return this.#joints;
    }

    addJoint<J extends Joint<T>>(joint: J): J {
        if (this.#joints.indexOf(joint) >= 0) return joint;
        joint.bodyA.wake();
        joint.bodyB.wake();
        this.#joints.push(joint);
        if (!joint.collideConnected) {
            const key = pairKey(joint.bodyA, joint.bodyB);
            this.#nonCollidingPairs.set(
                key,
                (this.#nonCollidingPairs.get(key) ?? 0) + 1,
            );
        }
        return joint;
    }

    removeJoint(joint: Joint<T>) {
        const index = this.#joints.indexOf(joint);
        if (index < 0) return;
        joint.bodyA.wake();
        joint.bodyB.wake();
        this.#joints[index] = this.#joints[this.#joints.length - 1]!;
        this.#joints.length--;
        if (!joint.collideConnected) {
            const key = pairKey(joint.bodyA, joint.bodyB);
            const count = (this.#nonCollidingPairs.get(key) ?? 1) - 1;
            if (count <= 0) this.#nonCollidingPairs.delete(key);
            else this.#nonCollidingPairs.set(key, count);
        }
        // Joints built on this one (a CoupledJoint over it) go with it;
        // left behind, they would keep constraining through a joint that
        // is no longer in the world.
        const dependents: Joint<T>[] = [];
        for (let i = 0; i < this.#joints.length; i++) {
            const other = this.#joints[i]!;
            if (other.referencesJoint(joint)) dependents.push(other);
        }
        for (let i = 0; i < dependents.length; i++) {
            this.removeJoint(dependents[i]!);
        }
    }

    #refreshWorldShape(body: Body<T>) {
        const cos_ = cos(body.theta);
        const sin_ = sin(body.theta);
        const t = this.#scratchTransform;
        t.a = cos_;
        t.b = sin_;
        t.c = -sin_;
        t.d = cos_;
        t.e = body.pos.x;
        t.f = body.pos.y;
        body.worldShape = Shape_transform(body.shape, t, body.worldShape);
        Shape_bbox(body.worldShape, body.bbox);
    }

    step(dt: number) {
        if (dt <= 0) return;
        if (this.#stepping) {
            throw new Error("World.step() called recursively?!");
        }
        this.#stepping = true;
        try {
            this.#stepInner(dt);
        } finally {
            this.#stepping = false;
            this.#flushPendingMutations();
        }
    }

    #stepInner(dt: number) {
        const bodies = this.#bodies;

        for (let i = 0; i < bodies.length; i++) {
            const body = bodies[i]!;
            // User code may have set velocity/force directly, or switched
            // isStatic, since last step.
            if (
                body.isSleeping &&
                (body.isMoving() ||
                    body.force.x !== 0 ||
                    body.force.y !== 0 ||
                    body.torque !== 0 ||
                    body.isStatic)
            ) {
                body.wake();
            }
            if (!this.allowSleep && body.isSleeping) body.wake();
            if (!body.isSleeping) this.#refreshWorldShape(body);
        }

        // Sync broadphase membership (user code may have switched isStatic
        // between steps) and refresh bboxes before plugins run, so plugin
        // queries (effectors, fluid) see current positions instead of last
        // step's. Plugins apply impulses, not position changes, so contacts
        // built afterwards still match.
        for (let i = 0; i < bodies.length; i++) {
            this.#syncBroadphase(bodies[i]!);
        }
        this.dynamicBroadphase.update(Body_getBbox, Body_getVersion);
        this.staticBroadphase.update(Body_getBbox, Body_getVersion);

        for (let i = 0; i < this.#plugins.length; i++) {
            this.#plugins[i]!.preSolve?.(this, dt);
        }

        this.#buildContacts(dt);
        this.#updateIslands(dt);

        // Contact soft coefficients for this substep length (see
        // ConstraintRow for the derivation).
        const substeps = max(1, this.substeps);
        const h = dt / substeps;
        const omega = 2 * Math.PI * this.contactHertz;
        const a1 = 2 * this.contactDampingRatio + h * omega;
        const a2 = h * omega * a1;
        const a3 = 1 / (1 + a2);
        this.#kContactBias = omega / a1;
        this.#kContactMass = a2 * a3;
        this.#kContactImpulse = a3;

        for (let i = 0; i < this.#contacts.length; i++) {
            const contact = this.#contacts[i]!;
            if (!this.#contactAsleep(contact)) this.#prepareContact(contact);
        }
        for (let sub = 0; sub < substeps; sub++) {
            // Integrate forces per substep (Box2D v3): gravity arriving in
            // h-sized pieces is what lets the soft bias hold resting
            // penetration to ~slop instead of a full step's worth.
            for (let i = 0; i < bodies.length; i++) {
                const body = bodies[i]!;
                if (body.isStatic || body.isSleeping) continue;
                Vec2_addScaled_m(
                    body.vel,
                    this.gravity,
                    body.gravityScale * h,
                    body.vel,
                );
                Vec2_addScaled_m(
                    body.vel,
                    body.force,
                    body.invMass * h,
                    body.vel,
                );
                body.omega += h * body.torque * body.invInertia;
                const linearDamp = 1 / (1 + h * body.linearDamping);
                Vec2_scaleC_m(body.vel, linearDamp, linearDamp, body.vel);
                body.omega *= 1 / (1 + h * body.angularDamping);
            }
            for (let i = 0; i < this.#joints.length; i++) {
                const joint = this.#joints[i]!;
                if (this.#jointAsleep(joint)) continue;
                joint.prepare(h, 1 / substeps);
            }
            for (let i = 0; i < this.#contacts.length; i++) {
                const contact = this.#contacts[i]!;
                if (!contact.sensor && !this.#contactAsleep(contact)) {
                    this.#warmStartContact(contact);
                }
            }
            if (sub > 0) {
                for (let i = 0; i < this.#contacts.length; i++) {
                    const contact = this.#contacts[i]!;
                    if (!this.#contactAsleep(contact)) {
                        this.#updateContact(contact);
                    }
                }
            }
            for (let i = 0; i < this.#joints.length; i++) {
                const joint = this.#joints[i]!;
                if (this.#jointAsleep(joint)) continue;
                joint.solve();
            }
            for (let i = 0; i < this.#contacts.length; i++) {
                const contact = this.#contacts[i]!;
                if (!contact.sensor && !this.#contactAsleep(contact)) {
                    this.#solveVelocity(contact);
                }
            }
            // Integrate positions per substep.
            for (let i = 0; i < bodies.length; i++) {
                const body = bodies[i]!;
                if (body.isSleeping || !body.isMoving()) continue;
                Vec2_addScaled_m(body.pos, body.vel, h, body.pos);
                body.theta += h * body.omega;
            }
            // Relax: re-solve without bias, removing the bias velocity so
            // resting bodies actually come to rest (Box2D v3).
            for (let i = 0; i < this.#contacts.length; i++) {
                const contact = this.#contacts[i]!;
                if (!contact.sensor && !this.#contactAsleep(contact)) {
                    this.#solveVelocity(contact, true);
                }
            }
            for (let i = 0; i < this.#contacts.length; i++) {
                const points = this.#contacts[i]!.points;
                for (let j = 0; j < points.length; j++) {
                    points[j]!.warmNormal = points[j]!.normalImpulse;
                    points[j]!.warmTangent = points[j]!.tangentImpulse;
                }
            }
        }
        this.#storeImpulses();
        for (let n = 0; n < bodies.length; n++) {
            bodies[n]!.force.x = 0;
            bodies[n]!.force.y = 0;
            bodies[n]!.torque = 0;
            const body = bodies[n]!;
            if (body.isSleeping) continue;
            body.bumpVersion();
            this.#refreshWorldShape(body);
        }
        for (let i = 0; i < this.#plugins.length; i++) {
            this.#plugins[i]!.postStep?.(this, dt);
        }
    }

    #contactAsleep(contact: Contact<T>): boolean {
        const { a, b } = contact;
        return (
            (a.isSleeping || a.isStatic) &&
            (b.isSleeping || b.isStatic) &&
            (a.isSleeping || b.isSleeping)
        );
    }

    #jointAsleep(joint: Joint<T>): boolean {
        const { bodyA: a, bodyB: b } = joint;
        return (
            (a.isSleeping || a.isStatic) &&
            (b.isSleeping || b.isStatic) &&
            (a.isSleeping || b.isSleeping)
        );
    }

    /**
     * Islands: union-find over dynamic non-sensor bodies, connected by
     * non-sensor contacts and joints (static bodies are boundaries). An island
     * with any body moving above the thresholds wakes whole (a dropped box
     * wakes the stack it lands on, speculative contacts included); an island
     * entirely below thresholds accumulates sleep time and sleeps whole.
     * Rebuilt each step from current contacts.
     */
    #islandParent = new Int32Array(0);
    #islandMoving = new Uint8Array(0);
    #islandSlow = new Uint8Array(0);
    // Pooled member lists per island root, for body.wake() waking the group.
    #islandMemberPool: Body<T>[][] = [];
    #islandRoots = new Int32Array(0);
    #keepAwakeBodies: Body<T>[] = [];

    #updateIslands(dt: number) {
        const bodies = this.#bodies;
        if (this.#islandParent.length < bodies.length) {
            this.#islandParent = new Int32Array(bodies.length * 2);
            this.#islandMoving = new Uint8Array(bodies.length * 2);
            this.#islandSlow = new Uint8Array(bodies.length * 2);
            this.#islandRoots = new Int32Array(bodies.length * 2);
        }
        const parent = this.#islandParent;
        const find = (i: number): number => {
            let root = i;
            while (parent[root] !== root) root = parent[root]!;
            while (parent[i] !== root) {
                const next = parent[i]!;
                parent[i] = root;
                i = next;
            }
            return root;
        };
        for (let i = 0; i < bodies.length; i++) {
            const body = bodies[i]!;
            body.islandIndex = !body.isStatic && !body.sensor ? i : -1;
            parent[i] = i;
            this.#islandMoving[i] = 0;
            this.#islandSlow[i] = 1;
        }
        const union = (a: Body<T>, b: Body<T>) => {
            if (a.islandIndex < 0 || b.islandIndex < 0) return;
            const ra = find(a.islandIndex);
            const rb = find(b.islandIndex);
            if (ra !== rb) parent[ra] = rb;
        };
        for (let i = 0; i < this.#contacts.length; i++) {
            const contact = this.#contacts[i]!;
            if (!contact.sensor) union(contact.a, contact.b);
        }
        // Sleeping pairs skip narrowphase, so they are absent from
        // #contacts; their touching pairs persist and still link islands
        // (otherwise a sleeping stack would split into singletons and
        // body.wake() could not wake the group).
        this.#touchingPairs.forEach((contact) => {
            if (!contact.sensor) union(contact.a, contact.b);
        });
        for (let i = 0; i < this.#joints.length; i++) {
            union(this.#joints[i]!.bodyA, this.#joints[i]!.bodyB);
        }
        this.#keepAwakeBodies.length = 0;
        for (let i = 0; i < this.#plugins.length; i++) {
            this.#plugins[i]!.islandLinks?.(this, union, (body) => {
                this.#keepAwakeBodies.push(body);
            });
        }
        // Store member lists so body.wake() can wake the whole island
        // between steps. Pooled arrays, reused across rebuilds.
        let rootCount = 0;
        for (let i = 0; i < bodies.length; i++) {
            const body = bodies[i]!;
            if (body.islandIndex < 0) {
                body.islandMembers = undefined;
                continue;
            }
            const root = find(i);
            let slot = -1;
            for (let j = 0; j < rootCount; j++) {
                if (this.#islandRoots[j] === root) {
                    slot = j;
                    break;
                }
            }
            if (slot < 0) {
                slot = rootCount++;
                this.#islandRoots[slot] = root;
                if (!this.#islandMemberPool[slot])
                    this.#islandMemberPool[slot] = [];
                this.#islandMemberPool[slot]!.length = 0;
            }
            const members = this.#islandMemberPool[slot]!;
            members.push(body);
            body.islandMembers = members;
        }
        const linSq = this.sleepLinearThreshold * this.sleepLinearThreshold;
        for (let i = 0; i < bodies.length; i++) {
            const body = bodies[i]!;
            if (body.islandIndex < 0) continue;
            const root = find(i);
            const speedSq = body.vel.x * body.vel.x + body.vel.y * body.vel.y;
            const isSlow =
                speedSq < linSq &&
                body.omega < this.sleepAngularThreshold &&
                body.omega > -this.sleepAngularThreshold;
            if (!isSlow) this.#islandSlow[root] = 0;
            if (!body.isSleeping && !isSlow) this.#islandMoving[root] = 1;
        }
        for (let i = 0; i < this.#keepAwakeBodies.length; i++) {
            const body = this.#keepAwakeBodies[i]!;
            if (body.islandIndex < 0) continue;
            const root = find(body.islandIndex);
            this.#islandMoving[root] = 1;
            this.#islandSlow[root] = 0;
        }
        for (let i = 0; i < bodies.length; i++) {
            const body = bodies[i]!;
            if (body.islandIndex < 0) continue;
            const root = find(i);
            if (this.#islandMoving[root]) {
                body.wakeSelf();
            } else if (this.allowSleep && this.#islandSlow[root]) {
                body.sleepTimer += dt;
                if (body.sleepTimer >= this.sleepTime && !body.isSleeping) {
                    body.isSleeping = true;
                    body.vel.x = 0;
                    body.vel.y = 0;
                    body.omega = 0;
                }
            } else {
                body.sleepTimer = 0;
            }
        }
    }

    #buildContacts(dt: number) {
        this.#stepDt = dt;
        this.#contacts.length = 0;
        const touchingNow = new Map<number, Contact<T>>();
        const contactKeys = new Set<number>();
        const seenPairs = new Set<number>();
        const considerPair = (a: Body<T>, b: Body<T>) => {
            const key = pairKey(a, b);
            if (seenPairs.has(key)) return;
            seenPairs.add(key);
            // Both sides asleep/static: nothing can change. Carry the
            // touching pair over so no contactend fires, and skip
            // narrowphase entirely -- this is where sleeping pays.
            const aAsleep = a.isSleeping || a.isStatic;
            const bAsleep = b.isSleeping || b.isStatic;
            if (aAsleep && bAsleep && (a.isSleeping || b.isSleeping)) {
                const prev = this.#touchingPairs.get(key);
                if (prev) touchingNow.set(key, prev);
                contactKeys.add(key);
                return;
            }
            noCollide: do {
                if (this.shouldCollide && !this.shouldCollide(a, b)) {
                    break;
                }
                if (this.#nonCollidingPairs.has(key)) break;
                // Speculative margin from closing speed along the
                // center-to-center direction (approximate normal; the
                // narrowphase gives the real one). Static bodies have
                // vel set too (kinematic-style), so include both.
                let margin = 0;
                if (this.speculativeMargin > 0) {
                    const dx = b.pos.x - a.pos.x;
                    const dy = b.pos.y - a.pos.y;
                    const dist = sqrt(dx * dx + dy * dy);
                    const rvx = b.vel.x - a.vel.x;
                    const rvy = b.vel.y - a.vel.y;
                    const closing =
                        dist > 1e-9
                            ? -(rvx * dx + rvy * dy) / dist
                            : sqrt(rvx * rvx + rvy * rvy);
                    // Only fast pairs: slow approaches are handled by
                    // ordinary contacts, and speculative corner normals
                    // are diagonal, which pumps lateral velocity into
                    // resting stacks if engaged at low speed.
                    if (closing * dt > 16 * this.slop) {
                        margin =
                            min(closing * dt + this.slop, 256) *
                            this.speculativeMargin;
                    }
                }
                const manifold = cached_collideToManifold(
                    this.#manifoldCache,
                    a.id,
                    a.worldShape,
                    b.id,
                    b.worldShape,
                    margin,
                );
                if (!manifold || manifold.points.length === 0) return;
                for (let i = 0; i < this.#plugins.length; i++) {
                    const filter = this.#plugins[i]!.filterContact;
                    if (
                        filter &&
                        !filter.call(this.#plugins[i], this, a, b, manifold)
                    ) {
                        break noCollide;
                    }
                }
                const points: ContactPoint[] = [];
                for (let i = 0; i < manifold.points.length; i++) {
                    const p = manifold.points[i]!;
                    points.push({
                        point: p.point,
                        normal: p.normal,
                        separation: p.separation,
                        id: p.id,
                        normalImpulse: p.impulse ?? 0,
                        tangentImpulse: p.tangentImpulse ?? 0,
                        warmNormal: p.impulse ?? 0,
                        warmTangent: p.tangentImpulse ?? 0,
                        normalMass: 0,
                        tangentMass: 0,
                        velocityBias: 0,
                        rax: 0,
                        ray: 0,
                        rbx: 0,
                        rby: 0,
                    });
                }
                const contact: Contact<T> = {
                    a,
                    b,
                    friction: sqrt(a.friction * b.friction),
                    restitution: max(a.restitution, b.restitution),
                    sensor: a.sensor || b.sensor,
                    points,
                    key,
                    manifold,
                    prevAx: a.pos.x,
                    prevAy: a.pos.y,
                    prevBx: b.pos.x,
                    prevBy: b.pos.y,
                };
                this.#contacts.push(contact);
                contactKeys.add(key);
                // Events fire on touch (separation <= slop), not on
                // speculative approach -- Box2D semantics. Sensors too:
                // a sensor reports overlap, not near-miss.
                // Hysteresis: once touching, stay touching until the
                // gap clearly opens, else resting separation jitter
                // around slop spams begin/end pairs.
                const touchDist = this.#touchingPairs.has(key)
                    ? 4 * this.slop
                    : this.slop;
                let touching = false;
                for (let i = 0; i < points.length; i++) {
                    if (points[i]!.separation <= touchDist) touching = true;
                }
                if (touching) {
                    touchingNow.set(key, contact);
                    if (!this.#touchingPairs.has(key)) {
                        this.emit("contactbegin", [a, b, manifold]);
                    }
                }
                return;
            } while (false);
            // Vetoed (e.g. one-way platform turned non-solid): a sleeping
            // body that was resting on it must wake and fall. Only if the
            // pair was actually touching -- a merely-nearby pair with no
            // manifold reaches here too, and waking for that would reset
            // the whole island's sleep timer every step.
            if (this.#touchingPairs.has(key)) {
                a.wake();
                b.wake();
            }
            // Delete warm-start stuff since there was no collision.
            this.#manifoldCache.delete(key);
        };
        // Dynamic-dynamic pairs from the dynamic broadphase, and
        // dynamic-vs-static by querying the static broadphase
        // with each dynamic body. Static/static pairs never generate, by
        // construction.
        // Ordinary pairs first (unchanged order), then expanded queries
        // for fast dynamic bodies so speculative pairs are candidates
        // before they overlap. considerPair dedupes.
        this.dynamicBroadphase.iterPairs(() => true, considerPair);
        for (let i = 0; i < this.#bodies.length; i++) {
            const body = this.#bodies[i]!;
            if (body.isStatic) continue;
            this.staticBroadphase.retrieve(body.bbox, (other) => {
                considerPair(body, other);
                return false;
            });
            if (this.speculativeMargin <= 0) continue;
            const speed = Vec2_length(body.vel);
            if (speed * dt <= 16 * this.slop) continue;
            const expand =
                min(speed * dt + this.slop, 256) * this.speculativeMargin;
            const rect = this.#scratchRect;
            rect.pos.x = body.bbox.pos.x - expand;
            rect.pos.y = body.bbox.pos.y - expand;
            rect.size.x = body.bbox.size.x + expand * 2;
            rect.size.y = body.bbox.size.y + expand * 2;
            this.dynamicBroadphase.retrieve(rect, (other) => {
                if (other !== body) considerPair(body, other);
                return false;
            });
            this.staticBroadphase.retrieve(rect, (other) => {
                considerPair(body, other);
                return false;
            });
        }
        if (this.numListeners("contactend") > 0) {
            this.#touchingPairs.forEach((contact, key) => {
                if (!touchingNow.has(key)) {
                    this.emit("contactend", [contact.a, contact.b]);
                }
            });
        }
        this.#touchingPairs = touchingNow;
        // Prune warm-start entries for pairs no longer in contact at all
        // (speculative contacts keep theirs, but see prepare: separated
        // points never warm-start).
        this.#manifoldCache.forEach((_, key) => {
            if (!contactKeys.has(key)) this.#manifoldCache.delete(key);
        });
    }

    /**
     * Between substeps, advance contact points by body displacement: separation
     * changes by relative displacement along the normal, the point rides the
     * average displacement, lever arms/masses refresh. (Box2D v3 similarly
     * reuses the manifold across substeps.)
     */
    #updateContact(contact: Contact<T>) {
        const { a, b } = contact;
        const dax = a.pos.x - contact.prevAx;
        const day = a.pos.y - contact.prevAy;
        const dbx = b.pos.x - contact.prevBx;
        const dby = b.pos.y - contact.prevBy;
        contact.prevAx = a.pos.x;
        contact.prevAy = a.pos.y;
        contact.prevBx = b.pos.x;
        contact.prevBy = b.pos.y;
        for (let i = 0; i < contact.points.length; i++) {
            const p = contact.points[i]!;
            p.separation += (dbx - dax) * p.normal.x + (dby - day) * p.normal.y;
            p.point.x += (dax + dbx) * 0.5;
            p.point.y += (day + dby) * 0.5;
            if (p.separation > this.slop) continue; // speculative: center-applied
            p.rax = p.point.x - a.pos.x;
            p.ray = p.point.y - a.pos.y;
            p.rbx = p.point.x - b.pos.x;
            p.rby = p.point.y - b.pos.y;
            const nx = p.normal.x;
            const ny = p.normal.y;
            const rnA = p.rax * ny - p.ray * nx;
            const rnB = p.rbx * ny - p.rby * nx;
            const rtA = p.rax * nx + p.ray * ny;
            const rtB = p.rbx * nx + p.rby * ny;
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
        }
    }

    /**
     * Per-substep warm start: reapply last substep's impulse (cancels this
     * substep's gravity for resting contacts) and reset accumulated to it.
     * Impulses are per-substep magnitudes, as in Box2D v3.
     */
    #warmStartContact(contact: Contact<T>) {
        const { a, b } = contact;
        for (let i = 0; i < contact.points.length; i++) {
            const p = contact.points[i]!;
            p.normalImpulse = p.warmNormal;
            p.tangentImpulse = p.warmTangent;
            if (p.warmNormal === 0 && p.warmTangent === 0) continue;
            const nx = p.normal.x;
            const ny = p.normal.y;
            const ix = nx * p.warmNormal - ny * p.warmTangent;
            const iy = ny * p.warmNormal + nx * p.warmTangent;
            this.#applyImpulse(a, -ix, -iy, p.rax, p.ray);
            this.#applyImpulse(b, ix, iy, p.rbx, p.rby);
        }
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
            if (p.separation > this.slop) {
                // Speculative: inequality constraint. Cap approach at
                // separation / dt (arrive at the surface this step, no
                // earlier); impulse clamp >= 0 means slower approaches
                // are untouched. No restitution before touch, and no
                // warm start -- last step's impulse was for a different
                // gap and would push a merely-near body.
                p.velocityBias = -p.separation / this.#stepDt;
                // Apply at the centers: a speculative manifold often
                // has one corner point, and capping speed through that
                // lever arm mostly spins the body instead of stopping
                // it. Torque arrives with real contact.
                p.rax = 0;
                p.ray = 0;
                p.rbx = 0;
                p.rby = 0;
                p.normalMass =
                    a.invMass + b.invMass > 0 ? 1 / (a.invMass + b.invMass) : 0;
                p.normalImpulse = 0;
                p.tangentImpulse = 0;
                p.warmNormal = 0;
                p.warmTangent = 0;
            } else {
                p.velocityBias = vn < -50 ? -contact.restitution * vn : 0;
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

    #solveVelocity(contact: Contact<T>, relax = false) {
        const { a, b, points, friction } = contact;
        for (let i = 0; i < points.length; i++) {
            const p = points[i]!;
            const nx = p.normal.x;
            const ny = p.normal.y;
            const tx = -ny;
            const ty = nx;

            // Friction first (Box2D order), clamped by normal impulse.
            // Speculative points get no friction: not touching yet, and
            // their corner normals are diagonal, so friction there
            // pumps lateral velocity into resting stacks.
            let rvx = b.vel.x - b.omega * p.rby - (a.vel.x - a.omega * p.ray);
            let rvy = b.vel.y + b.omega * p.rbx - (a.vel.y + a.omega * p.rax);
            const vt = rvx * tx + rvy * ty;
            let lambda = -vt * p.tangentMass;
            const maxFriction =
                p.separation > this.slop ? 0 : friction * p.normalImpulse;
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
            if (p.separation > this.slop) {
                // Speculative: plain speed cap, no soft bias.
                lambda = (p.velocityBias - vn) * p.normalMass;
            } else {
                const bias = relax
                    ? 0
                    : min(
                          max(this.#kContactBias * p.separation, -300),
                          -p.velocityBias,
                      );
                lambda =
                    -p.normalMass * this.#kContactMass * (vn + bias) -
                    this.#kContactImpulse * p.normalImpulse;
            }
            const newNormal = max(p.normalImpulse + lambda, 0);
            lambda = newNormal - p.normalImpulse;
            p.normalImpulse = newNormal;
            this.#applyImpulse(a, -nx * lambda, -ny * lambda, p.rax, p.ray);
            this.#applyImpulse(b, nx * lambda, ny * lambda, p.rbx, p.rby);
        }
    }

    #storeImpulses() {
        // Write solved impulses back onto the cached manifold points;
        // cached_collideToManifold carries them to next step's points.
        for (let i = 0; i < this.#contacts.length; i++) {
            const contact = this.#contacts[i]!;
            const manifoldPoints = contact.manifold.points;
            for (let j = 0; j < contact.points.length; j++) {
                const p = contact.points[j]!;
                for (let k = 0; k < manifoldPoints.length; k++) {
                    if (manifoldPoints[k]!.id === p.id) {
                        // Separated points store 0: their impulse was a
                        // one-step speed cap, not a resting force.
                        const sep = p.separation > this.slop;
                        manifoldPoints[k]!.impulse = sep ? 0 : p.warmNormal;
                        manifoldPoints[k]!.tangentImpulse = sep
                            ? 0
                            : p.warmTangent;
                        break;
                    }
                }
            }
        }
    }
}
