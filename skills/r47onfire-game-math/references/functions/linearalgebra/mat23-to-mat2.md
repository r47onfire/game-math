# Functions

## linearAlgebra

### `Mat23_to_Mat2`
New Mat2 holding m's a, b, c, d components, dropping the translation (the
transpose of m's linear part; see Mat23_from_Mat2).
```ts
Mat23_to_Mat2(m: Mat23): Mat2
```
**Parameters:**
- `m: Mat23`
**Returns:** `Mat2`
