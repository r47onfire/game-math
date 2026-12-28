# Functions

## geometry/shape

### `Ellipse_fromMat2`
```ts
Ellipse_fromMat2(tr: Mat2): Ellipse
```
**Parameters:**
- `tr: Mat2`
**Returns:** `Ellipse`

### `Ellipse_toMat2`
```ts
Ellipse_toMat2(ellipse: Circle | Ellipse): Mat2
```
**Parameters:**
- `ellipse: Circle | Ellipse`
**Returns:** `Mat2`

### `Line_area`
```ts
Line_area(): 0
```
**Returns:** `0`

### `Shape_area`
```ts
Shape_area(shape: Shape): number
```
**Parameters:**
- `shape: Shape`
**Returns:** `number`

### `Points_bbox`
```ts
Points_bbox(pts: Vec2[], out?: Rect): Rect
```
**Parameters:**
- `pts: Vec2[]`
- `out: Rect` (optional)
**Returns:** `Rect`

### `Shape_bbox`
```ts
Shape_bbox(shape: Shape, out?: Rect): Rect
```
**Parameters:**
- `shape: Shape`
- `out: Rect` (optional)
**Returns:** `Rect`

### `Shape_clone`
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
```ts
Point_closestPoint(point: Point): Vec2
```
**Parameters:**
- `point: Point`
**Returns:** `Vec2`

### `Shape_closestPoint`
```ts
Shape_closestPoint(shape: Shape, pt: Vec2): Vec2
```
**Parameters:**
- `shape: Shape`
- `pt: Vec2`
**Returns:** `Vec2`

### `lessThan`
```ts
lessThan(a: number, b: number, orEqualTo: boolean): boolean
```
**Parameters:**
- `a: number`
- `b: number`
- `orEqualTo: boolean`
**Returns:** `boolean`

### `Line_contains`
```ts
Line_contains(line: Line, pt: Vec2): boolean
```
**Parameters:**
- `line: Line`
- `pt: Vec2`
**Returns:** `boolean`

### `Point_contains`
```ts
Point_contains(point: Point, pt: Vec2): boolean
```
**Parameters:**
- `point: Point`
- `pt: Vec2`
**Returns:** `boolean`

### `Polygon_contains`
```ts
Polygon_contains(poly: Polygon, pt: Vec2): boolean
```
**Parameters:**
- `poly: Polygon`
- `pt: Vec2`
**Returns:** `boolean`

### `Shape_contains`
```ts
Shape_contains(shape: Shape, pt: Vec2, includeBorder?: boolean): boolean
```
**Parameters:**
- `shape: Shape`
- `pt: Vec2`
- `includeBorder: boolean` (optional)
**Returns:** `boolean`

### `Point_random`
```ts
Point_random(p: Point): Vec2
```
**Parameters:**
- `p: Point`
**Returns:** `Vec2`

### `Shape_random`
```ts
Shape_random(shape: Shape, rng: RandomSource): Vec2
```
**Parameters:**
- `shape: Shape`
- `rng: RandomSource`
**Returns:** `Vec2`

### `Shape_raycast`
```ts
Shape_raycast(shape: Shape, origin: Vec2, direction: Vec2): RaycastResult
```
**Parameters:**
- `shape: Shape`
- `origin: Vec2`
- `direction: Vec2`
**Returns:** `RaycastResult`

### `raycastGrid`
```ts
raycastGrid(origin: Vec2, direction: Vec2, gridPosHit: (gridPos: Vec2) => boolean | RaycastResult, maxDistance: number): RaycastResult
```
**Parameters:**
- `origin: Vec2`
- `direction: Vec2`
- `gridPosHit: (gridPos: Vec2) => boolean | RaycastResult`
- `maxDistance: number` — default: `64`
**Returns:** `RaycastResult`

### `Point_support`
```ts
Point_support(p: Point): Vec2
```
**Parameters:**
- `p: Point`
**Returns:** `Vec2`

### `Shape_support`
```ts
Shape_support(shape: Shape, direction: Vec2): Vec2
```
**Parameters:**
- `shape: Shape`
- `direction: Vec2`
**Returns:** `Vec2`

### `Shape_gjkCenter`
```ts
Shape_gjkCenter(shape: Shape): Vec2
```
**Parameters:**
- `shape: Shape`
**Returns:** `Vec2`

### `Rect_collides_Rect`
```ts
Rect_collides_Rect(r1: Rect, r2: Rect, includeEdge: boolean): boolean
```
**Parameters:**
- `r1: Rect`
- `r2: Rect`
- `includeEdge: boolean` — default: `true`
**Returns:** `boolean`

### `Shape_collides_Shape`
```ts
Shape_collides_Shape(a: Shape, b: Shape): boolean
```
**Parameters:**
- `a: Shape`
- `b: Shape`
**Returns:** `boolean`

### `Shape_transform`
```ts
Shape_transform(shape: Shape, tr: Mat23, out?: Shape): Shape
```
**Parameters:**
- `shape: Shape`
- `tr: Mat23`
- `out: Shape` (optional)
**Returns:** `Shape`

### `Polygon_cut`
```ts
Polygon_cut(polygon: Polygon, a: Vec2, b: Vec2, srcUv?: Vec2[], dstUv?: [Vec2[], Vec2[]]): [Polygon | null, Polygon | null]
```
**Parameters:**
- `polygon: Polygon`
- `a: Vec2`
- `b: Vec2`
- `srcUv: Vec2[]` (optional)
- `dstUv: [Vec2[], Vec2[]]` (optional)
**Returns:** `[Polygon | null, Polygon | null]`

### `Rect_center`
```ts
Rect_center(rect: Rect): Vec2
```
**Parameters:**
- `rect: Rect`
**Returns:** `Vec2`

### `Rect_points`
```ts
Rect_points(rect: Rect): [Vec2, Vec2, Vec2, Vec2]
```
**Parameters:**
- `rect: Rect`
**Returns:** `[Vec2, Vec2, Vec2, Vec2]`

### `Rect_distToPoint`
```ts
Rect_distToPoint(rect: Rect, p: Vec2): number
```
**Parameters:**
- `rect: Rect`
- `p: Vec2`
**Returns:** `number`

### `Rect_sdistToPoint`
```ts
Rect_sdistToPoint(rect: Rect, p: Vec2): number
```
**Parameters:**
- `rect: Rect`
- `p: Vec2`
**Returns:** `number`

### `Rect_fromPoints`
```ts
Rect_fromPoints(p1: Vec2, p2: Vec2): Rect
```
**Parameters:**
- `p1: Vec2`
- `p2: Vec2`
**Returns:** `Rect`
