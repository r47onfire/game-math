# Functions

## linearAlgebra

### `solveLinear`
Solve A x = rhs for dense row-major A (n x n) into out, by Gaussian
elimination with partial pivoting. A and rhs are mutated (scratch). Returns
false if singular. Shared by SparseMatrix and physics joints.
```ts
solveLinear(a: Float64Array, n: number, rhs: Float64Array, out: Float64Array): boolean
```
**Parameters:**
- `a: Float64Array`
- `n: number`
- `rhs: Float64Array`
- `out: Float64Array`
**Returns:** `boolean`
