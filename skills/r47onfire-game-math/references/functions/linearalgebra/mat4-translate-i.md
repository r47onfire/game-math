# Functions

## linearAlgebra

### `Mat4_translate_i`
Translates m in place by (p.x, p.y, 0) in m's local coordinates: m = m *
T(p). Returns m.
```ts
Mat4_translate_i(m: Mat4, p: Vec2): Mat4
```
**Parameters:**
- `m: Mat4`
- `p: Vec2`
**Returns:** `Mat4`
