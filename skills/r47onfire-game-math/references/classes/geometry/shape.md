# Classes

## geometry/shape

### `Circle`
A filled circle. The constructor stores `center` as given (no clone), so
mutating that Vec2 moves the circle.
*implements `TaggedWithShape`*
```ts
constructor(center: Vec2, radius: number): Circle
```
**Properties:**
- `type: CIRCLE`
- `center: Vec2`
- `radius: number`

### `CompoundShape`
Several shapes acting as one body, like Box2D's multiple fixtures per body.
Parts are in local coordinates; transform places the whole compound in
the world. One compound is one body for physics purposes, and the components
always union together.
*implements `TaggedWithShape`*
```ts
constructor(parts: Shape[], transform: Mat23): CompoundShape
```
**Properties:**
- `type: COMPOUND`
- `parts: Shape[]`
- `transform: Mat23`

### `Ellipse`
A filled, possibly rotated ellipse. The constructor stores `center` as given
(no clone), so mutating that Vec2 moves the ellipse.
*implements `TaggedWithShape`*
```ts
constructor(center: Vec2, radiusX: number, radiusY: number, angle: Degrees): Ellipse
```
**Properties:**
- `type: ELLIPSE`
- `center: Vec2`
- `radiusX: number`
- `radiusY: number`
- `angle: Degrees`

### `Line`
A line segment from `p1` to `p2`. The constructor stores both endpoints as
given (no clone), so mutating them moves the segment.
*implements `TaggedWithShape`*
```ts
constructor(p1: Vec2, p2: Vec2): Line
```
**Properties:**
- `type: LINE`
- `p1: Vec2`
- `p2: Vec2`

### `Point`
A single point shape. The constructor stores `pt` as given (no clone), so
mutating that Vec2 moves the point.
*implements `TaggedWithShape`*
```ts
constructor(pt: Vec2): Point
```
**Properties:**
- `type: POINT`
- `pt: Vec2`

### `Polygon`
A polygon through `pts` in order; the closing edge from the last point back
to the first is implicit. The constructor stores the array and its Vec2s as
given (no clone). Throws if fewer than 3 points are given. Either winding is
accepted; concave polygons are allowed, though some ops assume convexity (see
their docs).
*implements `TaggedWithShape`*
```ts
constructor(pts: Vec2[]): Polygon
```
**Properties:**
- `type: POLYGON`
- `pts: [Vec2, Vec2, Vec2, ...Vec2[]]`

### `Rect`
An axis-aligned rectangle. `pos` is the top-left corner in y-down pixel space
and `size` extends right and down from it; the constructor stores both Vec2s
as given (no clone). `width`/`height` are accessors over size.x/size.y.
*implements `TaggedWithShape`*
```ts
constructor(pos: Vec2, size: Vec2): Rect
```
**Properties:**
- `type: RECTANGLE`
- `pos: Vec2`
- `size: Vec2`
