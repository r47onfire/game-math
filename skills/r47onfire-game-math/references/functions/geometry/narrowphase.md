# Functions

## geometry/narrowphase

### `gjkIntersects`
Returns true if the shapes collide
```ts
gjkIntersects(shapeA: Shape, shapeB: Shape): boolean
```
**Parameters:**
- `shapeA: Shape` — The first shape to test
- `shapeB: Shape` — The second shape to test
**Returns:** `boolean` — True if the shapes collide

### `gjkIntersection`
```ts
gjkIntersection(shapeA: Shape, shapeB: Shape): Vec2 | null
```
**Parameters:**
- `shapeA: Shape` — The first shape to test
- `shapeB: Shape` — The second shape to test
**Returns:** `Vec2 | null` — The displacement vector that one shape needs to be moved to resolve
  the collision, or null if they aren't colliding

### `collideToManifold`
The contact manifold between two shapes in world coordinates, or null if they
aren't touching. Supports every shape type: polygonal
(Polygon/Rect/Line/Point, concave included via triangulation), smooth
(Ellipse/Circle), and Compound.

With `margin &gt; 0`, separated shapes whose gap is within the margin also
return a manifold, with positive separation: speculative collision, for
proximity forces (adhesion, electrostatic attraction) that need the normal
and gap before contact. The default is 0 margin, so no speculative
collisions.
```ts
collideToManifold(a: Shape, b: Shape, margin: number): Manifold | null
```
**Parameters:**
- `a: Shape`
- `b: Shape`
- `margin: number` — default: `0`
**Returns:** `Manifold | null`

### `cached_collideToManifold`
Warm-starting cache helper: remembers the last manifold for a pair of shape
ids and carries each point's impulse over to the matching point (same
feature-pair id) next frame.
```ts
cached_collideToManifold(cache: Map<number, Manifold>, idA: number, a: Shape, idB: number, b: Shape, margin: number): Manifold | null
```
**Parameters:**
- `cache: Map<number, Manifold>`
- `idA: number`
- `a: Shape`
- `idB: number`
- `b: Shape`
- `margin: number` — default: `0`
**Returns:** `Manifold | null`

### `satShapeIntersection`
SAT intersection test for arbitrary shapes. Polygons are used as-is; every
other shape (including Rect, exactly) is replaced by its axis-aligned
bounding box, so circles/ellipses/lines/compounds are tested as their AABB,
not their true outline.
```ts
satShapeIntersection(shape1: Shape, shape2: Shape): SatResult | null
```
**Parameters:**
- `shape1: Shape`
- `shape2: Shape`
**Returns:** `SatResult | null` — The SatResult for the (possibly approximated) polygons, or null if
  they do not overlap. See sat.

### `sat`
Separating-axis test for two convex polygons (concave input can report false
intersections, since only edge axes of the given vertices are tested).
```ts
sat(p1: Polygon, p2: Polygon): SatResult | null
```
**Parameters:**
- `p1: Polygon` — First polygon.
- `p2: Polygon` — Second polygon.
**Returns:** `SatResult | null` — Null if a separating axis exists, including when the polygons merely
  touch (zero overlap). Otherwise the minimum translation that separates p1
  from p2, as a SatResult.
