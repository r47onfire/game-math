# Classes

## physics

### `Body`
A rigid body: one shape (compound shapes are one body with many parts, as in
Box2D's fixtures) in local coordinates centered on the center of mass, plus
the usual Box2D state. Angles are radians.
```ts
constructor<T>(shape: Shape, options: BodyOptions<T>): Body<T>
```
**Properties:**
- `id: number` — Unique body id, assigned at construction.
- `isStatic: boolean` — Static bodies have infinite mass and ignore gravity/forces, but still
move at their set velocity.
- `friction: number` — Implicit material properties, Kaplay-style: plain fields on the body, no
shared Material object. Mass and inertia are direct properties defaulted
to the calculation, so custom mass/MOI (hidden geometry) is just
assignment. One friction/restitution per body; regions with different
properties are separate bodies on a weld joint.
- `restitution: number` — Restitution (bounciness) of contacts involving this body.
- `mass: number` — Mass; defaults to density times shape area. Static bodies keep this value
but act as infinite mass.
- `inertia: number` — Moment of inertia; defaults to a bounding-box approximation from mass and
shape size.
- `pos: Vec2` — Current world-space position
- `theta: Radians` — Current world-space angle.
- `vel: Vec2` — Linear velocity
- `omega: RadiansPerSecond` — Angular velocity.
- `force: Vec2` — Accumulated force (mass*px/s^2), integrated next step and cleared after
it.
- `torque: number` — Accumulated torque, integrated next step and cleared after it.
- `linearDamping: number` — Linear velocity damping rate, 1/s: velocity scales by 1/(1 +
h*linearDamping) per substep.
- `angularDamping: number` — Angular velocity damping rate, 1/s: omega scales by 1/(1 +
h*angularDamping) per substep.
- `gravityScale: number` — Multiplier on world gravity for this body.
- `fixedRotation: boolean` — True gives infinite rotational inertia (invInertia is 0); theta does not
change from torques/impulses.
- `sensor: boolean` — Sensors report contacts but produce no collision response.
- `userData: T` (optional) — Arbitrary user data (e.g. the Nova GameObj).
- `isSleeping: boolean` — Sleeping bodies are skipped by integration and the solver until woken
(contact with an awake body, joint, impulse/force, teleport, or
wake). Managed by the world; read-only for user code.
- `bbox: Rect` — World bbox, refreshed each step.
- `version: number` — Bumped whenever position/angle changes; broadphase version hook.
- `wetting: Record<number, number>` (optional) — Per-fluid-type wetting factor, keyed by the type id
Fluid.registerType returned: 1 (default for absent types) wets
normally, 0 ignores adhesion, negative repels (mercury on glass:
downward meniscus). Absent until set.
**Methods:**
- `isMoving(): boolean` — True if the body has nonzero velocity.
- `wake(): void` — Wake this body and everything connected to it by contacts/joints.
- `applyForce(force: Vec2): void` — Accumulate a force (mass*px/s^2) for the next step and wake the body.
- `applyImpulse(impulse: Vec2, point?: Vec2): void` — If point is not given, the force is applied at the center of mass, i.e.
no torque.
- `setTransform(position: Vec2, angle: Radians): void` — Teleport
- `stop(): void` — Zero velocity, angular velocity, force, and torque. Switching isStatic
deliberately does not clear velocity; call this for that.
- `bumpVersion(): void` — Advance the broadphase version.

Wraps at 2^30. (Broadphases only compare for equality with the last seen
version, so wrapping is safe unless 2^30 bumps happen between two
updates, which is pretty much impossible.)
