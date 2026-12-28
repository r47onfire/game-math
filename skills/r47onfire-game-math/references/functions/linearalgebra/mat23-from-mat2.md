# Functions

## linearAlgebra

### `Mat23_from_Mat2`
New Mat23 holding m's a, b, c, d components with zero translation (note this
transposes m's linear part, since Mat23 stores rows as (a, c) and (b, d)).
```ts
Mat23_from_Mat2(m: Mat2): Mat23
```
**Parameters:**
- `m: Mat2`
**Returns:** `Mat23`
