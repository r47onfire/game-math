# Functions

## linearAlgebra

### `solveLinearSmall`
Solve A x = rhs for n &lt;= 3 via Cramer's rule into out; false if singular.
Straight-line arithmetic beats Gaussian elimination's loops and pivot search
at this size; use solveLinear for anything larger. A and rhs are
_not_ mutated (unlike solveLinear).
```ts
solveLinearSmall(a: Float64Array, n: number, rhs: Float64Array, out: Float64Array): boolean
```
**Parameters:**
- `a: Float64Array`
- `n: number`
- `rhs: Float64Array`
- `out: Float64Array`
**Returns:** `boolean`
