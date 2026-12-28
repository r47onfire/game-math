# Classes

## physics

### `BuoyancyEffector`
Buoyancy without particles: bodies overlapping the host region get an upward
force proportional to submerged area (outline clipped at the surface level),
applied at the submerged centroid so it torques, plus drag toward the host
velocity plus optional local flow. The surface level is the host's top edge,
so the host's height is the water depth; host is typically a sensor. Drag is
the unified exponential rate, scaled by displaced/body mass (added mass: the
water a light body must shove aside dominates its inertia); because the
factor is 1 - exp(-rate * dt) it approaches the target but never overshoots,
so light bodies settle instead of oscillating with growing amplitude.
*extends `BodyEffector<T>`*
```ts
constructor<T>(host: Body<T>, options: { density?: number; drag?: number; angularDrag?: number; flow?: Vec2 } & EffectorOptions): BuoyancyEffector<T>
```
**Properties:**
- `density: number` — Fluid density (mass per area, same units as Body density).
- `drag: number` — Exponential drag rate toward host velocity plus flow, 1/s, scaled by
displaced/body mass.
- `angularDrag: number` — Exponential angular drag rate toward the host's omega, 1/s, scaled by
submerged fraction.
- `flow: Vec2` — Local flow velocity drag pulls toward (plus host velocity).
- `affectSensors: boolean` — Also apply to sensor bodies.
- `body: Body<T>` — Host body the effector is attached to.
**Methods:**
- `preSolve(world: World<T>, dt: number): void` — Apply buoyancy at the submerged centroid, plus drag, to
overlapping bodies.
- `filterContact(world: World<T>, a: Body<T>, b: Body<T>, manifold: Manifold): boolean` — Optional WorldPlugin hook; subclasses that veto contacts
implement it.
- `attach(world: World<T>): this` — Add host body and this plugin to the world.
- `candidates(world: World<T>): Body<T>[]` — Other bodies near the attached body. Includes the attached body itself
and static bodies; callers filter with isTarget (or their own rule, such
as for the surface effector). The array is scratch, reused next call.
- `isTarget(body: Body<T>): boolean` — A body this effector may act on: not the host, moving, not a sensor.
- `overlap(other: Body<T>): Manifold | null` — Manifold of host vs body if they touch/overlap, else null. Also counts a
body center inside the host (deep inside a sensor region the manifold
still exists, but a small effector body inside a big other body would not
be caught by the center test alone, hence both).
- `applyDrag(body: Body<T>, targetX: number, targetY: number, drag: number, dt: number, at?: Vec2): void` — Exponential drag of a body's velocity toward a target, applied at a point
(default center of mass). Rate in 1/s; see file header.
- `applyAngularDrag(body: Body<T>, drag: number, dt: number): void` — Exponential angular drag toward the host's angular velocity.
