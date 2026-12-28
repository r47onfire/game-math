# Functions

## linearAlgebra

### `Matrix_applyMulti`
Replaces each entry of m with op(m entry, args, row, col), where args holds
the matching entries of rest, in place; 1x1 operands are first smeared to the
common size (mutating them), and argArray, if given, is reused as the args
scratch. Returns m.
```ts
Matrix_applyMulti<A>(m: Matrix, op: (first: number, args: A, row: number, col: number) => number, rest: Matrix[], argArray?: A): Matrix
```
**Parameters:**
- `m: Matrix`
- `op: (first: number, args: A, row: number, col: number) => number`
- `rest: Matrix[]`
- `argArray: A` (optional)
**Returns:** `Matrix`
