# Functions

## linearAlgebra

### `Mat23_copyFrom`
Copies m's components into self, mutating self (and carrying over m's cached
inverse, if any); returns self.
```ts
Mat23_copyFrom(self: Mat23, m: Mat23): Mat23
```
**Parameters:**
- `self: Mat23`
- `m: Mat23`
**Returns:** `Mat23`
