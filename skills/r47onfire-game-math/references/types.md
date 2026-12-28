# Types & Enums

## circuits

### `NodeName`
```ts
PropertyKey
```

## color

### `CSSColorKeywords`
```ts
keyof typeof CSS_COLOR_MAP
```

## dsa/avlTree

### `AVLTree`
```ts
AVLNode<K, V> | null
```

### `NodeMaker`
```ts
(key: K, value: V, left: N | null, right: N | null) => N
```

### `IntervalTree`
```ts
IntervalNode<T> | null
```

### `AVLTreeWalkOrder`
- `PRE_ORDER` = `0`
- `IN_ORDER` = `1`
- `POST_ORDER` = `2`

## dsa

### `LinkedList`
```ts
LinkedListNode<T> | null
```

## dsa/sort

### `Comparator`
```ts
(a: T, b: T) => number
```

## geometry/broadphase

### `BroadphaseDataCallback`
Passed the object's previous bounding box (undefined if newly added) and
should return its current bounding box, or undefined if it hasn't changed.
May in-place modify and return the passed rect.
```ts
(obj: T, rect: Rect | undefined) => Rect | undefined
```

### `BroadphaseVersionCallback`
Returns a version number for the object. If it matches the version seen on
the last update, the object's bounding box is assumed unchanged and the data
callback is not called at all. Bump the version whenever anything that
affects the bounding box changes (transform, area, ...).
```ts
(obj: T) => number
```

### `BroadphaseAlgorithm`

## geometry/narrowphase

### `ManifoldPoint`
A contact manifold between two shapes: the multipoint result GJK alone can't
give (it only ever finds one point). Polygon-polygon contacts get up to two
points via Box2D v3's reference-face clipping; smooth shapes (ellipse, the
general case; circle is the fast path) get one.

Conventions, Box2D's: Manifold.normal points from shape A to shape B,
and separation is negative when penetrating. (sat/gjk give a displacement for
A, so their sign is opposite.)

### `Manifold`

### `SatResult`

## geometry/layout

### `LayoutDisplay`
```ts
"flex" | "grid"
```

### `FlexDirection`
```ts
"row" | "column"
```

### `JustifyContent`
```ts
"start" | "center" | "end" | "space-between" | "space-around"
```

### `AlignItems`
```ts
"start" | "center" | "end" | "stretch"
```

### `LayoutStyle`
**Properties:**
- `display: LayoutDisplay` (optional)
- `direction: FlexDirection` (optional)
- `gap: number` (optional)
- `padding: number` (optional)
- `justify: JustifyContent` (optional)
- `align: AlignItems` (optional)
- `flexGrow: number` (optional) — Share of leftover main-axis space (flex) this child absorbs.
- `width: number` (optional) — Fixed size, or undefined for intrinsic/flex sizing.
- `height: number` (optional)
- `minWidth: number` (optional)
- `minHeight: number` (optional)
- `maxWidth: number` (optional)
- `maxHeight: number` (optional)
- `gridColumns: (string | number)[]` (optional) — Grid track sizes: numbers are px, strings like "1fr" share leftover.
- `gridRows: (string | number)[]` (optional)

### `LayoutAdapter`

## geometry/shape

### `ClosestPolygonPoint`
Caller-owned result slot for closestPointOnPolygon.
**Properties:**
- `edge: number` — Index of the closest edge, pts[edge] -&gt; pts[edge + 1].
- `distanceSquared: number`

### `RaycastHit`

### `RaycastResult`
```ts
RaycastHit | null
```

### `TaggedWithShape`
**Properties:**
- `type: ShapeType`

### `ShapeClassForType`
```ts
{ 0: Circle; 1: Ellipse; 2: Line; 3: Point; 4: Polygon; 5: Rect; 6: CompoundShape }[T]
```

### `Shape`
Shapes are mutable and constructors do not clone their inputs: a shape shares
the Vec2s/array it was given. That keeps construction and scratch-shape reuse
allocation-free, at the cost of ownership being the caller's problem -- do
not mutate a Vec2 after handing it to a shape unless you mean to move the
shape, and use Shape_clone for a deep copy. Anything caching derived data
from a shape (triangulation, convex decomposition, area, mass) cannot see
in-place mutation; reassign the shape on its holder (e.g. Body.shape) to
trigger recomputation.
```ts
ShapeClassForType<ShapeType>
```

### `ShapeType`
- `CIRCLE` = `0`
- `ELLIPSE` = `1`
- `LINE` = `2`
- `POINT` = `3`
- `POLYGON` = `4`
- `RECTANGLE` = `5`
- `COMPOUND` = `6`

## graph

### `Graph`
**Properties:**
- `nodes: number[]`

## physics

### `WorldPlugin`
Hookable plugin addition to the world step (fluids, electronics, ...).
preSolve runs after forces are integrated and before the velocity solver, so
plugins can apply impulses bodies then solve with; postStep runs after
position solving.

### `WorldEvents`
**Properties:**
- `contactbegin: [a: Body<T>, b: Body<T>, manifold: Manifold]`
- `contactend: [a: Body<T>, b: Body<T>]`
- `fluidenter: [body: Body<T>, fluid: Fluid<T>]` — Body started/stopped touching fluid particles; fluid is the Fluid
plugin.
- `fluidexit: [body: Body<T>, fluid: Fluid<T>]`

### `PointForceMode`
```ts
"constant" | "inverseLinear" | "inverseSquared"
```

## physics/fluid

### `FluidType`
**Properties:**
- `restDensity: number` (optional) — Rest density rho0 in Clavet units.
- `stiffness: number` (optional) — Pressure stiffness k (pixel units).
- `nearStiffness: number` (optional) — Near-pressure stiffness kNear.
- `viscosity: number` (optional) — Viscosity sigma (linear) and beta (quadratic).
- `viscosityQuadratic: number` (optional)
- `particleMass: number` (optional) — Mass per particle for body coupling impulses.
- `springStiffness: number` (optional) — Spring stiffness 0..1 for jelly/dough: fraction of spring length error
corrected per step (position-based, so 1 -- or Infinity -- is a rigid
distance constraint and stays stable, unlike a force spring). Springs
form between same-type neighbors at spawn.
- `plasticity: number` (optional) — How quickly springs accept stretch (dough). 0 = jelly.
- `yieldRatio: number` (optional) — Stretch ratio beyond which plasticity/breaking engages.
- `breakStretch: number` (optional) — Stretch ratio at which springs snap (splintering).
- `grainAngle: number` (optional) — Grain direction (radians) for anisotropic breaking: springs aligned with
the grain use breakStretch, springs across it use breakStretchAcross,
interpolated by cos^2 of the angle between the spring (at formation) and
the grain. Wood: strong along, weak across.
- `breakStretchAcross: number` (optional) — Break stretch across the grain.
- `mixing: number[]` (optional) — Per-attribute-channel mixing rates. Pair rate is the min of the two
types, so one immiscible side (oil) blocks mixing with everything.
- `cohesion: number` (optional) — Surface tension (cohesion): attractive displacement stiffness between
same-type-ish neighbors, in the same units as stiffness. Pair value is
the geometric mean, so a zero-cohesion type does not stick to others.
- `adhesion: number` (optional) — Adhesion: attraction of particles to nearby body surfaces (wetting /
climbing), as an acceleration toward the surface.
- `wetFriction: number` (optional) — Wet friction 0..1: fraction of tangential particle-vs-surface relative
velocity removed per step while in contact.

### `FluidBodyState`
**Properties:**
- `inLiquid: boolean`
- `submerged: number` — Estimate 0..1: contacting particle area over body area.
- `impulseX: number` — Impulse the fluid applied to the body last step.
- `impulseY: number`
- `particleCount: number`

## random

### `RandomSource`
Should return a number in the range [0, 1)
```ts
() => number
```
