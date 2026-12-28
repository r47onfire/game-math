# Classes

## physics

### `PlatformEffector`
One-way platform: the (solid) host only collides with bodies approaching from
the solid side. `solidNormal` is host-local, pointing from the solid side
into the platform (default (0,1): solid from above). Bodies jumping up
through it, or hitting its sides/underside, pass through. Uses the
WorldPlugin.filterContact hook; approach velocity is relative to the host, so
a moving platform behaves.
*extends `BodyEffector<T>`*
```ts
constructor<T>(host: Body<T>, options: { solidNormal?: Vec2 } & EffectorOptions): PlatformEffector<T>
```
**Properties:**
- `solidNormal: Vec2` — Host-local direction from the solid side into the platform.
- `affectSensors: boolean` — Also apply to sensor bodies.
- `body: Body<T>` — Host body the effector is attached to.
**Methods:**
- `filterContact(_world: World<T>, a: Body<T>, b: Body<T>, manifold: Manifold): boolean` — Veto contacts that do not approach from the solid side.
- `preSolve(world: World<T>, dt: number): void` — Optional WorldPlugin hook; subclasses that push bodies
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
