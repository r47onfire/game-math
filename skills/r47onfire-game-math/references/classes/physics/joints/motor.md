# Classes

## physics/joints

### `Motor`
A motor: a constraint row driving a relative velocity (angular for a hinge,
along-axis for a slider) toward `value`, with the accumulated impulse clamped
to +/- maxImpulse. Mutate fields at will between steps.
```ts
constructor(define: (row: ConstraintRow) => void): Motor
```
**Properties:**
- `value: number` — Target relative velocity (rad/s or px/s depending on the joint).
- `maxImpulse: number` — Maximum impulse the motor may apply per step.
- `enabled: boolean` — False makes the motor row inactive.
- `row: ConstraintRow`
- `prepare: (row: ConstraintRow) => void`
