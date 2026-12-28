# Functions

## linearAlgebra

### `Mat23_translateSelf`
Translates m in place by (x, y) in m's local (pre-transform) coordinates: m =
m * T(x, y). Returns m.
```ts
Mat23_translateSelf(m: Mat23, x: number, y: number): Mat23
```
**Parameters:**
- `m: Mat23`
- `x: number`
- `y: number`
**Returns:** `Mat23`
