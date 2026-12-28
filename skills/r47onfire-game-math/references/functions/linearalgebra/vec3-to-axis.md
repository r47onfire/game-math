# Functions

## linearAlgebra

### `Vec3_toAxis`
The frozen axis constant (V3_LEFT/RIGHT/UP/DOWN/FORWARD/BACK) closest to v's
direction; ties prefer x, then y, so the zero vector gives V3_RIGHT.
```ts
Vec3_toAxis(v: Vec3): Vec3
```
**Parameters:**
- `v: Vec3`
**Returns:** `Vec3`
