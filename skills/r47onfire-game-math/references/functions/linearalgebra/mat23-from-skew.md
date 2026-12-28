# Functions

## linearAlgebra

### `Mat23_fromSkew`
New Mat23: skew by angles s.x and s.y in radians (entries tan(s.x) and
tan(s.y)), with no translation; the components are plain numbers because Vec2
components cannot carry the Radians brand. Note Mat23_skewSelf takes degrees
instead.
```ts
Mat23_fromSkew(s: Vec2): Mat23
```
**Parameters:**
- `s: Vec2`
**Returns:** `Mat23`
