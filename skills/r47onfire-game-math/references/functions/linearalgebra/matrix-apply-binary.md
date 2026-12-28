# Functions

## linearAlgebra

### `Matrix_applyBinary`
Replaces each entry of m with op(m entry, right entry, row, col), in place; a
1x1 operand is first smeared to the other's size (mutating it). Returns m.
```ts
Matrix_applyBinary(m: Matrix, op: (x: number, y: number, row: number, col: number) => number, right: Matrix): Matrix
```
**Parameters:**
- `m: Matrix`
- `op: (x: number, y: number, row: number, col: number) => number`
- `right: Matrix`
**Returns:** `Matrix`
