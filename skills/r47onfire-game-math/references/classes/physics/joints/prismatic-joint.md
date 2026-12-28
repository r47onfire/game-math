# Classes

## physics/joints

### `PrismaticJoint`
Slider: relative angle fixed, translation along one axis free. Rows:
perpendicular point, angle, motor (clamped, along axis), limit (one-sided,
along axis, active only at a limit).
*extends `Joint<T>`*
```ts
constructor<T>(options: PrismaticJointOptions<T>): PrismaticJoint<T>
```
**Properties:**
- `anchorA: Vec2`
- `anchorB: Vec2`
- `axis: Vec2`
- `lowerTranslation: number`
- `upperTranslation: number`
- `enableLimit: boolean`
- `motor: Motor` (optional) — The motor from options, if enableMotor was set.
- `bodyA: Body<T>`
- `bodyB: Body<T>`
- `collideConnected: boolean`
- `extraBodies: Body<T>[]` — Extra bodies a coupled joint's rows may act on.
- `rows: ConstraintRow[]`
**Methods:**
- `addMotor(): Motor` — Add a linear motor: drives along-axis velocity to motor.value.
- `coordinate(out: JointCoordinate): boolean` — Fill out with this joint's coordinate and Jacobian; return false if the
joint has no scalar coordinate to couple.
- `j(): void` — Refresh row Jacobians, activation, and position errors from current body
state. Called in prepare, once per substep.
- `referencesBody(body: Body<T>): boolean` — Whether removing this body should also remove this joint.
- `referencesJoint(_joint: Joint<T>): boolean` — Whether removing that joint should also remove this joint.
- `prepare(dt: number, impulseScale: number): void`
- `solve(): void`
- `worldAnchor(body: Body<T>, local: Vec2, out: Vec2): Vec2` — World-space anchor point for a local anchor on a body.
- `anchorDistanceCoordinate(out: JointCoordinate, anchorA: Vec2, anchorB: Vec2, pA: Vec2, pB: Vec2): boolean` — Fill out with the anchor-distance coordinate (rope/distance length) and
its Jacobian.
- `setPointRow(row: ConstraintRow, ux: number, uy: number, rax: number, ray: number, rbx: number, rby: number, error: number): void` — Set a row to the point-coincidence constraint along unit direction (ux,
uy): anchors' relative velocity along u is zero, error is the anchor
separation along u.
