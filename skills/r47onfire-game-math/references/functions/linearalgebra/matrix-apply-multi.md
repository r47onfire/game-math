# Functions

## linearAlgebra

### `Matrix_applyMulti`
```ts
Matrix_applyMulti<A>(m: Matrix, op: (first: number, args: A, row: number, col: number) => number, rest: Matrix[], argArray?: A): Matrix
```
**Parameters:**
- `m: Matrix`
- `op: (first: number, args: A, row: number, col: number) => number`
- `rest: Matrix[]`
- `argArray: A` (optional)
**Returns:** `Matrix`
