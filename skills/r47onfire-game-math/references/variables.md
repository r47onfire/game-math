# Variables & Constants

## circuits

### `GROUND`
Ground node name, held at 0 volts. Node 0 by convention.
```ts
const GROUND: 0
```

## color

### `COLOR_RED`
Frozen red (255, 0, 0).
```ts
const COLOR_RED: Readonly<Color>
```

### `COLOR_GREEN`
Frozen green (0, 255, 0).
```ts
const COLOR_GREEN: Readonly<Color>
```

### `COLOR_BLUE`
Frozen blue (0, 0, 255).
```ts
const COLOR_BLUE: Readonly<Color>
```

### `COLOR_YELLOW`
Frozen yellow (255, 255, 0).
```ts
const COLOR_YELLOW: Readonly<Color>
```

### `COLOR_MAGENTA`
Frozen magenta (255, 0, 255).
```ts
const COLOR_MAGENTA: Readonly<Color>
```

### `COLOR_CYAN`
Frozen cyan (0, 255, 255).
```ts
const COLOR_CYAN: Readonly<Color>
```

### `COLOR_WHITE`
Frozen white (255, 255, 255).
```ts
const COLOR_WHITE: Readonly<Color>
```

### `COLOR_BLACK`
Frozen black (0, 0, 0).
```ts
const COLOR_BLACK: Readonly<Color>
```

### `BLACK`
Frozen black (0, 0, 0).
```ts
const BLACK: Readonly<Color>
```

### `WHITE`
Frozen white (255, 255, 255).
```ts
const WHITE: Readonly<Color>
```

### `RED`
Frozen red (255, 0, 0).
```ts
const RED: Readonly<Color>
```

### `GREEN`
Frozen green (0, 255, 0).
```ts
const GREEN: Readonly<Color>
```

### `BLUE`
Frozen blue (0, 0, 255).
```ts
const BLUE: Readonly<Color>
```

### `CYAN`
Frozen cyan (0, 255, 255).
```ts
const CYAN: Readonly<Color>
```

### `MAGENTA`
Frozen magenta (255, 0, 255).
```ts
const MAGENTA: Readonly<Color>
```

### `YELLOW`
Frozen yellow (255, 255, 0).
```ts
const YELLOW: Readonly<Color>
```

## common

### `sin`
```ts
const sin: { (x: number): number; (angle: Radians): number }
```

### `cos`
```ts
const cos: { (x: number): number; (angle: Radians): number }
```

### `tan`
```ts
const tan: { (x: number): number; (angle: Radians): number }
```

### `PI`
The constant pi (Math.PI).
```ts
const PI: Radians
```

### `TAU`
A full turn in radians: 2 * PI.
```ts
const TAU: Radians
```

### `HALF_PI`
A quarter turn in radians: PI / 2.
```ts
const HALF_PI: Radians
```

### `atan2`
```ts
const atan2: { (y: number, x: number): number; (y: number, x: number): Radians }
```

### `asin`
```ts
const asin: { (x: number): number; (value: number): Radians }
```

### `acos`
```ts
const acos: { (x: number): number; (value: number): Radians }
```

### `atan`
```ts
const atan: { (x: number): number; (value: number): Radians }
```

## dsa/sort

### `compareNumbers`
Comparator ordering numbers ascending (a - b).
```ts
const compareNumbers: Comparator<number>
```

## events

### `STOP_EVENT`
Return this from an event handler to unsubscribe that handler after it runs.
```ts
const STOP_EVENT: typeof STOP_EVENT
```

## geometry

### `Quad_UNIT`
The unit quad (0, 0, 1, 1).
```ts
const Quad_UNIT: Readonly<Quad>
```

## geometry/shape

### `Circle_UNIT_DISC`
Shared unit circle at the origin.
```ts
const Circle_UNIT_DISC: Readonly<Circle>
```

### `Circle_area`
Area of `circle`: PI * radius^2.
```ts
const Circle_area: AreaDispatchTable[CIRCLE]
```

### `Ellipse_area`
Area of `ellipse`: PI * radiusX * radiusY (rotation does not matter).
```ts
const Ellipse_area: AreaDispatchTable[ELLIPSE]
```

### `Point_area`
Area of a point: always 0. Same function as Line_area.
```ts
const Point_area: () => 0
```

### `Polygon_area`
Area enclosed by `polygon` (shoelace formula, absolute value, so either
winding works). For a self-intersecting polygon this is the net signed area
magnitude, not the covered area.
```ts
const Polygon_area: AreaDispatchTable[POLYGON]
```

### `Rect_area`
Area of `rect`: width * height (signed if a size component is negative).
```ts
const Rect_area: AreaDispatchTable[RECTANGLE]
```

### `Compound_area`
Sum of the areas of `compound`'s parts after applying its transform, so
transform scale counts. Overlapping parts are double-counted.
```ts
const Compound_area: AreaDispatchTable[COMPOUND]
```

### `Circle_bbox`
Axis-aligned bounding box of `circle`. If `out` is given it is overwritten in
place and returned; otherwise a new Rect is allocated.
```ts
const Circle_bbox: BboxDispatchTable[CIRCLE]
```

### `Ellipse_bbox`
Axis-aligned bounding box of the (possibly rotated) `ellipse`. If `out` is
given it is overwritten in place and returned; otherwise a new Rect is
allocated.
```ts
const Ellipse_bbox: BboxDispatchTable[ELLIPSE]
```

### `Line_bbox`
Axis-aligned bounding box of segment `line` (zero width or height for a
vertical/horizontal segment). If `out` is given it is overwritten in place
and returned; otherwise a new Rect is allocated.
```ts
const Line_bbox: BboxDispatchTable[LINE]
```

### `Point_bbox`
Zero-size bounding box at `point`. If `out` is given it is overwritten in
place and returned; otherwise a new Rect is allocated.
```ts
const Point_bbox: BboxDispatchTable[POINT]
```

### `Polygon_bbox`
Axis-aligned bounding box of `polygon`'s vertices. If `out` is given it is
overwritten in place and returned; otherwise a new Rect is allocated.
```ts
const Polygon_bbox: BboxDispatchTable[POLYGON]
```

### `Rect_bbox`
Bounding box of `rect` itself: a copy, never `rect` itself. If `out` is given
it is overwritten in place and returned; otherwise a new Rect is allocated.
```ts
const Rect_bbox: BboxDispatchTable[RECTANGLE]
```

### `Compound_bbox`
Axis-aligned bounding box of `compound`'s parts in world space (its transform
applied). If `out` is given it is overwritten in place and returned;
otherwise a new Rect is allocated. An empty compound yields a zero-size box
at the transform origin.
```ts
const Compound_bbox: BboxDispatchTable[COMPOUND]
```

### `Circle_clone`
Deep copy of `c`, with a cloned center Vec2.
```ts
const Circle_clone: CloneDispatchTable[CIRCLE]
```

### `Ellipse_clone`
Deep copy of `e`, with a cloned center Vec2.
```ts
const Ellipse_clone: CloneDispatchTable[ELLIPSE]
```

### `Line_clone`
Deep copy of `l`, with cloned endpoint Vec2s.
```ts
const Line_clone: CloneDispatchTable[LINE]
```

### `Point_clone`
Deep copy of `p`, with a cloned pt Vec2.
```ts
const Point_clone: CloneDispatchTable[POINT]
```

### `Polygon_clone`
Deep copy of `p`, with a new pts array of cloned Vec2s.
```ts
const Polygon_clone: CloneDispatchTable[POLYGON]
```

### `Rect_clone`
Deep copy of `r`, with cloned pos and size Vec2s.
```ts
const Rect_clone: CloneDispatchTable[RECTANGLE]
```

### `Compound_clone`
Deep copy of `c`: every part is cloned via Shape_clone and the transform is
cloned, so nothing is shared with the original.
```ts
const Compound_clone: CloneDispatchTable[COMPOUND]
```

### `Circle_closestPoint`
Point on `circle`'s boundary in the direction from its center toward `pt`, as
a new Vec2. For `pt` outside the circle this is the closest point of the
filled disc; for `pt` inside it is the boundary point in that direction, not
`pt` itself.
```ts
const Circle_closestPoint: ClosestPointDispatchTable[CIRCLE]
```

### `Ellipse_closestPoint`
Support point of `ellipse` in the direction from its center toward `pt`, as a
new Vec2: the boundary point facing `pt`. For `pt` inside the ellipse this is
a boundary point, not `pt` itself, and it is the true closest boundary point
only on the axes.
```ts
const Ellipse_closestPoint: ClosestPointDispatchTable[ELLIPSE]
```

### `Line_closestPoint`
Closest point on segment `line` to `pt`, as a new Vec2.
```ts
const Line_closestPoint: ClosestPointDispatchTable[LINE]
```

### `Polygon_closestPoint`
Closest point on `polygon`'s outline (edges only, not the interior) to `pt`,
as a new Vec2. A `pt` inside the polygon gets the nearest edge point, not
itself.
```ts
const Polygon_closestPoint: ClosestPointDispatchTable[POLYGON]
```

### `Rect_closestPoint`
Closest point of the filled `rect` to `pt`. Aliasing: a `pt` inside returns
`pt` itself, and the top-left corner case returns `rect.pos` itself; other
cases allocate a new Vec2.
```ts
const Rect_closestPoint: ClosestPointDispatchTable[RECTANGLE]
```

### `Compound_closestPoint`
Closest point among `compound`'s parts in world space (its transform
applied), using each part's own closest-point rule, as a new Vec2. An empty
compound returns the transform origin.
```ts
const Compound_closestPoint: ClosestPointDispatchTable[COMPOUND]
```

### `Circle_contains`
True if `point` is in `circle`: distance from the center &lt;= radius when
`includeBorder` is true (the default), &lt; radius when false.
```ts
const Circle_contains: ContainsDispatchTable[CIRCLE]
```

### `Ellipse_contains`
True if `point` is inside the (possibly rotated) `ellipse`; the border counts
when `includeBorder` is true (the default), and is excluded when false.
```ts
const Ellipse_contains: ContainsDispatchTable[ELLIPSE]
```

### `Rect_contains`
True if `pt` is inside `rect`; all four edges count when `includeEdge` is
true (the default), and are excluded when false.
```ts
const Rect_contains: ContainsDispatchTable[RECTANGLE]
```

### `Compound_contains`
True if `pt` is inside any part of `compound` in world space (its transform
applied). `includeBorder` (default true) is forwarded to each part; parts
without a border concept ignore it. An empty compound contains nothing.
```ts
const Compound_contains: ContainsDispatchTable[COMPOUND]
```

### `Circle_random`
Uniformly distributed random point in the filled `circle`, as a new Vec2.
`rng` must return values in [0, 1).
```ts
const Circle_random: RandomDispatchTable[CIRCLE]
```

### `Ellipse_random`
Uniformly distributed random point in the filled (possibly rotated)
`ellipse`, as a new Vec2. `rng` must return values in [0, 1).
```ts
const Ellipse_random: RandomDispatchTable[ELLIPSE]
```

### `Line_random`
Uniformly distributed random point on segment `line`, as a new Vec2. `rng`
must return values in [0, 1); it is drawn twice (direction choice, then
position).
```ts
const Line_random: RandomDispatchTable[LINE]
```

### `Polygon_random`
Random point in `polygon`, as a new Vec2: the polygon is triangulated, a
triangle is picked with probability proportional to its area, and a uniform
point is sampled in it, so the result is uniform over the covered area. `rng`
must return values in [0, 1).
```ts
const Polygon_random: RandomDispatchTable[POLYGON]
```

### `Rect_random`
Uniformly distributed random point in `rect`, as a new Vec2: x in [pos.x,
pos.x + width), y in [pos.y, pos.y + height) for an rng returning values in
[0, 1).
```ts
const Rect_random: RandomDispatchTable[RECTANGLE]
```

### `Compound_random`
Random point in `compound` in world space (its transform applied), as a new
Vec2: a part is picked with probability proportional to its transformed area
(uniformly if every part has zero area), then sampled with that part's rule.
Overlapping parts are sampled per-part, so overlap regions are denser. An
empty compound returns the transform origin. `rng` must return values in [0,
1).
```ts
const Compound_random: RandomDispatchTable[COMPOUND]
```

### `Circle_raycast`
Cast the ray segment origin -&gt; origin + direction against the filled
`circle`.
```ts
const Circle_raycast: RaycastDispatchTable[CIRCLE]
```

### `Ellipse_raycast`
Cast the ray segment origin -&gt; origin + direction against the filled,
possibly rotated `ellipse` (via unit-circle space).
```ts
const Ellipse_raycast: RaycastDispatchTable[ELLIPSE]
```

### `Line_raycast`
Cast the ray segment origin -&gt; origin + direction against segment `line`.
```ts
const Line_raycast: RaycastDispatchTable[LINE]
```

### `Point_raycast`
Cast against a point shape: always null, even for a direct hit (a point has
no surface normal).
```ts
const Point_raycast: RaycastDispatchTable[POINT]
```

### `Polygon_raycast`
Cast the ray segment origin -&gt; origin + direction against `polygon`'s
outline, edge by edge via Line_raycast.
```ts
const Polygon_raycast: RaycastDispatchTable[POLYGON]
```

### `Rect_raycast`
Cast the ray segment origin -&gt; origin + direction against the filled
axis-aligned `rect` (slab test).
```ts
const Rect_raycast: RaycastDispatchTable[RECTANGLE]
```

### `Compound_raycast`
Cast the ray segment origin -&gt; origin + direction against every part of
`compound` in world space (its transform applied).
```ts
const Compound_raycast: RaycastDispatchTable[COMPOUND]
```

### `Circle_support`
Support point of `circle` in `direction`: the boundary point farthest along
it, as a new Vec2. `direction` need not be normalized and is not mutated.
```ts
const Circle_support: SupportDispatchTable[CIRCLE]
```

### `Circle_gjkCenter`
GJK seed point for `circle`: its center, returned directly (aliased, not a
copy).
```ts
const Circle_gjkCenter: GJKCenterDispatchTable[CIRCLE]
```

### `Ellipse_support`
Support point of the (possibly rotated) `ellipse` in `direction`: the
boundary point farthest along it, as a new Vec2. `direction` need not be
normalized and is not mutated; a zero direction returns the center.
```ts
const Ellipse_support: SupportDispatchTable[ELLIPSE]
```

### `Ellipse_gjkCenter`
GJK seed point for `ellipse`: its center, returned directly (aliased, not a
copy).
```ts
const Ellipse_gjkCenter: GJKCenterDispatchTable[ELLIPSE]
```

### `Line_support`
Support point of segment `line` in `direction`: the farther endpoint,
returned directly (aliased, not a copy); ties return p2.
```ts
const Line_support: SupportDispatchTable[LINE]
```

### `Line_gjkCenter`
GJK seed point for `line`: its midpoint, as a new Vec2.
```ts
const Line_gjkCenter: GJKCenterDispatchTable[LINE]
```

### `Point_gjkCenter`
GJK seed point for a point: the point itself, aliased. Same function as
Point_support.
```ts
const Point_gjkCenter: (p: Point) => Vec2
```

### `Polygon_support`
Support point of `polygon` in `direction`: the farthest vertex, returned
directly (aliased, not a copy); ties keep the earliest vertex. Correct for
concave polygons too, since only vertices can be farthest.
```ts
const Polygon_support: SupportDispatchTable[POLYGON]
```

### `Polygon_gjkCenter`
GJK seed point for `poly`: its first vertex, returned directly (aliased, not
a copy). Not a centroid, and not necessarily inside a concave polygon.
```ts
const Polygon_gjkCenter: GJKCenterDispatchTable[POLYGON]
```

### `Rect_support`
Support point of `rect` in `direction`: the farthest corner, as a new Vec2;
ties keep the earliest corner in Rect_points order.
```ts
const Rect_support: SupportDispatchTable[RECTANGLE]
```

### `Rect_gjkCenter`
GJK seed point for `rect`: its pos (top-left corner), returned directly
(aliased, not a copy). Not the center.
```ts
const Rect_gjkCenter: GJKCenterDispatchTable[RECTANGLE]
```

### `Compound_support`
Support point of `compound` in `direction`: the farthest part support point
in world space (its transform applied), as a new Vec2. An empty compound
returns the transform origin.
```ts
const Compound_support: SupportDispatchTable[COMPOUND]
```

### `Compound_gjkCenter`
GJK seed point for `compound`: the first part's seed point in world space
(its transform applied). An empty compound returns the transform origin as a
new Vec2.
```ts
const Compound_gjkCenter: GJKCenterDispatchTable[COMPOUND]
```

### `Circle_collides_Circle`
True if the filled circles overlap: center distance strictly less than the
sum of the radii, so exactly touching circles do not collide.
```ts
const Circle_collides_Circle: CollisionDispatchTableT<CIRCLE>[CIRCLE]
```

### `Circle_collides_Ellipse`
True if the filled circle and ellipse overlap (approximate test). Delegates
to Ellipse_collides_Circle with the arguments swapped, so its border rules
apply.
```ts
const Circle_collides_Ellipse: CollisionDispatchTableT<CIRCLE>[ELLIPSE]
```

### `Circle_collides_Line`
True if segment `line` crosses the filled `circle`. Delegates to
Line_collides_Circle with the arguments swapped, so its border rules apply.
```ts
const Circle_collides_Line: CollisionDispatchTableT<CIRCLE>[LINE]
```

### `Circle_collides_Point`
True if `point` is in `circle`, per Circle_contains with its default border
rule.
```ts
const Circle_collides_Point: CollisionDispatchTableT<CIRCLE>[POINT]
```

### `Circle_collides_Polygon`
True if the filled `circle` and filled `polygon` overlap: any polygon edge

<!-- truncated -->
