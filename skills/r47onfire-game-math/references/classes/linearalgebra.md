# Classes

## linearAlgebra

### `Mat2`
```ts
constructor(a: number, b: number, c: number, d: number): Mat2
```
**Properties:**
- `a: number`
- `b: number`
- `c: number`
- `d: number`

### `Mat23`
```ts
constructor(a: number, b: number, c: number, d: number, e: number, f: number): Mat23
```
**Properties:**
- `a: number`
- `b: number`
- `c: number`
- `d: number`
- `e: number`
- `f: number`

### `Mat3`
```ts
constructor(m11: number, m12: number, m13: number, m21: number, m22: number, m23: number, m31: number, m32: number, m33: number): Mat3
```
**Properties:**
- `m11: number`
- `m12: number`
- `m13: number`
- `m21: number`
- `m22: number`
- `m23: number`
- `m31: number`
- `m32: number`
- `m33: number`

### `Mat4`
The values in the array are stored in column-major order so it's easy to send
to WebGL
```ts
constructor(m: array16<number>): Mat4
```
**Properties:**
- `m: array16<number>`

### `Quat`
```ts
constructor(x: number, y: number, z: number, w: number): Quat
```
**Properties:**
- `x: number`
- `y: number`
- `z: number`
- `w: number`

### `Vec2`
```ts
constructor(x: number, y: number): Vec2
```
**Properties:**
- `x: number`
- `y: number`

### `Vec3`
A 3D vector.
```ts
constructor(x: number, y: number, z: number): Vec3
```
**Properties:**
- `x: number`
- `y: number`
- `z: number`

### `Matrix`
```ts
constructor(rows: number, cols: number): Matrix
```
**Properties:**
- `data: Float32Array` — Zero-indexed and stored in row-major order, the element at row `i` and
column `j` is at index `i * cols + j`
- `rows: number`
- `cols: number`

### `SparseMatrix`
Sparse square matrix in dictionary-of-keys form: only nonzero entries are
stored, so stamping a mostly-empty system (circuit MNA with parasitic
internal nodes, say) allocates nothing per zero. Size grows on demand as
entries are added.
```ts
constructor(): SparseMatrix
```
**Properties:**
- `size: number`
**Methods:**
- `clear(): void`
- `add(row: number, col: number, value: number): void` — Add value to entry (row, col), growing size to fit.
- `get(row: number, col: number): number`
- `solve(rhs: Float64Array, out: Float64Array): boolean` — Solve this * x = rhs into out. rhs is mutated (scratch); out must hold at
least size entries. Returns false if singular. Small systems densify into
reused scratch (dense Float64 beats sparse bookkeeping there); larger
ones use sparse elimination with a Markowitz ordering computed once per
sparsity pattern and cached, so repeated solves with the same topology
(circuit Newton iterations) only replay the numeric phase.
