import { floor, max, min, sqrt } from "lib0/math";
import { collideToManifold } from "../../geometry/narrowphase";
import { Circle } from "../../geometry/shape";
import { szudzikPairSigned } from "../../hash";
import { Vec2 } from "../../linearAlgebra";
import { Body } from "../Body";
import { World, WorldPlugin } from "../World";

export interface FluidType {
    /** Rest density rho0 in Clavet units. @default 0.7 */
    restDensity?: number;
    /** Pressure stiffness k (pixel units). @default 5000 */
    stiffness?: number;
    /** Near-pressure stiffness kNear. @default 12500 */
    nearStiffness?: number;
    /** Viscosity sigma (linear) and beta (quadratic). */
    viscosity?: number;
    viscosityQuadratic?: number;
    /** Mass per particle for body coupling impulses. @default 1 */
    particleMass?: number;
    /**
     * Attribute mixing rate with other types, 0..1 per step. Pair rate is the
     * min of the two types, so one immiscible side (oil) blocks mixing with
     * everything. @default 0
     */
    mixing?: number;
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
    /** Stretch ratio at which springs snap (splintering). @default Infinity */
    breakStretch?: number;
}

interface ResolvedFluidType {
    restDensity: number;
    stiffness: number;
    nearStiffness: number;
    viscosity: number;
    viscosityQuadratic: number;
    particleMass: number;
    mixing: number;
    springStiffness: number;
    plasticity: number;
    yieldRatio: number;
    breakStretch: number;
}

export interface FluidOptions {
    /** Interaction radius h, pixels. @default 20 */
    radius?: number;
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
    radius: number;
    types: ResolvedFluidType[] = [];
    // Precomputed type-pair combinations, flattened [a * typeCount + b].
    #pairStiffness = new Float64Array(0);
    #pairNearStiffness = new Float64Array(0);
    #pairViscosity = new Float64Array(0);
    #pairViscosityQuadratic = new Float64Array(0);
    #pairMixing = new Float64Array(0);

    count = 0;
    #capacity = 0;
    posX = new Float64Array(0);
    posY = new Float64Array(0);
    velX = new Float64Array(0);
    velY = new Float64Array(0);
    typeId = new Uint16Array(0);
    /** Attribute channel (e.g. dye concentration), mixed between neighbors. */
    attribute = new Float64Array(0);
    #prevX = new Float64Array(0);
    #prevY = new Float64Array(0);
    #density = new Float64Array(0);
    #nearDensity = new Float64Array(0);
    #grid = new Map<number, number[]>();
    // Jelly springs: parallel arrays of endpoint indices + rest length.
    #springI: number[] = [];
    #springJ: number[] = [];
    #springRest: number[] = [];
    #springsFormedFor = 0;
    /** Bumped whenever particle positions/count change outside a grid build. */
    #version = 0;
    #gridVersion = -1;
    // Particle shape for rigid-body coupling
    #particleShape = new Circle(new Vec2(), 1);
    #impulse = new Vec2();
    #point = new Vec2();

    constructor(options: FluidOptions = {}) {
        this.radius = options.radius ?? 20;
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
            mixing: type.mixing ?? 0,
            springStiffness: type.springStiffness ?? 0,
            plasticity: type.plasticity ?? 0,
            yieldRatio: type.yieldRatio ?? 0.1,
            breakStretch: type.breakStretch ?? Infinity,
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
            this.#pairMixing = new Float64Array(len);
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
                this.#pairMixing[i] = Math.min(ta.mixing, tb.mixing);
            }
        }
    }

    addParticle(x: number, y: number, type = 0, attribute = 0) {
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
        this.attribute[i] = attribute;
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
            this.attribute[i] = this.attribute[last]!;
        }
        for (let sIdx = this.#springI.length - 1; sIdx >= 0; sIdx--) {
            if (this.#springI[sIdx] === i || this.#springJ[sIdx] === i) {
                const end = this.#springI.length - 1;
                this.#springI[sIdx] = this.#springI[end]!;
                this.#springJ[sIdx] = this.#springJ[end]!;
                this.#springRest[sIdx] = this.#springRest[end]!;
                this.#springI.length = end;
                this.#springJ.length = end;
                this.#springRest.length = end;
            } else {
                if (this.#springI[sIdx] === last) this.#springI[sIdx] = i;
                if (this.#springJ[sIdx] === last) this.#springJ[sIdx] = i;
            }
        }
        if (this.#springsFormedFor > this.count) {
            this.#springsFormedFor = this.count;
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

    /** Fill a rectangle with particles on a grid. Returns count added. */
    fillRect(
        x: number,
        y: number,
        width: number,
        height: number,
        spacing: number,
        type = 0,
        attribute = 0,
    ) {
        let added = 0;
        for (let py = y; py < y + height; py += spacing) {
            for (let px = x; px < x + width; px += spacing) {
                this.addParticle(px, py, type, attribute);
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
        this.attribute = grow(this.attribute);
        this.#prevX = grow(this.#prevX);
        this.#prevY = grow(this.#prevY);
        this.#density = grow(this.#density);
        this.#nearDensity = grow(this.#nearDensity);
        this.#capacity = next;
    }

    #buildGrid() {
        this.#gridVersion = this.#version;
        this.#grid.clear();
        const inv = 1 / this.radius;
        for (let i = 0; i < this.count; i++) {
            const key = szudzikPairSigned(
                floor(this.posX[i]! * inv),
                floor(this.posY[i]! * inv),
            );
            this.#grid.getOrInsertComputed(key, () => []).push(i);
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

    preSolve(world: World<T>, dt: number) {
        // Live type mutation, like Material: pair combinations are
        // rebuilt each step (type count is tiny, buffers reused).
        this.#rebuildPairMatrix();
        const h = this.radius;
        const typeCount = this.types.length;
        for (let i = 0; i < this.count; i++) {
            this.velX[i]! += world.gravity.x * dt;
            this.velY[i]! += world.gravity.y * dt;
        }
        this.#buildGrid();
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
        this.#forEachPair((i, j, _dx, _dy, dist) => {
            const q = 1 - dist / h;
            this.#density[i]! += q * q;
            this.#density[j]! += q * q;
            this.#nearDensity[i]! += q * q * q;
            this.#nearDensity[j]! += q * q * q;
        });
        const dtSq = dt * dt;
        this.#forEachPair((i, j, dx, dy, dist) => {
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
            const displacement = dtSq * (pressure * q + nearPressure * q * q);
            const ux = (dx / dist) * displacement * 0.5;
            const uy = (dy / dist) * displacement * 0.5;
            this.posX[i]! -= ux;
            this.posY[i]! -= uy;
            this.posX[j]! += ux;
            this.posY[j]! += uy;
            const mixing = this.#pairMixing[pair]!;
            if (mixing > 0) {
                const delta =
                    (this.attribute[j]! - this.attribute[i]!) * mixing * q;
                this.attribute[i]! += delta;
                this.attribute[j]! -= delta;
            }
        });
        this.#applySprings();
        this.#coupleBodies(world, dt);
        const invDt = 1 / dt;
        for (let i = 0; i < this.count; i++) {
            this.velX[i] = (this.posX[i]! - this.#prevX[i]!) * invDt;
            this.velY[i] = (this.posY[i]! - this.#prevY[i]!) * invDt;
        }
        this.#version++;
    }

    #applySprings() {
        // Form springs for newly spawned springy particles.
        if (this.#springsFormedFor < this.count) {
            const from = this.#springsFormedFor;
            this.#forEachPair((i, j, _dx, _dy, dist) => {
                if (j < from) return;
                if (this.typeId[i] !== this.typeId[j]) return;
                if (this.types[this.typeId[i]!]!.springStiffness <= 0) return;
                this.#springI.push(i);
                this.#springJ.push(j);
                this.#springRest.push(dist);
            });
            this.#springsFormedFor = this.count;
        }
        for (let sIdx = this.#springI.length - 1; sIdx >= 0; sIdx--) {
            const i = this.#springI[sIdx]!;
            const j = this.#springJ[sIdx]!;
            const type = this.types[this.typeId[i]!]!;
            const dx = this.posX[j]! - this.posX[i]!;
            const dy = this.posY[j]! - this.posY[i]!;
            const dist = sqrt(dx * dx + dy * dy) || 1e-9;
            const rest = this.#springRest[sIdx]!;
            const stretch = dist / rest - 1;
            if (stretch > type.breakStretch) {
                const end = this.#springI.length - 1;
                this.#springI[sIdx] = this.#springI[end]!;
                this.#springJ[sIdx] = this.#springJ[end]!;
                this.#springRest[sIdx] = this.#springRest[end]!;
                this.#springI.length = end;
                this.#springJ.length = end;
                this.#springRest.length = end;
                continue;
            }
            if (type.plasticity > 0 && stretch > type.yieldRatio) {
                this.#springRest[sIdx] = rest + (dist - rest) * type.plasticity;
            }
            const stiffness = min(1, type.springStiffness);
            const correction = ((dist - rest) / dist) * stiffness * 0.5;
            this.posX[i]! += dx * correction;
            this.posY[i]! += dy * correction;
            this.posX[j]! -= dx * correction;
            this.posY[j]! -= dy * correction;
        }
    }

    #coupleBodies(world: World<T>, dt: number) {
        const bodies = world.bodies;
        const shape = this.#particleShape;
        shape.radius = this.radius * 0.25;
        for (let i = 0; i < this.count; i++) {
            for (let b = 0; b < bodies.length; b++) {
                const body: Body<T> = bodies[b]!;
                if (body.sensor) continue;
                const bbox = body.bbox;
                const px = this.posX[i]!;
                const py = this.posY[i]!;
                if (
                    px < bbox.pos.x - shape.radius ||
                    px > bbox.pos.x + bbox.width + shape.radius ||
                    py < bbox.pos.y - shape.radius ||
                    py > bbox.pos.y + bbox.height + shape.radius
                ) {
                    continue;
                }
                shape.center.x = px;
                shape.center.y = py;
                const manifold = collideToManifold(shape, body.worldShape);
                if (!manifold || manifold.points.length === 0) continue;
                const point = manifold.points[0]!;
                if (point.separation >= 0) continue;
                const push = -point.separation;
                this.posX[i]! -= point.normal.x * push;
                this.posY[i]! -= point.normal.y * push;
                if (!body.isStatic) {
                    const magnitude =
                        (this.types[this.typeId[i]!]!.particleMass * push) / dt;
                    this.#impulse.x = point.normal.x * magnitude;
                    this.#impulse.y = point.normal.y * magnitude;
                    this.#point.x = px;
                    this.#point.y = py;
                    body.applyImpulse(this.#impulse, this.#point);
                }
            }
        }
    }
}
