# Classes

## physics

### `SurfaceEffector`
Conveyor belt / tank tread: the host is solid, and bodies contacting it are
driven toward the belt surface velocity at the contact point.

`direction` is host-local (default (1,0), the belt's top surface runs that
way); the underside runs opposite, as a belt loop does, which is what makes a
reversed belt under a vehicle work as treads. The drive uses contact-point
velocities on both sides (omega x r included) and the pair's effective mass
along the belt, so it is self-limiting -- it cannot spin a body up past belt
speed -- and the reaction impulse goes to the host, pushing a free host the
other way. Give the host low friction (0 works): ordinary contact friction
treats the host surface as stationary and fights the drive, while the
effector is the friction.
*extends `BodyEffector<T>`*
```ts
constructor<T>(host: Body<T>, options: { speed: number; direction?: Vec2; rate?: number } & EffectorOptions): SurfaceEffector<T>
```
**Properties:**
- `direction: Vec2` — Belt direction, host-local.
- `speed: number` — Surface speed along direction, px/s. Negative reverses.
- `rate: number` — Drive rate toward surface velocity, 1/s.
- `affectSensors: boolean` — Also apply to sensor bodies.
- `body: Body<T>` — Host body the effector is attached to.
**Methods:**
- `preSolve(world: World<T>, dt: number): void` — Drive contacting bodies toward the belt surface velocity at the
contact points.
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
