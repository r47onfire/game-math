# Functions

## linearAlgebra

### `Mat4_getSkew`
New Vec2: the skew extracted from m's upper-left 2x2 block, reported on one
axis with the other 0; (0, 0) if that block is zero.
```ts
Mat4_getSkew(m: Mat4): Vec2
```
**Parameters:**
- `m: Mat4`
**Returns:** `Vec2`
