# Functions

## geometry/shape

### `Ellipse_fromMat2`
Ellipse centered at the origin that the matrix `tr` maps the unit circle
onto. `radiusX` is the semi-major axis (radiusX &gt;= radiusY) and `angle` is
its direction in degrees. Assumes `tr` is invertible.
```ts
Ellipse_fromMat2(tr: Mat2): Ellipse
```
**Parameters:**
- `tr: Mat2`
**Returns:** `Ellipse` — A new Ellipse with a fresh center Vec2.

### `Ellipse_toMat2`
Matrix mapping the unit circle onto `ellipse` (a Circle maps to a uniform
scale by its radius). Translation is not included; the ellipse center is not
part of the result.
```ts
Ellipse_toMat2(ellipse: Circle | Ellipse): Mat2
```
**Parameters:**
- `ellipse: Circle | Ellipse`
**Returns:** `Mat2` — A new Mat2.

### `Line_area`
Area of a line segment: always 0.
```ts
Line_area(): 0
```
**Returns:** `0`

### `Shape_area`
Area of any shape, dispatched on shape.type. See the per-shape variants.
```ts
Shape_area(shape: Shape): number
```
**Parameters:**
- `shape: Shape`
**Returns:** `number`

### `Points_bbox`
Axis-aligned bounding box of the point list `pts`. If `out` is given it is
overwritten in place and returned; otherwise a new Rect is allocated. An
empty list yields an infinite-size box at (+Infinity, +Infinity).
```ts
Points_bbox(pts: Vec2[], out?: Rect): Rect
```
**Parameters:**
- `pts: Vec2[]`
- `out: Rect` (optional)
**Returns:** `Rect`

### `Shape_bbox`
Axis-aligned bounding box of any shape, dispatched on shape.type. If `out` is
given it is overwritten in place and returned; otherwise a new Rect is
allocated.
```ts
Shape_bbox(shape: Shape, out?: Rect): Rect
```
**Parameters:**
- `shape: Shape`
- `out: Rect` (optional)
**Returns:** `Rect`

### `Shape_clone`
Deep copy of any shape, dispatched on shape.type; the result has the same
class as the input and shares no Vec2s, arrays or transforms with it.
```ts
Shape_clone<T>(shape: T): T
```
**Parameters:**
- `shape: T`
**Returns:** `T`

### `closestPointOnSegment`
Closest point on segment p1-p2 to p, written into out. The one segment
projection every closest-point loop shares (polygon edges, manifold
narrowphase), so the clamping/degenerate cases live in one place.
```ts
closestPointOnSegment(p1: Vec2, p2: Vec2, p: Vec2, out: Vec2): Vec2
```
**Parameters:**
- `p1: Vec2`
- `p2: Vec2`
- `p: Vec2`
- `out: Vec2`
**Returns:** `Vec2`

### `closestPointOnPolygon`
Closest point on a polygon outline (point list, edges wrap) to pt, written
into out; edge index and squared distance go into the caller-owned result so
hot loops allocate nothing. Degenerate lists work: 1 point is a point, 2
points a segment (both edges coincide).
```ts
closestPointOnPolygon(pts: Vec2[], pt: Vec2, out: Vec2, result: ClosestPolygonPoint): Vec2
```
**Parameters:**
- `pts: Vec2[]`
- `pt: Vec2`
- `out: Vec2`
- `result: ClosestPolygonPoint`
**Returns:** `Vec2`

### `Point_closestPoint`
The point itself: returns `point.pt` directly (aliased, not a copy), ignoring
the query point.
```ts
Point_closestPoint(point: Point): Vec2
```
**Parameters:**
- `point: Point`
**Returns:** `Vec2`

### `Shape_closestPoint`
Closest point of any shape to `pt`, dispatched on shape.type. The exact
meaning (filled vs outline, aliasing) follows the per-shape variant.
```ts
Shape_closestPoint(shape: Shape, pt: Vec2): Vec2
```
**Parameters:**
- `shape: Shape`
- `pt: Vec2`
**Returns:** `Vec2`

### `lessThan`
`a &lt; b`, or `a &lt;= b` when `orEqualTo` is true. The shared border test for the
contains variants.
```ts
lessThan(a: number, b: number, orEqualTo: boolean): boolean
```
**Parameters:**
- `a: number`
- `b: number`
- `orEqualTo: boolean`
**Returns:** `boolean`

### `Line_contains`
True if `pt` lies exactly on segment `line`, endpoints included. The test is
exact, so near-misses from floating point rounding do not count. There is no
border flag, since the entire line is border.
```ts
Line_contains(line: Line, pt: Vec2): boolean
```
**Parameters:**
- `line: Line`
- `pt: Vec2`
**Returns:** `boolean`

### `Point_contains`
True if `pt` is exactly equal to `point.pt`.
```ts
Point_contains(point: Point, pt: Vec2): boolean
```
**Parameters:**
- `point: Point`
- `pt: Vec2`
**Returns:** `boolean`

### `Polygon_contains`
True if `pt` is inside `polygon` (even-odd ray cast, either winding, concave
allowed). Points exactly on an edge may report either way; there is no border
flag, and a dispatch-level includeBorder argument is ignored.
```ts
Polygon_contains(poly: Polygon, pt: Vec2): boolean
```
**Parameters:**
- `poly: Polygon`
- `pt: Vec2`
**Returns:** `boolean`

### `Shape_contains`
True if `pt` is inside any shape, dispatched on shape.type. `includeBorder`
defaults to true in the variants that support it; Line, Point and Polygon
ignore it.
```ts
Shape_contains(shape: Shape, pt: Vec2, includeBorder?: boolean): boolean
```
**Parameters:**
- `shape: Shape`
- `pt: Vec2`
- `includeBorder: boolean` (optional)
**Returns:** `boolean`

### `Point_random`
A clone of `p.pt`. Takes no rng: the result is always the point itself, as a
new Vec2.
```ts
Point_random(p: Point): Vec2
```
**Parameters:**
- `p: Point`
**Returns:** `Vec2`

### `Shape_random`
Random point in any shape, dispatched on shape.type, as a new Vec2. `rng`
must return values in [0, 1).
```ts
Shape_random(shape: Shape, rng: RandomSource): Vec2
```
**Parameters:**
- `shape: Shape`
- `rng: RandomSource`
**Returns:** `Vec2`

### `Shape_raycast`
Cast the ray segment origin -&gt; origin + direction against any shape,
dispatched on shape.type. Endpoint/border inclusion follows the per-shape
variant.
```ts
Shape_raycast(shape: Shape, origin: Vec2, direction: Vec2): RaycastResult
```
**Parameters:**
- `shape: Shape`
- `origin: Vec2`
- `direction: Vec2`
**Returns:** `RaycastResult` — The hit, or null.

### `raycastGrid`
Walk the ray through a unit grid (cell size 1, cells addressed by integer
floor coordinates) with a DDA, testing each entered cell.
```ts
raycastGrid(origin: Vec2, direction: Vec2, gridPosHit: (gridPos: Vec2) => boolean | RaycastResult, maxDistance: number): RaycastResult
```
**Parameters:**
- `origin: Vec2` — Ray start, in grid/world coordinates.
- `direction: Vec2` — Ray direction; need not be normalized, and its length sets
  the fraction scale.
- `gridPosHit: (gridPos: Vec2) => boolean | RaycastResult` — Called once per entered cell, starting with the origin's
  cell, with a reused Vec2 holding the cell coordinates (copy it to keep it;
  it is mutated as the walk proceeds). Return true to report a hit on that
  cell, a RaycastResult to return it as-is, or a falsy value to keep
  walking.
- `maxDistance: number` — default: `64` — How far along the ray to walk, in world units (not
  fraction). Default 64.
**Returns:** `RaycastResult` — For a `true` callback: the cell entry point, the entry face normal
  (the zero vector for the origin's own cell), fraction = distance /
  |direction| (which can exceed 1), and gridPos set to the hit cell (the same
  reused Vec2). Null if no cell hits within maxDistance.

### `Point_support`
Support point of `p` in any direction: `p.pt` itself, returned directly
(aliased, not a copy). The direction argument is ignored.
```ts
Point_support(p: Point): Vec2
```
**Parameters:**
- `p: Point`
**Returns:** `Vec2`

### `Shape_support`
Support point of any shape in `direction` (the point of the shape farthest
along it), dispatched on shape.type. Aliasing follows the per-shape variant:
Line/Point/Polygon return an existing Vec2, the rest allocate.
```ts
Shape_support(shape: Shape, direction: Vec2): Vec2
```
**Parameters:**
- `shape: Shape`
- `direction: Vec2`
**Returns:** `Vec2`

### `Shape_gjkCenter`
GJK seed point of any shape, dispatched on shape.type. This is an arbitrary
reference point for seeding GJK's initial direction, not a centroid; aliasing
follows the per-shape variant.
```ts
Shape_gjkCenter(shape: Shape): Vec2
```
**Parameters:**
- `shape: Shape`
**Returns:** `Vec2`

### `Rect_collides_Rect`
True if the filled rects overlap. Edges count as colliding when `includeEdge`
is true (the default); when false the overlap must be strict on both axes.
```ts
Rect_collides_Rect(r1: Rect, r2: Rect, includeEdge: boolean): boolean
```
**Parameters:**
- `r1: Rect`
- `r2: Rect`
- `includeEdge: boolean` — default: `true`
**Returns:** `boolean`

### `Shape_collides_Shape`
True if shapes `a` and `b` collide, dispatched on a.type then b.type.
Border/touching rules and approximations follow the per-pair variant, so the
result is not guaranteed symmetric for every pair.
```ts
Shape_collides_Shape(a: Shape, b: Shape): boolean
```
**Parameters:**
- `a: Shape`
- `b: Shape`
**Returns:** `boolean`

### `Shape_transform`
Apply affine transform `tr` to any shape, dispatched on shape.type. The
result's class can differ from the input's (Circle -&gt; Ellipse, Rect -&gt;
Polygon). `out` is reused only when it has the class the variant writes into
(never for Circle/Ellipse); otherwise a new shape is allocated. The input is
not mutated unless it is also passed as `out`.
```ts
Shape_transform(shape: Shape, tr: Mat23, out?: Shape): Shape
```
**Parameters:**
- `shape: Shape`
- `tr: Mat23`
- `out: Shape` (optional)
**Returns:** `Shape`

### `Polygon_cut`
Split `polygon` by the infinite line through `a` and `b` into the part on
each side.
```ts
Polygon_cut(polygon: Polygon, a: Vec2, b: Vec2, srcUv?: Vec2[], dstUv?: [Vec2[], Vec2[]]): [Polygon | null, Polygon | null]
```
**Parameters:**
- `polygon: Polygon` — Polygon to cut; not mutated, and its vertices are shared
  (not cloned) into the results.
- `a: Vec2` — A point on the cut line.
- `b: Vec2` — A second point on the cut line; direction a -&gt; b decides which
  side is which: result[0] is the side where cross(b - a, p - a) &gt; 0 (the
  left side in math orientation, right side on a y-down screen), result[1] is
  the other side, including points exactly on the line.
- `srcUv: Vec2[]` (optional) — Optional per-vertex UVs parallel to polygon.pts.
- `dstUv: [Vec2[], Vec2[]]` (optional) — Optional pair of arrays that receive the UVs for result[0] and
  result[1], appended in vertex order, with cut intersections linearly
  interpolated. Only used when `srcUv` is also given; not cleared first.
**Returns:** `[Polygon | null, Polygon | null]` — [side0, side1]; a side with no vertices is null. Both sides share
  the same intersection Vec2 objects where the cut crosses an edge.

### `Rect_center`
Center point of `rect`, as a new Vec2.
```ts
Rect_center(rect: Rect): Vec2
```
**Parameters:**
- `rect: Rect`
**Returns:** `Vec2`

### `Rect_points`
The four corners of `rect` as new Vec2s, in order: top-left, top-right,
bottom-right, bottom-left (y-down).
```ts
Rect_points(rect: Rect): [Vec2, Vec2, Vec2, Vec2]
```
**Parameters:**
- `rect: Rect`
**Returns:** `[Vec2, Vec2, Vec2, Vec2]`

### `Rect_distToPoint`
Distance from `p` to `rect`; 0 when `p` is inside or on the border.
```ts
Rect_distToPoint(rect: Rect, p: Vec2): number
```
**Parameters:**
- `rect: Rect`
- `p: Vec2`
**Returns:** `number`

### `Rect_sdistToPoint`
Squared distance from `p` to `rect`; 0 when `p` is inside or on the border.
```ts
Rect_sdistToPoint(rect: Rect, p: Vec2): number
```
**Parameters:**
- `rect: Rect`
- `p: Vec2`
**Returns:** `number`

### `Rect_fromPoints`
Smallest axis-aligned Rect spanning opposite corners `p1` and `p2`, in any
order. Allocates fresh Vec2s; the inputs are not stored.
```ts
Rect_fromPoints(p1: Vec2, p2: Vec2): Rect
```
**Parameters:**
- `p1: Vec2`
- `p2: Vec2`
**Returns:** `Rect`
