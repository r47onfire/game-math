# Functions

## linearAlgebra

### `Mat2_eigenvectors`
Unnormalized eigenvectors [v1, v2] for eigenvalues e1 and e2 of m (as from
Mat2_eigenvalues); for a diagonal m these are the frozen V2_RIGHT/V2_DOWN
axis vectors, in eigenvalue order.
```ts
Mat2_eigenvectors(m: Mat2, e1: number, e2: number): [Vec2, Vec2]
```
**Parameters:**
- `m: Mat2`
- `e1: number`
- `e2: number`
**Returns:** `[Vec2, Vec2]`
