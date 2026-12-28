# Functions

## linearAlgebra

### `Mat23_inverse`
The inverse of m, cached per matrix: repeat calls return the same object
until a mutating Mat23_*Self/setIdentity/mul_i call discards the cache
(writing m's fields directly do not). A singular m gives Infinity/NaN
entries.
```ts
Mat23_inverse(m: Mat23): Mat23
```
**Parameters:**
- `m: Mat23`
**Returns:** `Mat23`
