# Functions

## linearAlgebra

### `Mat23_getScale`
New Vec2: the scale extracted from m's linear part (the y scale carries the
sign of the determinant); (0, 0) if m is singular.
```ts
Mat23_getScale(m: Mat23): Vec2
```
**Parameters:**
- `m: Mat23`
**Returns:** `Vec2`
