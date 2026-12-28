# Functions

## linearAlgebra

### `Quat_sphericalLerp`
New Quat: spherical interpolation (slerp) from q to other by fraction t;
near-parallel inputs fall back to their midpoint average, and identical or
opposite inputs give a clone of q.
```ts
Quat_sphericalLerp(q: Quat, other: Quat, t: number): Quat
```
**Parameters:**
- `q: Quat`
- `other: Quat`
- `t: number`
**Returns:** `Quat`
