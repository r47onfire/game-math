import { abs, floor, max, min, sign, sqrt } from "lib0/math";
import { Radians } from "../../angle";
import { cos, sin } from "../../common";
import { collideToManifold } from "../../geometry/narrowphase";
import { Circle, Rect } from "../../geometry/shape";
import { szudzikPairSigned } from "../../hash";
import { Mat2, Vec2, Vec2_set } from "../../linearAlgebra";
import { clamp } from "../../misc";
import { Body } from "../Body";
import { World, WorldPlugin } from "../World";

// Wetting lives on Body only when the fluid plugin is part of the program
declare module "../Body" {
    interface Body<T> {
        /**
         * Per-fluid-type wetting factor, keyed by the type id
         * Fluid.registerType returned: 1 (default for absent types) wets
         * normally, 0 ignores adhesion, negative repels (mercury on glass:
         * downward meniscus). Absent until set.
         */
        wetting?: Record<number, number>;
    }
}

declare module "../World" {
    interface WorldEvents<T> {
        /**
         * Body started/stopped touching fluid particles; fluid is the Fluid
         * plugin.
         */
        fluidenter: [body: Body<T>, fluid: Fluid<T>];
        /** Body stopped touching fluid particles; fluid is the Fluid plugin. */
        fluidexit: [body: Body<T>, fluid: Fluid<T>];
    }
}

/**
 * Per-type fluid parameters for Fluid.registerType; unset fields take the
 * documented defaults.
 */
export interface FluidType {
    /** Rest density rho0 in Clavet units. @default 0.7 */
    restDensity?: number;
    /** Pressure stiffness k (pixel units). @default 5000 */
    stiffness?: number;
    /** Near-pressure stiffness kNear. @default 12500 */
    nearStiffness?: number;
    /** Viscosity sigma (linear). @default 0.05 */
    viscosity?: number;
    /** Quadratic viscosity beta. @default 0.1 */
    viscosityQuadratic?: number;
    /** Mass per particle for body coupling impulses. @default 1 */
    particleMass?: number;
    /**
     * Spring stiffness 0..1 for jelly/dough: fraction of spring length error
     * corrected per step (position-based, so 1 -- or Infinity -- is a rigid
     * distance constraint and stays stable, unlike a force spring). Springs
     * form between same-type neighbors at spawn. @default 0
     */
    springStiffness?: number;
    /** How quickly springs accept stretch (dough). 0 = jelly. @default 0 */
    plasticity?: number;
    /** Stretch ratio beyond which plasticity/breaking engages. @default 0.1 */
    yieldRatio?: number;
    /**
     * Stretch ratio at which springs snap (splintering/crumbling). @default
     * Infinity
     */
    breakStretch?: number;
    /**
     * Grain direction (radians) for anisotropic breaking: springs aligned with
     * the grain use breakStretch, springs across it use breakStretchAcross,
     * interpolated by cos^2 of the angle between the spring (at formation) and
     * the grain. Wood: strong along, weak across.
     */
    grainAngle?: Radians;
    /** Break stretch across the grain. @default breakStretch */
    breakStretchAcross?: number;
    /**
     * Per-attribute-channel mixing rates. Pair rate is the min of the two
     * types, so one immiscible side (oil) blocks mixing with everything.
     *
     * @default 0 for all
     */
    mixing?: number[];
    /**
     * Surface tension (cohesion): attractive displacement stiffness between
     * same-type-ish neighbors, in the same units as stiffness. Pair value is
     * the geometric mean, so a zero-cohesion type does not stick to others.
     *
     * @default 0 (opt-in)
     */
    cohesion?: number;
    /**
     * Adhesion: attraction of particles to nearby body surfaces (wetting /
     * climbing), as an acceleration toward the surface. @default 0
     */
    adhesion?: number;
    /**
     * Wet friction 0..1: fraction of tangential particle-vs-surface relative
     * velocity removed per step while in contact. @default 0
     */
    wetFriction?: number;
    /**
     * Default particle lifetime in seconds for particles spawned as this type:
     * each particle's ttl counts down by dt per step and the particle despawns
     * when it reaches 0. A spawn call (addParticle/fillRect) can override it
     * per particle. Changing it affects later spawns only.
     *
     * @default Infinity (particles live until removed)
     */
    ttl?: number;
    /**
     * Metaball (surface) radius in pixels for FluidSurface, separate from the
     * collision/separation radius Fluid.radius: a larger value draws fatter
     * blobs (steam/smoke) without changing how particles push each other or
     * couple to bodies, a smaller one draws tighter droplets. Unset (or set
     * back to undefined) means Fluid.radius, following it if that changes. Must
     * be positive or the metaball math will break.
     */
    metaballRadius?: number;
    /**
     * How world gravity applies to this type: a number scales it (steam: -0.5
     * rises at half gravity, 0 floats), a Vec2 scales it componentwise (new
     * Vec2(0, -1) rises with no sideways pull), a Mat2 transforms the gravity
     * vector (rotation/shear, e.g. sideways-flowing magic smoke). Read fresh
     * each step, so live mutation takes effect next step.
     *
     * @default 1
     */
    gravityScale?: number | Vec2 | Mat2;
}

/** Last step's fluid interaction state for one body (see Fluid.bodyState). */
export interface FluidBodyState {
    /** True while the body is touching fluid particles. */
    inLiquid: boolean;
    /** Estimate 0..1: contacting particle area over body area. */
    submerged: number;
    /** Impulse the fluid applied to the body last step. */
    impulseX: number;
    /** Y component of the impulse the fluid applied to the body last step. */
    impulseY: number;
    /** Particles that contacted the body last step. */
    particleCount: number;
}

interface ResolvedFluidType {
    restDensity: number;
    stiffness: number;
    nearStiffness: number;
    viscosity: number;
    viscosityQuadratic: number;
    particleMass: number;
    springStiffness: number;
    plasticity: number;
    yieldRatio: number;
    breakStretch: number;
    grainAngle: Radians;
    breakStretchAcross: number;
    mixing: number[];
    cohesion: number;
    adhesion: number;
    wetFriction: number;
    ttl: number;
    metaballRadius: number | undefined;
    gravityScale: number | Vec2 | Mat2;
}

/** Options for Fluid: interaction radius and attribute channel count. */
export interface FluidOptions {
    /** Interaction radius h, pixels. @default 20 */
    radius?: number;
    /** Attribute channels per particle (e.g. 2 dyes). @default 1 */
    attributeCount?: number;
}

/**
 * Particle fluid via double-density relaxation (Clavet, Beaudoin & Poulin,
 * "Particle-based Viscoelastic Fluid Simulation", SCA 2005,
 * https://doi.org/10.1145/1073368.1073400): bidirectional body coupling falls
 * out of particle/body penetration resolution exchanging impulses, so buoyancy
 * and drag emerge rather than being modeled.
 *
 * Multiple fluid types in one particle system: per-particle type id into a type
 * table, pair interactions read precomputed type-pair combinations (average
 * stiffness, min mixing), so the neighbor pass costs the same regardless of
 * type count. Attribute is a separate per-particle channel for dye-style mixing
 * within a type. All headless; rendering reads the arrays.
 */
export class Fluid<T> implements WorldPlugin<T> {
    /** Particle interaction radius h, pixels. @default 20 */
    radius: number;
    /**
     * Resolved type table; index is the type id (0 is default water). Add types
     * via registerType so pair combinations rebuild.
     */
    types: ResolvedFluidType[] = [];
    // Precomputed type-pair combinations, flattened [a * typeCount + b].
    #pairStiffness = new Float64Array(0);
    #pairNearStiffness = new Float64Array(0);
    #pairViscosity = new Float64Array(0);
    #pairViscosityQuadratic = new Float64Array(0);
    #pairMixing = new Float64Array(0);
    #pairCohesion = new Float64Array(0);

    /** Live particle count; the SoA arrays are valid below this index. */
    count = 0;
    #capacity = 0;
    /** Particle x positions, pixels (SoA, indexed by particle). */
    posX = new Float64Array(0);
    /** Particle y positions, pixels (SoA, indexed by particle). */
    posY = new Float64Array(0);
    /** Particle x velocities, px/s (SoA, indexed by particle). */
    velX = new Float64Array(0);
    /** Particle y velocities, px/s (SoA, indexed by particle). */
    velY = new Float64Array(0);
    /** Particle type ids into types (SoA, indexed by particle). */
    typeId = new Uint16Array(0);
    /**
     * Seconds each particle has been alive (SoA, indexed by particle): 0 at
     * spawn, += dt per step. For fade/grow curves keyed on particle age.
     */
    age = new Float64Array(0);
    /**
     * Seconds of life remaining (SoA, indexed by particle): set at spawn from
     * the type's ttl or the spawn override, -= dt per step, and the particle
     * despawns in the step it reaches 0 (Infinity never does). Writing 0 (or
     * less) despawns it at the start of the next step, before it can push its
     * neighbors.
     */
    ttl = new Float64Array(0);
    /**
     * Attribute channels (e.g. dye concentrations), one SoA array per channel,
     * mixed between neighbors. `attribute` is channel 0.
     */
    attributes: Float64Array[] = [];
    /** Attribute channel 0 array (see attributes). */
    get attribute() {
        return this.attributes[0]!;
    }
    #prevX = new Float64Array(0);
    #prevY = new Float64Array(0);
    #density = new Float64Array(0);
    #nearDensity = new Float64Array(0);
    #grid = new Map<number, number[]>();
    // Jelly springs: parallel arrays of endpoint indices + rest length.
    #springI: number[] = [];
    #springJ: number[] = [];
    #springRest: number[] = [];
    #springBreakAt: number[] = [];
    #springsFormed = new Uint8Array(0);
    // Neighbor pairs collected during the density pass, reused by the
    // pressure pass so the grid is only walked twice per step, not three times.
    #pairI = new Uint32Array(1024);
    #pairJ = new Uint32Array(1024);
    #pairCount = 0;
    #typeWasSpringy = new Uint8Array(0);
    // Per-type effective gravity for this step, resolved from each type's
    // gravityScale so the particle loop is a plain lookup.
    #gravityX = new Float64Array(0);
    #gravityY = new Float64Array(0);
    /** Bumped whenever particle positions/count change outside a grid build. */
    #version = 0;
    #gridVersion = -1;
    // Particle shape for rigid-body coupling
    #particleShape = new Circle(new Vec2(), 1);
    #queryRect = new Rect(new Vec2(), new Vec2());
    #candidates: Body<T>[] = [];
    #impulse = new Vec2();
    #point = new Vec2();
    #bodyStates = new Map<Body<T>, FluidBodyState>();

    constructor(options: FluidOptions = {}) {
        this.radius = options.radius ?? 20;
        const channels = max(0, options.attributeCount ?? 1);
        for (let c = 0; c < channels; c++) {
            this.attributes.push(new Float64Array(0));
        }
        this.registerType({});
    }

    /** Register a fluid type; returns its id. Type 0 is default water. */
    registerType(type: FluidType): number {
        const resolved: ResolvedFluidType = {
            restDensity: type.restDensity ?? 0.7,
            stiffness: type.stiffness ?? 5000,
            nearStiffness: type.nearStiffness ?? 12500,
            viscosity: type.viscosity ?? 0.05,
            viscosityQuadratic: type.viscosityQuadratic ?? 0.1,
            particleMass: type.particleMass ?? 1,
            springStiffness: type.springStiffness ?? 0,
            plasticity: type.plasticity ?? 0,
            yieldRatio: type.yieldRatio ?? 0.1,
            breakStretch: type.breakStretch ?? Infinity,
            grainAngle: type.grainAngle ?? (0 as Radians),
            breakStretchAcross:
                type.breakStretchAcross ?? type.breakStretch ?? Infinity,
            mixing: type.mixing ?? [],
            cohesion: type.cohesion ?? 0,
            adhesion: type.adhesion ?? 0,
            wetFriction: type.wetFriction ?? 0,
            ttl: type.ttl ?? Infinity,
            metaballRadius: type.metaballRadius,
            gravityScale: type.gravityScale ?? 1,
        };
        const id = this.types.length;
        this.types.push(resolved);
        this.#rebuildPairMatrix();
        return id;
    }

    #rebuildPairMatrix() {
        const n = this.types.length;
        const len = n * n;
        // don't constantly reallocate
        if (this.#pairStiffness.length !== len) {
            this.#pairStiffness = new Float64Array(len);
            this.#pairNearStiffness = new Float64Array(len);
            this.#pairViscosity = new Float64Array(len);
            this.#pairViscosityQuadratic = new Float64Array(len);
            this.#pairMixing = new Float64Array(len * this.attributes.length);
            this.#pairCohesion = new Float64Array(len);
        }
        for (let a = 0; a < n; a++) {
            for (let b = 0; b < n; b++) {
                const ta = this.types[a]!;
                const tb = this.types[b]!;
                const i = a * n + b;
                this.#pairStiffness[i] = (ta.stiffness + tb.stiffness) / 2;
                this.#pairNearStiffness[i] =
                    (ta.nearStiffness + tb.nearStiffness) / 2;
                // Harmonic mean: the thinner fluid dominates shear.
                this.#pairViscosity[i] =
                    ta.viscosity + tb.viscosity > 0
                        ? (2 * ta.viscosity * tb.viscosity) /
                          (ta.viscosity + tb.viscosity)
                        : 0;
                this.#pairViscosityQuadratic[i] =
                    ta.viscosityQuadratic + tb.viscosityQuadratic > 0
                        ? (2 * ta.viscosityQuadratic * tb.viscosityQuadratic) /
                          (ta.viscosityQuadratic + tb.viscosityQuadratic)
                        : 0;
                this.#pairCohesion[i] = sqrt(
                    max(0, ta.cohesion) * max(0, tb.cohesion),
                );
                for (let c = 0; c < this.attributes.length; c++) {
                    this.#pairMixing[i * this.attributes.length + c] = min(
                        ta.mixing[c] ?? 0,
                        tb.mixing[c] ?? 0,
                    );
                }
            }
        }
    }

    /**
     * Add a particle at (x, y) pixels with zero velocity; type is a registered
     * type id and attribute sets channel values. ttl overrides the type's
     * lifetime in seconds for this particle (Infinity lives until removed; 0 or
     * less despawns at the start of the next step). Returns the particle
     * index.
     */
    addParticle(
        x: number,
        y: number,
        type = 0,
        attribute: number | number[] = 0,
        ttl?: number,
    ) {
        if (type < 0 || type >= this.types.length) {
            throw new RangeError(
                `fluid type ${type} not registered (${this.types.length} types)`,
            );
        }
        if (this.count >= this.#capacity) this.#grow();
        const i = this.count++;
        this.posX[i] = x;
        this.posY[i] = y;
        this.velX[i] = 0;
        this.velY[i] = 0;
        this.typeId[i] = type;
        this.age[i] = 0;
        this.ttl[i] = ttl ?? this.types[type]!.ttl;
        this.#springsFormed[i] = 0;
        for (let c = 0; c < this.attributes.length; c++) {
            this.attributes[c]![i] =
                typeof attribute === "number"
                    ? c === 0
                        ? attribute
                        : 0
                    : (attribute[c] ?? 0);
        }
        this.#version++;
        return i;
    }

    /**
     * Remove particle i by swapping the last particle into its slot. Indices
     * are not stable across removal.
     */
    removeParticle(i: number) {
        if (i < 0 || i >= this.count) return;
        const last = --this.count;
        if (i !== last) {
            this.posX[i] = this.posX[last]!;
            this.posY[i] = this.posY[last]!;
            this.velX[i] = this.velX[last]!;
            this.velY[i] = this.velY[last]!;
            this.typeId[i] = this.typeId[last]!;
            this.age[i] = this.age[last]!;
            this.ttl[i] = this.ttl[last]!;
            for (let c = 0; c < this.attributes.length; c++) {
                this.attributes[c]![i] = this.attributes[c]![last]!;
            }
            this.#springsFormed[i] = this.#springsFormed[last]!;
        }
        for (let sIdx = this.#springI.length - 1; sIdx >= 0; sIdx--) {
            if (this.#springI[sIdx] === i || this.#springJ[sIdx] === i) {
                const end = this.#springI.length - 1;
                this.#springI[sIdx] = this.#springI[end]!;
                this.#springJ[sIdx] = this.#springJ[end]!;
                this.#springRest[sIdx] = this.#springRest[end]!;
                this.#springBreakAt[sIdx] = this.#springBreakAt[end]!;
                this.#springI.length = end;
                this.#springJ.length = end;
                this.#springRest.length = end;
                this.#springBreakAt.length = end;
            } else {
                if (this.#springI[sIdx] === last) this.#springI[sIdx] = i;
                if (this.#springJ[sIdx] === last) this.#springJ[sIdx] = i;
            }
        }
        this.#version++;
    }

    /** Number of jelly springs currently holding particles together. */
    get springCount() {
        return this.#springI.length;
    }

    /**
     * Remove all particles at the given indices (e.g. a queryParticles result).
     * Sorts the array in place descending so swap-removal does not invalidate
     * pending indices.
     */
    removeAll(indices: number[]) {
        indices.sort((a, b) => b - a);
        let previous = -1;
        for (let n = 0; n < indices.length; n++) {
            const i = indices[n]!;
            if (i === previous) continue;
            previous = i;
            this.removeParticle(i);
        }
    }

    /** Indices of particles within radius of (x, y), stored in out. */
    queryParticles(
        x: number,
        y: number,
        radius: number,
        out: number[] = [],
    ): number[] {
        this.queryParticlesRect(
            x - radius,
            y - radius,
            radius * 2,
            radius * 2,
            out,
        );
        const radiusSq = radius * radius;
        let kept = 0;
        for (let n = 0; n < out.length; n++) {
            const i = out[n]!;
            const dx = this.posX[i]! - x;
            const dy = this.posY[i]! - y;
            if (dx * dx + dy * dy <= radiusSq) out[kept++] = i;
        }
        out.length = kept;
        return out;
    }

    /**
     * Indices of particles inside the rectangle (x, y, width, height), storedin
     * out (cleared first if given).
     */
    queryParticlesRect(
        x: number,
        y: number,
        width: number,
        height: number,
        out: number[] = [],
    ): number[] {
        out.length = 0;
        if (this.#gridVersion !== this.#version) this.#buildGrid();
        const inv = 1 / this.radius;
        const minCx = floor(x * inv);
        const maxCx = floor((x + width) * inv);
        const minCy = floor(y * inv);
        const maxCy = floor((y + height) * inv);
        for (let gx = minCx; gx <= maxCx; gx++) {
            for (let gy = minCy; gy <= maxCy; gy++) {
                const cell = this.#grid.get(szudzikPairSigned(gx, gy));
                if (!cell) continue;
                for (let n = 0; n < cell.length; n++) {
                    const i = cell[n]!;
                    const px = this.posX[i]!;
                    const py = this.posY[i]!;
                    if (
                        px >= x &&
                        px <= x + width &&
                        py >= y &&
                        py <= y + height
                    ) {
                        out.push(i);
                    }
                }
            }
        }
        return out;
    }

    /**
     * Fill a rectangle with particles on a grid; ttl overrides the type's
     * lifetime for every particle added. Returns count added.
     */
    fillRect(
        x: number,
        y: number,
        width: number,
        height: number,
        spacing: number,
        type = 0,
        attribute: number | number[] = 0,
        ttl?: number,
    ) {
        let added = 0;
        for (let py = y; py < y + height; py += spacing) {
            for (let px = x; px < x + width; px += spacing) {
                this.addParticle(px, py, type, attribute, ttl);
                added++;
            }
        }
        return added;
    }

    #grow() {
        const next = max(1024, this.#capacity * 2);
        const grow = (a: Float64Array) => {
            const b = new Float64Array(next);
            b.set(a);
            return b;
        };
        this.posX = grow(this.posX);
        this.posY = grow(this.posY);
        this.velX = grow(this.velX);
        this.velY = grow(this.velY);
        const typeId = new Uint16Array(next);
        typeId.set(this.typeId);
        this.typeId = typeId;
        this.age = grow(this.age);
        this.ttl = grow(this.ttl);
        for (let c = 0; c < this.attributes.length; c++) {
            this.attributes[c] = grow(this.attributes[c]!);
        }
        const formed = new Uint8Array(next);
        formed.set(this.#springsFormed);
        this.#springsFormed = formed;
        this.#prevX = grow(this.#prevX);
        this.#prevY = grow(this.#prevY);
        this.#density = grow(this.#density);
        this.#nearDensity = grow(this.#nearDensity);
        this.#capacity = next;
    }

    #buildGrid() {
        this.#version &= 0x3fffffff;
        this.#gridVersion = this.#version;
        // Reuse cell arrays across builds: empty them in place instead
        // of clearing the map and reallocating every cell each step.
        for (const cell of this.#grid.values()) cell.length = 0;
        const inv = 1 / this.radius;
        for (let i = 0; i < this.count; i++) {
            const key = szudzikPairSigned(
                floor(this.posX[i]! * inv),
                floor(this.posY[i]! * inv),
            );
            // apparently getOrInsertComputed still allocates memory for a closure that closes over nothing
            let cell = this.#grid.get(key);
            if (!cell) {
                cell = [];
                this.#grid.set(key, cell);
            }
            cell.push(i);
        }
    }

    /** Visit neighbor pairs (i<j) within radius. */
    #forEachPair(
        fn: (
            i: number,
            j: number,
            dx: number,
            dy: number,
            dist: number,
        ) => void,
    ) {
        const h = this.radius;
        const inv = 1 / h;
        for (let i = 0; i < this.count; i++) {
            const cx = floor(this.posX[i]! * inv);
            const cy = floor(this.posY[i]! * inv);
            for (let gx = cx - 1; gx <= cx + 1; gx++) {
                for (let gy = cy - 1; gy <= cy + 1; gy++) {
                    const cell = this.#grid.get(szudzikPairSigned(gx, gy));
                    if (!cell) continue;
                    for (let n = 0; n < cell.length; n++) {
                        const j = cell[n]!;
                        if (j <= i) continue;
                        const dx = this.posX[j]! - this.posX[i]!;
                        const dy = this.posY[j]! - this.posY[i]!;
                        const distSq = dx * dx + dy * dy;
                        if (distSq < h * h) {
                            if (distSq > 1e-12) {
                                fn(i, j, dx, dy, sqrt(distSq));
                            } else {
                                // Coincident: invent a separation
                                // direction so pressure can push apart.
                                fn(i, j, h * 0.4, 0, h * 0.4);
                            }
                        }
                    }
                }
            }
        }
    }

    /** Last step's fluid state for a body (undefined if never in liquid). */
    bodyState(body: Body<T>): FluidBodyState | undefined {
        return this.#bodyStates.get(body);
    }

    /** Y of the highest particle of a type near x, or undefined if none. */
    surfaceHeightAt(x: number, type = 0): number | undefined {
        let best: number | undefined;
        for (let i = 0; i < this.count; i++) {
            if (this.typeId[i] !== type) continue;
            const dx = this.posX[i]! - x;
            if (dx * dx > this.radius * this.radius) continue;
            if (best === undefined || this.posY[i]! < best) {
                best = this.posY[i]!;
            }
        }
        return best;
    }

    /** Particle count (optionally one type) inside a rectangle. */
    amountInBox(
        x: number,
        y: number,
        width: number,
        height: number,
        type = -1,
    ): number {
        let n = 0;
        for (let i = 0; i < this.count; i++) {
            if (type >= 0 && this.typeId[i] !== type) continue;
            const px = this.posX[i]!;
            const py = this.posY[i]!;
            if (px >= x && px <= x + width && py >= y && py <= y + height) n++;
        }
        return n;
    }

    /** Push region: add velocity to particles in a rectangle (wind/current). */
    accelerateBox(
        x: number,
        y: number,
        width: number,
        height: number,
        dvx: number,
        dvy: number,
        type = -1,
    ) {
        for (let i = 0; i < this.count; i++) {
            if (type >= 0 && this.typeId[i] !== type) continue;
            const px = this.posX[i]!;
            const py = this.posY[i]!;
            if (px >= x && px <= x + width && py >= y && py <= y + height) {
                this.velX[i]! += dvx;
                this.velY[i]! += dvy;
            }
        }
    }

    /** Push region: blend particle velocity toward a target (fan/current). */
    blendVelocityBox(
        x: number,
        y: number,
        width: number,
        height: number,
        vx: number,
        vy: number,
        blend: number,
        type = -1,
    ) {
        for (let i = 0; i < this.count; i++) {
            if (type >= 0 && this.typeId[i] !== type) continue;
            const px = this.posX[i]!;
            const py = this.posY[i]!;
            if (px >= x && px <= x + width && py >= y && py <= y + height) {
                this.velX[i]! += (vx - this.velX[i]!) * blend;
                this.velY[i]! += (vy - this.velY[i]!) * blend;
            }
        }
    }

    /**
     * @internal WorldPlugin hook: step the fluid dt seconds and couple
     * particles to bodies.
     */
    preSolve(world: World<T>, dt: number) {
        // Live type mutation, like Material: pair combinations are
        // rebuilt each step (type count is tiny, buffers reused).
        this.#rebuildPairMatrix();
        const h = this.radius;
        const typeCount = this.types.length;
        // Already-expired particles (spawned with ttl <= 0, or ttl written
        // to 0 since the last step) despawn before they can interact.
        // Backwards, so swap-removal only moves already-checked particles.
        for (let i = this.count - 1; i >= 0; i--) {
            if (this.ttl[i]! <= 0) this.removeParticle(i);
        }
        // Resolve each type's gravityScale against world gravity once, so
        // the particle loop below is a lookup (steam rises, smoke drifts).
        if (this.#gravityX.length < typeCount) {
            this.#gravityX = new Float64Array(typeCount);
            this.#gravityY = new Float64Array(typeCount);
        }
        const gravityX = this.#gravityX;
        const gravityY = this.#gravityY;
        const { x: worldGravityX, y: worldGravityY } = world.gravity;
        for (let t = 0; t < typeCount; t++) {
            const scale = this.types[t]!.gravityScale;
            if (typeof scale === "number") {
                gravityX[t] = worldGravityX * scale;
                gravityY[t] = worldGravityY * scale;
            } else if (scale instanceof Vec2) {
                const { x, y } = scale;
                gravityX[t] = worldGravityX * x;
                gravityY[t] = worldGravityY * y;
            } else {
                // Mat2 rows are (a, b) and (c, d): g' = M * g.
                const { a, b, c, d } = scale;
                gravityX[t] = a * worldGravityX + b * worldGravityY;
                gravityY[t] = c * worldGravityX + d * worldGravityY;
            }
        }
        for (let i = 0; i < this.count; i++) {
            const t = this.typeId[i]!;
            this.velX[i]! += gravityX[t]! * dt;
            this.velY[i]! += gravityY[t]! * dt;
        }
        this.#buildGrid();
        this.#formSprings();
        // Pairwise viscosity (Clavet).
        this.#forEachPair((i, j, dx, dy, dist) => {
            const pair = this.typeId[i]! * typeCount + this.typeId[j]!;
            const sigma = this.#pairViscosity[pair]!;
            const beta = this.#pairViscosityQuadratic[pair]!;
            if (sigma === 0 && beta === 0) return;
            const q = dist / h;
            const ux = dx / dist;
            const uy = dy / dist;
            const approach =
                (this.velX[i]! - this.velX[j]!) * ux +
                (this.velY[i]! - this.velY[j]!) * uy;
            if (approach > 0) {
                const impulse =
                    dt *
                    (1 - q) *
                    (sigma * approach + beta * approach * approach);
                this.velX[i]! -= impulse * ux * 0.5;
                this.velY[i]! -= impulse * uy * 0.5;
                this.velX[j]! += impulse * ux * 0.5;
                this.velY[j]! += impulse * uy * 0.5;
            }
        });
        for (let i = 0; i < this.count; i++) {
            this.#prevX[i] = this.posX[i]!;
            this.#prevY[i] = this.posY[i]!;
            this.posX[i]! += this.velX[i]! * dt;
            this.posY[i]! += this.velY[i]! * dt;
        }
        this.#buildGrid();
        // Double-density relaxation.
        this.#density.fill(0, 0, this.count);
        this.#nearDensity.fill(0, 0, this.count);
        this.#pairCount = 0;
        this.#forEachPair((i, j, _dx, _dy, dist) => {
            const q = 1 - dist / h;
            const q2 = q * q;
            const q3 = q2 * q;
            this.#density[i]! += q2;
            this.#density[j]! += q2;
            this.#nearDensity[i]! += q3;
            this.#nearDensity[j]! += q3;
            if (this.#pairCount >= this.#pairI.length) {
                const grownI = new Uint32Array(this.#pairI.length * 2);
                grownI.set(this.#pairI);
                this.#pairI = grownI;
                const grownJ = new Uint32Array(this.#pairJ.length * 2);
                grownJ.set(this.#pairJ);
                this.#pairJ = grownJ;
            }
            this.#pairI[this.#pairCount] = i;
            this.#pairJ[this.#pairCount] = j;
            this.#pairCount++;
        });
        const dtSq = dt * dt;
        for (let pIdx = 0; pIdx < this.#pairCount; pIdx++) {
            const i = this.#pairI[pIdx]!;
            const j = this.#pairJ[pIdx]!;
            let dx = this.posX[j]! - this.posX[i]!;
            const dy = this.posY[j]! - this.posY[i]!;
            let dist = sqrt(dx * dx + dy * dy);
            if (dist < 1e-6) {
                // Coincident: invent a separation direction.
                dx = h * 0.4;
                dist = h * 0.4;
            }
            const q = 1 - dist / h;
            const pair = this.typeId[i]! * typeCount + this.typeId[j]!;
            const stiffness = this.#pairStiffness[pair]!;
            const nearStiffness = this.#pairNearStiffness[pair]!;
            const pressure =
                stiffness *
                ((this.#density[i]! -
                    this.types[this.typeId[i]!]!.restDensity +
                    (this.#density[j]! -
                        this.types[this.typeId[j]!]!.restDensity)) /
                    2);
            const nearPressure =
                nearStiffness *
                ((this.#nearDensity[i]! + this.#nearDensity[j]!) / 2);
            const cohesion = this.#pairCohesion[pair]!;
            // Surface tension: pull together, strongest at mid-range
            // (q*(1-q) vanishes both at contact and at the rim, so it
            // does not fight near-pressure or act at a distance).
            const displacement =
                dtSq *
                (pressure * q +
                    nearPressure * q * q -
                    cohesion * q * (1 - q) * 4);
            const ux = (dx / dist) * displacement * 0.5;
            const uy = (dy / dist) * displacement * 0.5;
            this.posX[i]! -= ux;
            this.posY[i]! -= uy;
            this.posX[j]! += ux;
            this.posY[j]! += uy;
            for (let c = 0; c < this.attributes.length; c++) {
                const mixing =
                    this.#pairMixing[pair * this.attributes.length + c]!;
                if (mixing <= 0) continue;
                const channel = this.attributes[c]!;
                const delta = (channel[j]! - channel[i]!) * mixing * q;
                channel[i]! += delta;
                channel[j]! -= delta;
            }
        }
        this.#applySprings();
        this.#coupleBodies(world, dt);
        const invDt = 1 / dt;
        for (let i = 0; i < this.count; i++) {
            this.velX[i] = (this.posX[i]! - this.#prevX[i]!) * invDt;
            this.velY[i] = (this.posY[i]! - this.#prevY[i]!) * invDt;
            this.age[i]! += dt;
            this.ttl[i]! -= dt;
        }
        // Despawn at 0: a particle lives for its full ttl of simulation,
        // then goes. Backwards, as above; Infinity - dt stays Infinity.
        for (let i = this.count - 1; i >= 0; i--) {
            if (this.ttl[i]! <= 0) this.removeParticle(i);
        }
        this.#version++;
    }

    #formSprings() {
        // Live type mutation: a type becoming springy unmarks its
        // particles so springs form this step.
        if (this.#typeWasSpringy.length < this.types.length) {
            const n = new Uint8Array(this.types.length);
            n.set(this.#typeWasSpringy);
            this.#typeWasSpringy = n;
        }
        for (let t = 0; t < this.types.length; t++) {
            const springy = this.types[t]!.springStiffness > 0;
            if (springy && !this.#typeWasSpringy[t]) {
                for (let i = 0; i < this.count; i++) {
                    if (this.typeId[i] === t) this.#springsFormed[i] = 0;
                }
            }
            this.#typeWasSpringy[t] = springy ? 1 : 0;
        }
        let anyUnformed = false;
        for (let i = 0; i < this.count; i++) {
            if (!this.#springsFormed[i]) {
                anyUnformed = true;
                break;
            }
        }
        if (!anyUnformed) return;
        this.#forEachPair((i, j, dx, dy, dist) => {
            if (this.#springsFormed[i] && this.#springsFormed[j]) return;
            if (this.typeId[i] !== this.typeId[j]) return;
            if (!(this.types[this.typeId[i]!]!.springStiffness > 0)) return;
            this.#springI.push(i);
            this.#springJ.push(j);
            this.#springRest.push(dist);
            // Break threshold frozen per-spring at formation, from the
            // spring's angle to the grain then -- bulk rotation of the
            // piece afterwards cannot change which springs are weak.
            const type = this.types[this.typeId[i]!]!;
            const cos_ =
                (dx * cos(type.grainAngle) + dy * sin(type.grainAngle)) / dist;
            const cosSq = cos_ * cos_;
            const compliance =
                (1 - cosSq) / type.breakStretchAcross +
                cosSq / type.breakStretch;
            this.#springBreakAt.push(1 / compliance);
        });
        for (let i = 0; i < this.count; i++) this.#springsFormed[i] = 1;
    }

    #applySprings() {
        for (let sIdx = this.#springI.length - 1; sIdx >= 0; sIdx--) {
            const i = this.#springI[sIdx]!;
            const j = this.#springJ[sIdx]!;
            const type = this.types[this.typeId[i]!]!;
            const dx = this.posX[j]! - this.posX[i]!;
            const dy = this.posY[j]! - this.posY[i]!;
            const dist = sqrt(dx * dx + dy * dy) || 1e-9;
            const rest = this.#springRest[sIdx]!;
            const stretch = dist / rest - 1;
            const breakAt = this.#springBreakAt[sIdx]!;
            if (stretch > breakAt) {
                const end = this.#springI.length - 1;
                this.#springI[sIdx] = this.#springI[end]!;
                this.#springJ[sIdx] = this.#springJ[end]!;
                this.#springRest[sIdx] = this.#springRest[end]!;
                this.#springBreakAt[sIdx] = this.#springBreakAt[end]!;
                this.#springI.length = end;
                this.#springJ.length = end;
                this.#springRest.length = end;
                this.#springBreakAt.length = end;
                continue;
            }
            const stiffness =
                type.springStiffness > 0 ? min(1, type.springStiffness) : 0;
            if (stiffness === 0) continue;
            let targetRest = rest;
            const plasticity = clamp(type.plasticity || 0, 0, 1);
            if (plasticity > 0 && abs(stretch) > type.yieldRatio) {
                targetRest = rest + (dist - rest) * plasticity;
                this.#springRest[sIdx] = targetRest;
            }
            const correction = ((dist - targetRest) / dist) * stiffness * 0.5;
            this.posX[i]! += dx * correction;
            this.posY[i]! += dy * correction;
            this.posX[j]! -= dx * correction;
            this.posY[j]! -= dy * correction;
        }
    }

    #coupleBodies(world: World<T>, dt: number) {
        const bodies = world.bodies;
        // Prune states of bodies removed from the world, ending their
        // fluidenter with a fluidexit so the pair stays balanced.
        this.#bodyStates.forEach((state, body) => {
            if (!bodies.includes(body)) {
                if (state.inLiquid) world.emit("fluidexit", [body, this]);
                this.#bodyStates.delete(body);
            }
        });
        const shape = this.#particleShape;
        shape.radius = this.radius * 0.25;
        // Reset per-body state; enter/leave diffed after the pass.
        for (let b = 0; b < bodies.length; b++) {
            const body = bodies[b]!;
            let state = this.#bodyStates.get(body);
            if (!state) {
                state = {
                    inLiquid: false,
                    submerged: 0,
                    impulseX: 0,
                    impulseY: 0,
                    particleCount: 0,
                };
                this.#bodyStates.set(body, state);
            }
            state.particleCount = 0;
            state.impulseX = 0;
            state.impulseY = 0;
        }
        // Only bodies near some particle can couple: query the broadphases
        // with the particle bbox (padded by coupling reach) instead of
        // testing every particle against every body in the world.
        const candidates = this.#candidates;
        candidates.length = 0;
        if (this.count > 0) {
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;
            for (let i = 0; i < this.count; i++) {
                if (this.posX[i]! < minX) minX = this.posX[i]!;
                if (this.posX[i]! > maxX) maxX = this.posX[i]!;
                if (this.posY[i]! < minY) minY = this.posY[i]!;
                if (this.posY[i]! > maxY) maxY = this.posY[i]!;
            }
            const pad = this.radius;
            const rect = this.#queryRect;
            Vec2_set(rect.pos, minX - pad, minY - pad);
            Vec2_set(
                rect.size,
                maxX - minX + pad + pad,
                maxY - minY + pad + pad,
            );
            world.queryBodies(rect, candidates);
        }
        for (let i = 0; i < this.count; i++) {
            const typeId = this.typeId[i]!;
            const type = this.types[typeId]!;
            for (let b = 0; b < candidates.length; b++) {
                const body: Body<T> = candidates[b]!;
                if (body.sensor) continue;
                const bbox = body.bbox;
                const px = this.posX[i]!;
                const py = this.posY[i]!;
                const reach =
                    shape.radius + (type.adhesion > 0 ? this.radius * 0.5 : 0);
                if (
                    px < bbox.pos.x - reach ||
                    px > bbox.pos.x + bbox.width + reach ||
                    py < bbox.pos.y - reach ||
                    py > bbox.pos.y + bbox.height + reach
                ) {
                    continue;
                }
                shape.center.x = px;
                shape.center.y = py;
                // Speculative margin when adhesion is on, so separated
                // particles near a surface report their gap and normal.
                const adhesionReach = type.adhesion > 0 ? this.radius * 0.5 : 0;
                const manifold = collideToManifold(
                    shape,
                    body.worldShape,
                    adhesionReach,
                );
                if (!manifold || manifold.points.length === 0) continue;
                const point = manifold.points[0]!;
                const state = this.#bodyStates.get(body)!;
                if (point.separation >= 0) {
                    // Adhesion: pull the particle toward the surface
                    // (normal points particle -> body) so liquid wets and
                    // climbs instead of beading off, scaled by how well
                    // this fluid type wets this body (Body.wetting).
                    // Negative wetting repels instead (mercury on glass).
                    // Falloff to zero at the reach limit; magnitude capped
                    // at the gap when pulling (never overshoot into the
                    // body and oscillate) and at the remaining reach when
                    // repelling (never shoved past where adhesion ends).
                    if (adhesionReach > 0) {
                        const wetting = body.wetting?.[typeId] ?? 1;
                        if (wetting !== 0) {
                            const magnitude = min(
                                type.adhesion *
                                    abs(wetting) *
                                    dt *
                                    dt *
                                    (1 - point.separation / adhesionReach),
                                wetting > 0
                                    ? point.separation
                                    : adhesionReach - point.separation,
                            );
                            const pull = sign(wetting) * magnitude;
                            this.posX[i]! += point.normal.x * pull;
                            this.posY[i]! += point.normal.y * pull;
                            // Repelled particles are not wetting the body,
                            // so they don't count as touching it.
                            if (wetting > 0) state.particleCount++;
                        }
                    }
                    continue;
                }
                state.particleCount++;
                const push = -point.separation;
                this.posX[i]! -= point.normal.x * push;
                this.posY[i]! -= point.normal.y * push;
                // A fluid that doesn't wet the body slides freely on it;
                // wetting above 1 grips harder, still capped at no-slip.
                const wetFriction = clamp(
                    type.wetFriction * max(0, body.wetting?.[typeId] ?? 1),
                    0,
                    1,
                );
                if (wetFriction > 0) {
                    // Damp tangential particle velocity relative to the
                    // surface point velocity; reaction goes to the body.
                    const tx = -point.normal.y;
                    const ty = point.normal.x;
                    const rx = px - body.pos.x;
                    const ry = py - body.pos.y;
                    const svx = body.vel.x - body.omega * ry;
                    const svy = body.vel.y + body.omega * rx;
                    const vt =
                        (this.velX[i]! - svx) * tx + (this.velY[i]! - svy) * ty;
                    const dv = -vt * wetFriction;
                    // we're kind of using Verlet here so tweak the position so
                    // the recomputed velocity includes dv
                    this.#prevX[i]! -= tx * dv * dt;
                    this.#prevY[i]! -= ty * dv * dt;
                    if (!body.isStatic) {
                        const magnitude = -dv * type.particleMass;
                        this.#impulse.x = tx * magnitude;
                        this.#impulse.y = ty * magnitude;
                        this.#point.x = px;
                        this.#point.y = py;
                        body.applyImpulse(this.#impulse, this.#point);
                        state.impulseX += this.#impulse.x;
                        state.impulseY += this.#impulse.y;
                    }
                }
                if (!body.isStatic) {
                    const magnitude = (type.particleMass * push) / dt;
                    this.#impulse.x = point.normal.x * magnitude;
                    this.#impulse.y = point.normal.y * magnitude;
                    this.#point.x = px;
                    this.#point.y = py;
                    body.applyImpulse(this.#impulse, this.#point);
                    state.impulseX += this.#impulse.x;
                    state.impulseY += this.#impulse.y;
                }
            }
        }
        // Submerged estimate + enter/leave events. Particle area uses the
        // spawn-spacing scale (radius*0.6)^2; it is an estimate, not exact.
        const particleArea = (this.radius * 0.6) ** 2;
        for (let b = 0; b < bodies.length; b++) {
            const body = bodies[b]!;
            const state = this.#bodyStates.get(body)!;
            const was = state.inLiquid;
            state.inLiquid = state.particleCount > 0;
            state.submerged =
                body.area > 0
                    ? min(1, (state.particleCount * particleArea) / body.area)
                    : 0;
            if (state.inLiquid && !was) {
                world.emit("fluidenter", [body, this]);
            } else if (!state.inLiquid && was) {
                world.emit("fluidexit", [body, this]);
            }
        }
    }
}
