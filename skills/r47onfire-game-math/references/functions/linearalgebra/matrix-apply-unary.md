# Functions

## linearAlgebra

### `Matrix_applyUnary`
Replaces each entry of m with op(entry, row, col), in place; returns m.
```ts
Matrix_applyUnary(m: Matrix, op: (x: number, row: number, col: number) => number): Matrix
```
**Parameters:**
- `m: Matrix`
- `op: (x: number, row: number, col: number) => number`
**Returns:** `Matrix`
