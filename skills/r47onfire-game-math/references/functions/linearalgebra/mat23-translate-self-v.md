# Functions

## linearAlgebra

### `Mat23_translateSelfV`
Translates m in place by t in m's local (pre-transform) coordinates: m = m *
T(t). Returns m.
```ts
Mat23_translateSelfV(m: Mat23, t: Vec2): Mat23
```
**Parameters:**
- `m: Mat23`
- `t: Vec2`
**Returns:** `Mat23`
