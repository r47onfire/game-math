# Functions

## linearAlgebra

### `Mat23_transformVector_m`
Transforms direction (x, y) by m's linear part only (no translation) into
out, mutating out; returns out.
```ts
Mat23_transformVector_m(m: Mat23, x: number, y: number, out: Vec2): Vec2
```
**Parameters:**
- `m: Mat23`
- `x: number`
- `y: number`
- `out: Vec2`
**Returns:** `Vec2`
