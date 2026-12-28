# Classes

## physics/joints

### `JointCoordinate`
A joint's scalar coordinate (hinge angle, slider translation, rope length)
and its Jacobian with respect to bodyA/bodyB velocities. Coupled joints
combine two joints' coordinates.
```ts
constructor(): JointCoordinate
```
**Properties:**
- `value: number` — Coordinate value: radians for hinge-like joints, pixels for
slider/rope-like joints.
- `a: Vec2` — Jacobian linear coefficients for bodyA (d(value)/d(velA)).
- `aAngular: number` — Jacobian angular coefficient for bodyA (d(value)/d(omegaA)).
- `b: Vec2` — Jacobian linear coefficients for bodyB (d(value)/d(velB)).
- `bAngular: number` — Jacobian angular coefficient for bodyB (d(value)/d(omegaB)).
