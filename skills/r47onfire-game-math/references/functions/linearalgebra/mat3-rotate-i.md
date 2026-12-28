# Functions

## linearAlgebra

### `Mat3_rotate_i`
Rotates the first two rows of m in place (premultiplying the top-left 2x2
block by [[cos, sin], [-sin, cos]]); angle in radians. Returns m.
```ts
Mat3_rotate_i(m: Mat3, radians: Radians): Mat3
```
**Parameters:**
- `m: Mat3`
- `radians: Radians`
**Returns:** `Mat3`
