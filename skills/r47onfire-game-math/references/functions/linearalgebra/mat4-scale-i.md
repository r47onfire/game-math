# Functions

## linearAlgebra

### `Mat4_scale_i`
Scales m in place by (p.x, p.y, 1) in m's local coordinates: m = m * S(p).
Returns m.
```ts
Mat4_scale_i(m: Mat4, p: Vec2): Mat4
```
**Parameters:**
- `m: Mat4`
- `p: Vec2`
**Returns:** `Mat4`
