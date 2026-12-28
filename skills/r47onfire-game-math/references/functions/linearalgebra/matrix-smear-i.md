# Functions

## linearAlgebra

### `Matrix_smear_i`
Resizes m in place to rows x cols (null keeps the current dimension), filling
entries past the old end with m's previous last entry; returns m.
```ts
Matrix_smear_i(m: Matrix, rows: number | null, cols: number | null): Matrix
```
**Parameters:**
- `m: Matrix`
- `rows: number | null`
- `cols: number | null`
**Returns:** `Matrix`
