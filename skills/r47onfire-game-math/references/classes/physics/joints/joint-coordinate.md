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
- `value: number`
- `a: Vec2`
- `aAngular: number`
- `b: Vec2`
- `bAngular: number`
