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
Trace the boundary of one connected region of a pixel grid by
Moore-neighborhood walking (8-connected, so diagonal contact connects).
```ts
traceRegion(width: number, height: number, isInRegion: (x: number, y: number) => boolean): Vec2[]
```
**Parameters:**
- `width: number` — Grid width in pixels; x ranges over [0, width).
- `height: number` — Grid height in pixels; y ranges over [0, height), y-down.
- `isInRegion: (x: number, y: number) => boolean` — Membership test for pixel (x, y). Only called with
  in-bounds coordinates.
**Returns:** `Vec2[]` — The boundary pixels of the region containing the first in-region
  pixel in row-major scan order, as new Vec2s of integer pixel coordinates in
  walk order; other disconnected regions are ignored. The start pixel is not
  repeated at the end (an isolated single pixel is returned twice). Empty if
  no pixel is in the region. The result is a pixel staircase, not a smoothed
  outline; see simplifyClosed.

### `simplifyClosed`
Simplify a closed polygon outline with the Ramer-Douglas-Peucker algorithm:
points whose perpendicular distance from the simplified outline stays within
`epsilon` are dropped.
```ts
simplifyClosed(points: Vec2[], epsilon: number): Vec2[]
```
**Parameters:**
- `points: Vec2[]` — Outline vertices, with or without a repeated closing point (a
  last point within 1e-3 of the first is treated as the closing duplicate and
  stripped). Not mutated.
- `epsilon: number` — Maximum allowed deviation, in the same units as the points.
**Returns:** `Vec2[]` — A new array reusing the input Vec2 objects (not clones), always
  closed by appending the first point again at the end (the same Vec2
  object). Expects a non-empty outline.

### `createRegularPolygon`
Vertices of a regular polygon centered on the origin, in order around it.
```ts
createRegularPolygon(radius: number, sides: number, startAngle: Degrees): Vec2[]
```
**Parameters:**
- `radius: number` — Distance from the origin to each vertex.
- `sides: number` — Number of vertices.
- `startAngle: Degrees` — default: `...` — Angle of the first vertex, in degrees, measured from the
  +x axis toward +y (clockwise on a y-down screen). Default 0.
**Returns:** `Vec2[]` — `sides` new Vec2s; the closing edge back to the first vertex is
  implicit.

### `createStarPolygon`
Star outline points centered on the origin: the origin first, then `sides +
1` points stepping by 360 / sides degrees, alternating between `radius1`
(even steps) and `radius2` (odd steps).
```ts
createStarPolygon(radius1: number, radius2: number, sides: number, startAngle: Degrees): Vec2[]
```
**Parameters:**
- `radius1: number`
- `radius2: number`
- `sides: number`
- `startAngle: Degrees` — default: `...` — Angle of the first stepped point, in degrees, measured
  from the +x axis toward +y (clockwise on a y-down screen). Default 0.
**Returns:** `Vec2[]` — New Vec2s, starting with a fresh Vec2 at the origin.

### `createCogPolygon`
Cog/gear outline points centered on the origin: the origin first, then `sides +
1` points stepping by 360 / sides degrees, with the radius switching between
`radius1` and `radius2` every two steps. The start is offset by -1/3 step so
a tooth is centered on the +x axis when `startAngle` is 0.
```ts
createCogPolygon(radius1: number, radius2: number, sides: number, startAngle: Degrees): Vec2[]
```
**Parameters:**
- `radius1: number`
- `radius2: number`
- `sides: number`
- `startAngle: Degrees` — default: `...` — Rotation of the whole cog, in degrees, measured from the
  +x axis toward +y (clockwise on a y-down screen). Default 0.
**Returns:** `Vec2[]` — New Vec2s, starting with a fresh Vec2 at the origin.

### `Quad_scale`
Map `other`, given in `q`'s local unit space, into the parent space `q` sits
in: the result's corner is q's corner plus other.x/other.y scaled by q's
size, and its size is the componentwise product. Neither input is mutated.
```ts
Quad_scale(q: Quad, other: Quad): Quad
```
**Parameters:**
- `q: Quad`
- `other: Quad`
**Returns:** `Quad` — A new Quad.

### `Quad_pos`
Corner of `q` as a new Vec2(q.x, q.y).
```ts
Quad_pos(q: Quad): Vec2
```
**Parameters:**
- `q: Quad`
**Returns:** `Vec2`

### `Quad_clone`
Independent copy of `q` with the same x, y, w, h.
```ts
Quad_clone(q: Quad): Quad
```
**Parameters:**
- `q: Quad`
**Returns:** `Quad`

### `Quad_equals`
True if `q` and `other` have exactly equal x, y, w and h.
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
Fix triangle winding in place: `indices` is a flat triangle list (three
indices into `pts` per triangle, as triangulate returns), and for each
triangle that is not counterclockwise in math orientation (orient &gt; 0, which
appears clockwise on a y-down screen) the second and third indices are
swapped. `pts` is only read; `indices` is mutated and nothing is returned. A
trailing partial triple is not handled.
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
True if the polygon `pts` (closing edge implicit) turns the same way at every
corner; collinear corners do not break convexity. Fewer than 3 points is
false. Either winding counts as convex. (If the last corner is collinear the
reference winding is 0 and the result is always true.)
```ts
isConvex(pts: Vec2[]): boolean
```
**Parameters:**
- `pts: Vec2[]`
**Returns:** `boolean`
