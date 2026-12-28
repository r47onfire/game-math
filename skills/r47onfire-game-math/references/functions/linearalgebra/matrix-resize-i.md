# Functions

## linearAlgebra

### `Matrix_resize_i`
Resizes m to rows x cols in place, entries keep their flat row-major
positions and the backing array only ever grows (freshly allocated space is
zero). Throws if either dimension is below 1. Returns m.
```ts
Matrix_resize_i(m: Matrix, rows: number, cols: number): Matrix
```
**Parameters:**
- `m: Matrix`
- `rows: number`
- `cols: number`
**Returns:** `Matrix`
