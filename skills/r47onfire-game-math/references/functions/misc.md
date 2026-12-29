# Functions

## misc

### `clamp`
Clamps val into the range between a and b; the bounds may be given in either
order.
```ts
clamp(val: number, a: number, b: number): number
```
**Parameters:**
- `val: number`
- `a: number`
- `b: number`
**Returns:** `number`

### `clampAngle`
Assuming angle is in degrees. Clamps angle to [-180, 180], wrapping properly
when it crosses the boundary.
```ts
clampAngle(degrees: Degrees): Degrees
```
**Parameters:**
- `degrees: Degrees`
**Returns:** `Degrees`

### `lerpNumber`
Linear interpolation from a to b by fraction t (t outside [0, 1]
extrapolates).
```ts
lerpNumber(a: number, b: number, t: number): number
```
**Parameters:**
- `a: number`
- `b: number`
- `t: number`
**Returns:** `number`

### `lerpAngle`
Interpolates from angle a to angle b (both degrees) by fraction t along the
shortest arc; result is in degrees, wrapped to [-180, 180].
```ts
lerpAngle(a: Degrees, b: Degrees, t: number): Degrees
```
**Parameters:**
- `a: Degrees`
- `b: Degrees`
- `t: number`
**Returns:** `Degrees`

### `map`
Linearly remaps v from range [l1, h1] to [l2, h2], extrapolating outside the
input range.
```ts
map(v: number, l1: number, h1: number, l2: number, h2: number): number
```
**Parameters:**
- `v: number`
- `l1: number`
- `h1: number`
- `l2: number`
- `h2: number`
**Returns:** `number`

### `mapClamped`
Like map, but the result is clamped into the range between l2 and h2.
```ts
mapClamped(v: number, l1: number, h1: number, l2: number, h2: number): number
```
**Parameters:**
- `v: number`
- `l1: number`
- `h1: number`
- `l2: number`
- `h2: number`
**Returns:** `number`

### `step`
Like the GLSL function of the same name
```ts
step(edge: number, x: number): 0 | 1
```
**Parameters:**
- `edge: number`
- `x: number`
**Returns:** `0 | 1`

### `smoothstep`
Like the GLSL function of the same name
```ts
smoothstep(edge0: number, edge1: number, x: number): number
```
**Parameters:**
- `edge0: number`
- `edge1: number`
- `x: number`
**Returns:** `number`

### `wave`
Oscillates between lo and hi as t advances: lerp(lo, hi, (periodicFunction(t) + 1)
/ 2). periodicFunction defaults to -cos, so t is in radians and the result
starts at lo; pass a custom lerp for non-number values.
```ts
wave<V>(lo: V, hi: V, t: number, periodicFunction: (t: number) => number, lerp: (a: V, b: V, t: number) => V): V
```
**Parameters:**
- `lo: V`
- `hi: V`
- `t: number`
- `periodicFunction: (t: number) => number` — default: `...`
- `lerp: (a: V, b: V, t: number) => V` — default: `...`
**Returns:** `V`

### `deepEqual`
True if the objects are deeply equal. Ignores prototypes (only checks own
properties).
```ts
deepEqual<T>(a: T, b: T): boolean
```
**Parameters:**
- `a: T`
- `b: T`
**Returns:** `boolean`

### `tsort`
Topological sort of a graph of items and their dependencies. Returns a list
of the objects sorted so that all of the dependencies of an object come
before it, or throws an error if there are circular dependencies.
```ts
tsort<T, U>(objects: T[], getID: (obj: T) => U, getDepended: (obj: T) => U[]): T[]
```
**Parameters:**
- `objects: T[]`
- `getID: (obj: T) => U`
- `getDepended: (obj: T) => U[]`
**Returns:** `T[]`
