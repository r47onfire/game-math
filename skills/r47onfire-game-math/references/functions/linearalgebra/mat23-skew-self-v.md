# Functions

## linearAlgebra

### `Mat23_skewSelfV`
Skews m in place by angles s.x and s.y in degrees, in m's local coordinates:
m = m * Skew(s). Returns m.
```ts
Mat23_skewSelfV(m: Mat23, s: Vec2): Mat23
```
**Parameters:**
- `m: Mat23`
- `s: Vec2`
**Returns:** `Mat23`
