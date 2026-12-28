# Functions

## geometry

### `convexHull`
Graham scan to calculate the convex hull of a polygon
```ts
convexHull(points: Vec2[]): Vec2[]
```
**Parameters:**
- `points: Vec2[]`
**Returns:** `Vec2[]`

### `decomposeConvex`
Decompose a (possibly concave) polygon into convex pieces, as arrays of
vertex indices into `pts`. Hertel-Mehlhorn: triangulate, then greedily merge
adjacent pieces across a diagonal whenever the union stays convex. Produces
far fewer, larger pieces than the raw triangulation, which is what collision
wants (drawing wants the triangles). Not optimal, but within 4x of optimal
piece count.
```ts
decomposeConvex(pts: Vec2[]): number[][]
```
**Parameters:**
- `pts: Vec2[]`
**Returns:** `number[][]`

### `traceRegion`
```ts
traceRegion(width: number, height: number, isInRegion: (x: number, y: number) => boolean): Vec2[]
```
**Parameters:**
- `width: number`
- `height: number`
- `isInRegion: (x: number, y: number) => boolean`
**Returns:** `Vec2[]`

### `simplifyClosed`
```ts
simplifyClosed(points: Vec2[], epsilon: number): Vec2[]
```
**Parameters:**
- `points: Vec2[]`
- `epsilon: number`
**Returns:** `Vec2[]`

### `createRegularPolygon`
```ts
createRegularPolygon(radius: number, sides: number, startAngle: number): Vec2[]
```
**Parameters:**
- `radius: number`
- `sides: number`
- `startAngle: number` — default: `0`
**Returns:** `Vec2[]`

### `createStarPolygon`
```ts
createStarPolygon(radius1: number, radius2: number, sides: number, startAngle: number): Vec2[]
```
**Parameters:**
- `radius1: number`
- `radius2: number`
- `sides: number`
- `startAngle: number` — default: `0`
**Returns:** `Vec2[]`

### `createCogPolygon`
```ts
createCogPolygon(radius1: number, radius2: number, sides: number, startAngle: number): Vec2[]
```
**Parameters:**
- `radius1: number`
- `radius2: number`
- `sides: number`
- `startAngle: number` — default: `0`
**Returns:** `Vec2[]`

### `Quad_scale`
```ts
Quad_scale(q: Quad, other: Quad): Quad
```
**Parameters:**
- `q: Quad`
- `other: Quad`
**Returns:** `Quad`

### `Quad_pos`
```ts
Quad_pos(q: Quad): Vec2
```
**Parameters:**
- `q: Quad`
**Returns:** `Vec2`

### `Quad_clone`
```ts
Quad_clone(q: Quad): Quad
```
**Parameters:**
- `q: Quad`
**Returns:** `Quad`

### `Quad_equals`
```ts
Quad_equals(q: Quad, other: Quad): boolean
```
**Parameters:**
- `q: Quad`
- `other: Quad`
**Returns:** `boolean`

### `triangulate`
Returns the indices of the polygon decomposition into triangles. result is
always a multiple of 3 length. triangles many not necessarily be the same
winding. Pass `out` to reuse an array instead of allocating a new one (it is
cleared first); the returned array is `out` when given.
```ts
triangulate(pts: Vec2[], out: number[]): number[]
```
**Parameters:**
- `pts: Vec2[]`
- `out: number[]` — default: `[]`
**Returns:** `number[]`

### `ensureCounterclockwiseWindingIndicesInplace`
```ts
ensureCounterclockwiseWindingIndicesInplace(pts: Vec2[], indices: number[]): void
```
**Parameters:**
- `pts: Vec2[]`
- `indices: number[]`

### `orient`
- Positive if counter clockwise
- Negative if clockwise
- Zero if colinear
```ts
orient(a: Vec2, b: Vec2, c: Vec2): number
```
**Parameters:**
- `a: Vec2`
- `b: Vec2`
- `c: Vec2`
**Returns:** `number`

### `isConvex`
```ts
isConvex(pts: Vec2[]): boolean
```
**Parameters:**
- `pts: Vec2[]`
**Returns:** `boolean`
