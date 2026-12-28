# Functions

## misc

### `clamp`
```ts
clamp(val: number, a: number, b: number): number
```
**Parameters:**
- `val: number`
- `a: number`
- `b: number`
**Returns:** `number`

### `clampAngle`
Assuming angle is in degrees
```ts
clampAngle(degrees: number): number
```
**Parameters:**
- `degrees: number`
**Returns:** `number`

### `lerpNumber`
```ts
lerpNumber(a: number, b: number, t: number): number
```
**Parameters:**
- `a: number`
- `b: number`
- `t: number`
**Returns:** `number`

### `lerpAngle`
```ts
lerpAngle(a: number, b: number, t: number): number
```
**Parameters:**
- `a: number`
- `b: number`
- `t: number`
**Returns:** `number`

### `map`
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

### `deg2rad`
```ts
deg2rad(deg: number): number
```
**Parameters:**
- `deg: number`
**Returns:** `number`

### `rad2deg`
```ts
rad2deg(rad: number): number
```
**Parameters:**
- `rad: number`
**Returns:** `number`
