# Functions

## linearAlgebra

### `Mat4_getScale`
New Vec2: the 2D scale extracted from m's upper-left 2x2 block (the y scale
carries the sign of its determinant); (0, 0) if that block is zero.
```ts
Mat4_getScale(m: Mat4): Vec2
```
**Parameters:**
- `m: Mat4`
**Returns:** `Vec2`
