# Classes

## physics/fluid

### `Fluid`
Particle fluid via double-density relaxation (Clavet, Beaudoin & Poulin,
"Particle-based Viscoelastic Fluid Simulation", SCA 2005,
https://doi.org/10.1145/1073368.1073400): bidirectional body coupling falls
out of particle/body penetration resolution exchanging impulses, so buoyancy
and drag emerge rather than being modeled.

Multiple fluid types in one particle system: per-particle type id into a type
table, pair interactions read precomputed type-pair combinations (average
stiffness, min mixing), so the neighbor pass costs the same regardless of
type count. Attribute is a separate per-particle channel for dye-style mixing
within a type. All headless; rendering reads the arrays.
*implements `WorldPlugin<T>`*
```ts
constructor<T>(options: FluidOptions): Fluid<T>
```
**Properties:**
- `radius: number` — Particle interaction radius h, pixels.
- `types: ResolvedFluidType[]` — Resolved type table; index is the type id (0 is default water). Add types
via registerType so pair combinations rebuild.
- `count: number` — Live particle count; the SoA arrays are valid below this index.
- `posX: Float64Array<ArrayBuffer>` — Particle x positions, pixels (SoA, indexed by particle).
- `posY: Float64Array<ArrayBuffer>` — Particle y positions, pixels (SoA, indexed by particle).
- `velX: Float64Array<ArrayBuffer>` — Particle x velocities, px/s (SoA, indexed by particle).
- `velY: Float64Array<ArrayBuffer>` — Particle y velocities, px/s (SoA, indexed by particle).
- `typeId: Uint16Array<ArrayBuffer>` — Particle type ids into types (SoA, indexed by particle).
- `attributes: Float64Array<ArrayBufferLike>[]` — Attribute channels (e.g. dye concentrations), one SoA array per channel,
mixed between neighbors. `attribute` is channel 0.
**Methods:**
- `registerType(type: FluidType): number` — Register a fluid type; returns its id. Type 0 is default water.
- `addParticle(x: number, y: number, type: number, attribute: number | number[]): number` — Add a particle at (x, y) pixels with zero velocity; type is a registered
type id and attribute sets channel values. Returns the particle index.
- `removeParticle(i: number): void` — Remove particle i by swapping the last particle into its slot. Indices
are not stable across removal.
- `removeAll(indices: number[]): void` — Remove all particles at the given indices (e.g. a queryParticles result).
Sorts the array in place descending so swap-removal does not invalidate
pending indices.
- `queryParticles(x: number, y: number, radius: number, out: number[]): number[]` — Indices of particles within radius of (x, y), stored in out.
- `queryParticlesRect(x: number, y: number, width: number, height: number, out: number[]): number[]` — Indices of particles inside the rectangle (x, y, width, height), storedin
out (cleared first if given).
- `fillRect(x: number, y: number, width: number, height: number, spacing: number, type: number, attribute: number | number[]): number` — Fill a rectangle with particles on a grid. Returns count added.
- `bodyState(body: Body<T>): FluidBodyState | undefined` — Last step's fluid state for a body (undefined if never in liquid).
- `surfaceHeightAt(x: number, type: number): number | undefined` — Y of the highest particle of a type near x, or undefined if none.
- `amountInBox(x: number, y: number, width: number, height: number, type: number): number` — Particle count (optionally one type) inside a rectangle.
- `accelerateBox(x: number, y: number, width: number, height: number, dvx: number, dvy: number, type: number): void` — Push region: add velocity to particles in a rectangle (wind/current).
- `blendVelocityBox(x: number, y: number, width: number, height: number, vx: number, vy: number, blend: number, type: number): void` — Push region: blend particle velocity toward a target (fan/current).
- `preSolve(world: World<T>, dt: number): void` — WorldPlugin hook: step the fluid dt seconds and couple
particles to bodies.

### `FluidSurface`
Marching-squares surface over a metaball field (Blinn 1982), after fluidfun's
fluid_surface.c (giorgosg/fluidfun, MIT): each particle is a soft blob with a
finite-support kernel, liquid is where the summed field exceeds a threshold,
cells are cut with marching squares (Lorensen & Cline 1987).

Simplification vs fluidfun: one liquid type at a time, no shared exact
boundary between liquids (overlapping types each draw their own surface), and
the whole particle bounding box is gridded instead of strips/blocks. Buffers
are reused across builds; counts say how much is live.

Vertices carry attribute values (dye channels): the same kernel weights that
build the field also accumulate each particle's attributes, and a vertex gets
the field-weighted average at its position (crossings interpolate the corner
values), so GPU interpolation across a triangle gives the color/opacity
gradient a per-particle mesh would.
```ts
constructor(): FluidSurface
```
**Properties:**
- `triangles: Float64Array<ArrayBuffer>` — Triangle vertices, 6 numbers per triangle (x,y pairs).
- `triangleCount: number` — Live triangles in the triangles buffer from the last build.
- `triangleAttributes: Float64Array<ArrayBuffer>` — Per-vertex attribute values, attributeChannels per vertex, in the same
vertex order as triangles (3 vertices per triangle).
- `attributeChannels: number` — Channels per vertex in the attribute buffers (fluid attributeCount).
- `outlinePoints: Float64Array<ArrayBuffer>` — Outline loop points, x,y pairs, loops back to back.
- `outlineAttributes: Float64Array<ArrayBuffer>` — Per-point attribute values, attributeChannels per outline point.
- `outlinePointCount: number` — Live points in outlinePoints (loops duplicate closing point).
- `outlineLoopStarts: Uint32Array<ArrayBuffer>` — Start point-index of each outline loop; loop is closed implicitly.
- `outlineLoopCount: number` — Live outline loops in the outline buffers from the last build.
**Methods:**
- `build<T>(fluid: Fluid<T>, type: number, cellSize: number, threshold: number): this` — Rebuild triangles/outline for one fluid type. cellSize is grid pitch in
pixels (default fluid.radius / 2); threshold is the field level counted
as liquid (default 0.5). Returns this.
