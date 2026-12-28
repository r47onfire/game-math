# Classes

## physics

### `PointEffector`
Attractor/hole: force toward (positive magnitude) or away from the host's
center (plus a host-local offset), for bodies overlapping the host region.
Host is typically a sensor sized to the field's reach.

Inverse modes follow Kaplay's scaling (force / (dist * distanceScale / 10),
squared for inverseSquared) but are capped at `maxForce` (default the
magnitude itself), so they cannot blow up at the center.
*extends `BodyEffector<T>`*
```ts
constructor<T>(host: Body<T>, options: { forceMagnitude: number; distanceScale?: number; forceMode?: PointForceMode; maxForce?: number; offset?: Vec2; drag?: number; angularDrag?: number } & EffectorOptions): PointEffector<T>
```
**Properties:**
- `forceMagnitude: number` — Force magnitude; positive attracts toward the point, negative repels.
- `distanceScale: number` — Scales distance in the inverse falloff modes.
- `forceMode: PointForceMode` — Distance falloff mode.
- `maxForce: number` — Cap on force magnitude, so inverse modes cannot blow up at the center.
- `offset: Vec2` — Host-local offset of the point from the host center.
- `drag: number` — Exponential drag rate toward the host's velocity, 1/s.
- `angularDrag: number` — Exponential angular drag rate toward the host's omega, 1/s.
- `affectSensors: boolean` — Also apply to sensor bodies.
- `body: Body<T>` — Host body the effector is attached to.
**Methods:**
- `preSolve(world: World<T>, dt: number): void` — Apply point force and drag to target bodies overlapping the
host region.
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
