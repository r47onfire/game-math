# Functions

## linearAlgebra

### `Mat23_fromSkew`
New Mat23: skew by angles s.x and s.y in radians (entries tan(s.x) and
tan(s.y)), with no translation. Note Mat23_skewSelf takes degrees instead.
```ts
Mat23_fromSkew(s: Vec2): Mat23
```
**Parameters:**
- `s: Vec2`
**Returns:** `Mat23`
