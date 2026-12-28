# Functions

## linearAlgebra

### `Mat23_getSkew`
New Vec2: the skew extracted from m's linear part, in degrees (plain Vec2
components, which cannot carry the Degrees brand), reported on one axis with
the other 0; (0, 0) for a zero linear part.
```ts
Mat23_getSkew(m: Mat23): Vec2
```
**Parameters:**
- `m: Mat23`
**Returns:** `Vec2`
