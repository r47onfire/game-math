# Functions

## linearAlgebra

### `Mat4_perspective`
New Mat4: perspective projection for the frustum bounded by
left/right/top/bottom at the near plane, with near/far clip distances and
focus scaling the x/y projection.
```ts
Mat4_perspective(left: number, right: number, top: number, bottom: number, near: number, far: number, focus: number): Mat4
```
**Parameters:**
- `left: number`
- `right: number`
- `top: number`
- `bottom: number`
- `near: number`
- `far: number`
- `focus: number`
**Returns:** `Mat4`
