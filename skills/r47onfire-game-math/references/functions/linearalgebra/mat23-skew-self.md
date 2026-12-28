# Functions

## linearAlgebra

### `Mat23_skewSelf`
Skews m in place by angles x and y in degrees, in m's local coordinates: m =
m * Skew(x, y). Returns m.
```ts
Mat23_skewSelf(m: Mat23, x: number, y: number): Mat23
```
**Parameters:**
- `m: Mat23`
- `x: number`
- `y: number`
**Returns:** `Mat23`
