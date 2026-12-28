# Functions

## linearAlgebra

### `Matrix_asColumn`
M as a column vector: a row vector is transposed in place and a column vector
is returned as-is (either way the same object); throws for a matrix that is
neither.
```ts
Matrix_asColumn(m: Matrix): Matrix
```
**Parameters:**
- `m: Matrix`
**Returns:** `Matrix`
