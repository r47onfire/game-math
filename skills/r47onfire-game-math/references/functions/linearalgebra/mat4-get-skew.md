# Functions

## linearAlgebra

### `Mat4_getSkew`
New Vec2: the skew extracted from m's upper-left 2x2 block, in radians (plain
Vec2 components, which cannot carry the Radians brand; note Mat23_getSkew
reports degrees), reported on one axis with the other 0; (0, 0) if that block
is zero.
```ts
Mat4_getSkew(m: Mat4): Vec2
```
**Parameters:**
- `m: Mat4`
**Returns:** `Vec2`
