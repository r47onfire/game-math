# Functions

## linearAlgebra

### `Matrix_cut`
Copies the clipboard-sized block of source whose top-left corner is (top,
left) into clipboard, mutating clipboard; throws if that block does not fit
in source.
```ts
Matrix_cut(clipboard: Matrix, top: number, left: number, source: Matrix): void
```
**Parameters:**
- `clipboard: Matrix`
- `top: number`
- `left: number`
- `source: Matrix`
