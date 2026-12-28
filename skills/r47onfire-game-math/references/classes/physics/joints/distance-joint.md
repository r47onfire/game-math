# Classes

## physics/joints

### `DistanceJoint`
Keeps two anchor points at a fixed distance (rigid rod or spring).
*extends `Joint<T>`*
```ts
constructor<T>(options: DistanceJointOptions<T>): DistanceJoint<T>
```
**Properties:**
- `anchorA: Vec2` — Anchor point in bodyA local coordinates, pixels.
- `anchorB: Vec2` — Anchor point in bodyB local coordinates, pixels.
- `length: number` — Rest length between anchors, pixels; defaults to the anchor distance at
construction.
- `frequency: number` — Spring frequency in Hz; 0 is a rigid rod.
- `dampingRatio: number` — Spring damping ratio.
- `bodyA: Body<T>` — First body joined (readonly: the world caches the non-colliding pair from
it).
- `bodyB: Body<T>` — Second body joined (readonly: the world caches the non-colliding pair
from it).
- `collideConnected: boolean` — Whether the two bodies still collide with each other.
- `extraBodies: Body<T>[]` — Extra bodies a coupled joint's rows may act on.
- `rows: ConstraintRow[]`
**Methods:**
- `coordinate(out: JointCoordinate): boolean` — Anchor-distance coordinate for coupled joints.
- `j(): void` — Refresh row Jacobians, activation, and position errors from current body
state. Called in prepare, once per substep.
- `referencesBody(body: Body<T>): boolean` — Whether removing this body should also remove this joint.
- `referencesJoint(_joint: Joint<T>): boolean` — Whether removing that joint should also remove this joint.
- `addMotor(define: (row: ConstraintRow) => void): Motor` — Add a motor row to this joint and return its handle: `const motor =
joint.addMotor(); motor.value = 2;` The define callback sets the row's
Jacobian from current state each step; specialized joints override
addMotor() with their own Jacobian. Motor rows solve before the joint's
structural rows, as in Box2D.
- `prepare(dt: number, impulseScale: number): void` — Refresh rows and motor for a substep of dt seconds and
warm-start impulses (scaled by impulseScale).
- `solve(): void` — Solve the motor row, then the constraint rows, once.
- `worldAnchor(body: Body<T>, local: Vec2, out: Vec2): Vec2` — World-space anchor point for a local anchor on a body.
- `anchorDistanceCoordinate(out: JointCoordinate, anchorA: Vec2, anchorB: Vec2, pA: Vec2, pB: Vec2): boolean` — Fill out with the anchor-distance coordinate (rope/distance length) and
its Jacobian.
- `setPointRow(row: ConstraintRow, ux: number, uy: number, rax: number, ray: number, rbx: number, rby: number, error: number): void` — Set a row to the point-coincidence constraint along unit direction (ux,
uy): anchors' relative velocity along u is zero, error is the anchor
separation along u.
