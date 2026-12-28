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
- `drag: number`
- `angularDrag: number`
- `affectSensors: boolean`
- `body: Body<T>`
**Methods:**
- `preSolve(world: World<T>, dt: number): void`
- `filterContact(world: World<T>, a: Body<T>, b: Body<T>, manifold: Manifold): boolean` — Veto a contact pair before it enters the solver (one-way platforms).
Return false to skip the pair entirely this step. Called with the
manifold, normal pointing a -&gt; b.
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
