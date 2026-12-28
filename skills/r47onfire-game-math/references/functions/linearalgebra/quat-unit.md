# Functions

## linearAlgebra

### `Quat_unit`
New Quat: q normalized to unit length (no zero guard, so the zero quaternion
gives NaN components).
```ts
Quat_unit(q: Quat): Quat
```
**Parameters:**
- `q: Quat`
**Returns:** `Quat`
