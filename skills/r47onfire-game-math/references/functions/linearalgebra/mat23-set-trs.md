# Functions

## linearAlgebra

### `Mat23_setTRS`
Sets m in place to translation (x, y), then rotation by angle degrees, then
scale (sx, sy) -- i.e. T * R * S. Returns the given matrix.
```ts
Mat23_setTRS(m: Mat23, x: number, y: number, angle: Degrees, sx: number, sy: number): Mat23
```
**Parameters:**
- `m: Mat23`
- `x: number`
- `y: number`
- `angle: Degrees`
- `sx: number`
- `sy: number`
**Returns:** `Mat23`
