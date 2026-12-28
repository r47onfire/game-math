# Functions

## linearAlgebra

### `Mat2_eigenvalues`
The eigenvalues of m as [larger, smaller]; the discriminant is clamped at 0,
so a matrix with complex eigenvalues yields its real part twice.
```ts
Mat2_eigenvalues(m_: Mat2): [number, number]
```
**Parameters:**
- `m_: Mat2`
**Returns:** `[number, number]`
