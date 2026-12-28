# Classes

## physics

### `AreaEffector`
Wind/current region: constant force (host-local, so it rotates with the host)
plus drag toward the host's velocity plus an optional local flow. Host is
typically a sensor.
*extends `BodyEffector<T>`*
```ts
constructor<T>(host: Body<T>, options: { force: Vec2; flow?: Vec2; drag?: number; angularDrag?: number } & EffectorOptions): AreaEffector<T>
```
**Properties:**
- `force: Vec2` — Force in body-local coordinates.
- `flow: Vec2` — Local flow velocity drag pulls toward (plus self velocity).
- `drag: number` — Exponential drag rate toward host velocity plus flow, 1/s.
- `angularDrag: number` — Exponential angular drag rate toward the host's omega, 1/s.
- `affectSensors: boolean` — Also apply to sensor bodies.
- `body: Body<T>` — Host body the effector is attached to.
**Methods:**
- `preSolve(world: World<T>, dt: number): void` — Apply force and drag to target bodies overlapping the host
region.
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
