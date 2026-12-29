# Types & Enums

## ai

### `EnterCallback`
```ts
(sm: StateMachine, previous: string) => void
```

### `WhileInStateCallback`
```ts
(sm: StateMachine, current: string) => void
```

### `ExitCallback`
```ts
(sm: StateMachine, next: string) => void
```

### `TransitionCallback`
```ts
(sm: StateMachine, from: string, to: string) => void
```

## angle

### `Radians`
An angle in radians, as a branded number.
```ts
number & { __angleType: "rad" }
```

### `Degrees`
An angle in degrees, as a branded number.
```ts
number & { __angleType: "deg" }
```

### `RadiansPerSecond`
An angular velocity in radians per second, as a branded number. Distinct from
Radians so an angle cannot be passed where a rate is expected.
```ts
number & { __angleType: "rad/s" }
```

## circuits

### `NodeName`
Name identifying a circuit node (string, number, or symbol); equal names
anywhere are the same node.
```ts
PropertyKey
```

### `Parasitics`
Parasitic elements every real component has, modeled explicitly: ESR
(equivalent series resistance), ESL (equivalent series inductance), EPC
(equivalent parallel capacitance), plus parallel leakage. These are also the
simulator's damping/regularization mechanism: a capacitor that gets a
low-impedance voltage source step change rings through its ESL and dissipates
in its ESR instead of trapezoidal ringing forever, and loops/shorts solve
finite.
**Properties:**
- `esr: number` (optional) — Equivalent series resistance, ohms.
- `esl: number` (optional) — Equivalent series inductance, henries.
- `epc: number` (optional) — Equivalent parallel capacitance, farads.
- `leakage: number` (optional) — Parallel leakage conductance, mhos.

## circuits/digital

### `BRAMOptions`
Options for BRAM: clock, address/data-in/write-enable nets, and word count.
**Properties:**
- `CK: PropertyKey` — Clock net; writes happen on its rising edge.
- `A: readonly PropertyKey[]` — Address net bits, first entry = LSB.
- `DI: readonly PropertyKey[]` — Data-in net bits, first entry = LSB.
- `WE: PropertyKey` — Write enable
- `length: number` (optional) — Defaults to 2^A.length.

## color

### `CSSColorKeywords`
Names of the CSS colors in CSS_COLOR_MAP.
```ts
keyof typeof CSS_COLOR_MAP
```

## dsa/avlTree

### `AVLTree`
An AVL tree: a node, or null for the empty tree.
```ts
AVLNode<K, V> | null
```

### `NodeMaker`
Constructor for a tree node type, used by the AVLTree_ functions so they can
rebuild trees of node subclasses (such as IntervalNode).
```ts
(key: K, value: V, left: N | null, right: N | null) => N
```

### `IntervalTree`
An interval tree: a root IntervalNode, or null for the empty tree.
```ts
IntervalNode<T> | null
```

### `AVLTreeWalkOrder`
Traversal orders for AVLTree_walk.
- `PRE_ORDER` = `0`
- `IN_ORDER` = `1`
- `POST_ORDER` = `2`

## dsa

### `LinkedList`
Either a node holding a value and the rest of the list, or null for the empty
list.
```ts
LinkedListNode<T> | null
```

## dsa/sort

### `Comparator`
Compares two values: negative if a sorts before b, 0 if they are equal,
positive if a sorts after b.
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
Common interface for broadphase candidate generation over objects of type T,
keyed by object identity. The cycle is: add() objects, call update() with a
callback supplying each object's current bounding box, then query candidate
pairs with iterPairs() or candidates near a rect with retrieve(). Candidates
are conservative: pairs/objects whose bounding boxes definitely cannot
overlap are excluded, but reported ones may not actually overlap, so a
narrowphase test is still necessary for exact answers. Bounding boxes are in
y-down pixel space (Rect pos is the top-left corner).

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
A contact manifold between shape A and shape B: the shared unit normal (A -&gt;
B) plus the contact points. See ManifoldPoint for the per-point conventions
(separation sign, feature ids, carried impulses).

### `SatResult`
Result of a SAT intersection test. `normal` is a unit vector and `distance`
the penetration depth: translating the first polygon by normal * distance is
the smallest move that separates it from the second (the opposite sign
convention from Manifold, whose normal points from A to B).

## geometry/layout

### `LayoutDisplay`
How a container arranges its children: "flex" in a row or column, or "grid"
in row-major cells. Default "flex" when style.display is unset.
```ts
"flex" | "grid"
```

### `FlexDirection`
Main axis of a flex container: "row" lays children left to right, "column"
top to bottom (y-down). Default "column" when style.direction is unset.
```ts
"row" | "column"
```

### `JustifyContent`
Distribution of leftover main-axis space in a flex container: packed at
"start" (default), "center" or "end", or spread with "space-between" (extra
space only between children) or "space-around" (half-size spaces at the
ends). Only applies when there is leftover space and no flexGrow child
absorbs it.
```ts
"start" | "center" | "end" | "space-between" | "space-around"
```

### `AlignItems`
Cross-axis placement of flex children: "start", "center", "end", or "stretch"
(default; fills the cross axis unless the child has an explicit cross size).
```ts
"start" | "center" | "end" | "stretch"
```

### `LayoutStyle`
Per-node layout style, all sizes in pixels (y-down). Every field is optional;
unset fields take the defaults noted on the field types.
display/direction/justify/align/flexGrow apply to flex containers and their
children, gridColumns/gridRows to grid containers; gap, padding, width/height
and the min/max clamps apply everywhere.
**Properties:**
- `display: LayoutDisplay` (optional) — Container kind. Default "flex".
- `direction: FlexDirection` (optional) — Flex main axis. Default "column".
- `gap: number` (optional) — Space between children (and grid tracks), in px. Negative values clamp to 0.
- `padding: number` (optional) — Space inside the container's edges, in px, on all four sides. Negative
values clamp to 0.
- `justify: JustifyContent` (optional) — Leftover main-axis distribution (flex). Default "start".
- `align: AlignItems` (optional) — Cross-axis placement of children (flex). Default "stretch".
- `flexGrow: number` (optional) — Share of leftover main-axis space (flex) this child absorbs.
- `width: number` (optional) — Fixed size, or undefined for intrinsic/flex sizing.
- `height: number` (optional)
- `minWidth: number` (optional) — Lower clamp on the laid-out width, in px.
- `minHeight: number` (optional) — Lower clamp on the laid-out height, in px.
- `maxWidth: number` (optional) — Upper clamp on the laid-out width, in px. Also caps flexGrow growth.
- `maxHeight: number` (optional) — Upper clamp on the laid-out height, in px. Also caps flexGrow growth.
- `gridColumns: (string | number)[]` (optional) — Grid track sizes: numbers are px, strings like "1fr" share leftover. (It
technically doesn't have to be "fr"; any suffix that `parseInt()` can't
parse will be interpreted this way.)
- `gridRows: (string | number)[]` (optional)

### `LayoutAdapter`
Host callbacks connecting the layout algorithms to a concrete node tree of
type T. children() gives a node's children in layout order, style() its
LayoutStyle, measure() the intrinsic size of a leaf (or shrink-to-fit
container) given the available space, and setRect() receives each node's
computed rect (x, y is the top-left corner, y-down) during layoutTree.

## geometry/shape

### `ClosestPolygonPoint`
Caller-owned result slot for closestPointOnPolygon.
**Properties:**
- `edge: number` — Index of the closest edge, pts[edge] -&gt; pts[edge + 1].
- `distanceSquared: number`

### `RaycastHit`
A raycast hit. `fraction` is the parameter t where the hit point is origin +
t * direction (so 0 at the origin, 1 at origin + direction; the direction
need not be normalized; though if it is, then `fraction` is simply the
distance). `point` is that hit point and `normal` the unit surface normal
there, facing against the ray. `gridPos` is only set by raycastGrid: the grid
cell that was hit.

### `RaycastResult`
A raycast hit, or null for no hit within the ray segment.
```ts
RaycastHit | null
```

### `TaggedWithShape`
Common tag carried by every shape class; `type` selects the dispatch row.
**Properties:**
- `type: ShapeType`

### `ShapeClassForType`
Maps a ShapeType to its shape class, e.g. ShapeClassForType&lt;ShapeType.CIRCLE&gt;
is Circle.
```ts
{ 0: Circle; 1: Ellipse; 2: Line; 3: Point; 4: Polygon; 5: Rect; 6: CompoundShape }[T]
```

### `Shape`
Shapes are mutable and constructors do not clone their inputs: a shape shares
the Vec2s/array it was given. That keeps construction and scratch-shape reuse
allocation-free, at the cost of ownership being the caller's problem -- do
not mutate a Vec2 after handing it to a shape unless you mean to move the
shape, and use Shape_clone for a deep copy. Anything caching derived data
from a shape (triangulation, convex decomposition, area, mass) typically
cannot see in-place mutation.
```ts
ShapeClassForType<ShapeType>
```

### `ShapeType`
Discriminant for the shape union; one value per shape class.
- `CIRCLE` = `0`
- `ELLIPSE` = `1`
- `LINE` = `2`
- `POINT` = `3`
- `POLYGON` = `4`
- `RECTANGLE` = `5`
- `COMPOUND` = `6`

## graph

### `Graph`
A graph whose nodes are identified by number, as used by the pathfinding
searches: neighbors reachable from a node, the cost of traversing an edge, a
heuristic estimate of the remaining cost to a goal, and the list of all node
ids.
**Properties:**
- `nodes: number[]`

## physics

### `WorldPlugin`
Hookable plugin addition to the world step (fluids, electronics, ...).
preSolve runs after forces are integrated and before the velocity solver, so
plugins can apply impulses bodies then solve with; postStep runs after
position solving.

### `WorldEvents`
Events emitted by World (subscribe via the EventDispatcher interface).
**Properties:**
- `contactbegin: [a: Body<T>, b: Body<T>, manifold: Manifold]` — A pair started touching: the two bodies and their manifold (normal points
a -&gt; b).
- `contactend: [a: Body<T>, b: Body<T>]` — A touching pair separated, or one of its bodies was removed.
- `fluidenter: [body: Body<T>, fluid: Fluid<T>]` — Body started/stopped touching fluid particles; fluid is the Fluid
plugin.
- `fluidexit: [body: Body<T>, fluid: Fluid<T>]` — Body stopped touching fluid particles; fluid is the Fluid plugin.

### `PointForceMode`
Distance falloff for PointEffector force: constant, 1/dist, or 1/dist^2 (with
distanceScale).
```ts
"constant" | "inverseLinear" | "inverseSquared"
```

## physics/fluid

### `FluidType`
Per-type fluid parameters for Fluid.registerType; unset fields take the
documented defaults.
**Properties:**
- `restDensity: number` (optional) — Rest density rho0 in Clavet units.
- `stiffness: number` (optional) — Pressure stiffness k (pixel units).
- `nearStiffness: number` (optional) — Near-pressure stiffness kNear.
- `viscosity: number` (optional) — Viscosity sigma (linear).
- `viscosityQuadratic: number` (optional) — Quadratic viscosity beta.
- `particleMass: number` (optional) — Mass per particle for body coupling impulses.
- `springStiffness: number` (optional) — Spring stiffness 0..1 for jelly/dough: fraction of spring length error
corrected per step (position-based, so 1 -- or Infinity -- is a rigid
distance constraint and stays stable, unlike a force spring). Springs
form between same-type neighbors at spawn.
- `plasticity: number` (optional) — How quickly springs accept stretch (dough). 0 = jelly.
- `yieldRatio: number` (optional) — Stretch ratio beyond which plasticity/breaking engages.
- `breakStretch: number` (optional) — Stretch ratio at which springs snap (splintering/crumbling).
- `grainAngle: Radians` (optional) — Grain direction (radians) for anisotropic breaking: springs aligned with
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
Last step's fluid interaction state for one body (see Fluid.bodyState).
**Properties:**
- `inLiquid: boolean` — True while the body is touching fluid particles.
- `submerged: number` — Estimate 0..1: contacting particle area over body area.
- `impulseX: number` — Impulse the fluid applied to the body last step.
- `impulseY: number` — Y component of the impulse the fluid applied to the body last step.
- `particleCount: number` — Particles that contacted the body last step.

## random

### `RandomSource`
Should return a number in the range [0, 1)
```ts
() => number
```

## types

### `Tuple`
A tuple of exactly `N` elements of type `T` (or a plain `T[]` when `N` is a
general `number`).
```ts
N extends N ? number extends N ? T[] : _TupleOf<T, N, []> : never
```

### `_TupleOf`
Recursive builder for Tuple: prepends `T` until `R` has `N` elements.
Generally, you should use Tuple directly and not this.
```ts
R["length"] extends N ? R : _TupleOf<T, N, [T, ...R]>
```

### `DropFirst`
A tuple/array type with its first element removed.
```ts
T extends [any, ...(infer Rest)] ? Rest : []
```

### `AnyTuple`
Takes a tuple and replaces all the items of the tuple with E's.
```ts
{ [I in keyof T]: E }
```

### `Writable`
`T` with all `readonly` modifiers removed.
```ts
{ -readonly [P in keyof T]: T[P] }
```

### `WrapUnionMembers`
Distributes over a union and wraps each member in a single-element tuple.
```ts
T extends unknown ? [T] : never
```

### `CombinationTupleMembers`
Expands a tuple whose elements may be unions into the union of all tuples
formed by picking one member from each element (the Cartesian product).
```ts
T extends [] ? T : T extends [infer F, ...(infer R)] ? [...WrapUnionMembers<F>, ...CombinationTupleMembers<R>] : never
```

### `NoDuplicateElements`
Removes every tuple that contains a repeated element. Works on a single tuple
or on a union of tuples, since the conditional type distributes.

An element counts as a duplicate when it is assignable to any element that

<!-- truncated -->
