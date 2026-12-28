# Classes

## geometry/shape

### `Circle`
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
*implements `TaggedWithShape`*
```ts
constructor(center: Vec2, radiusX: number, radiusY: number, angle: number): Ellipse
```
**Properties:**
- `type: ELLIPSE`
- `center: Vec2`
- `radiusX: number`
- `radiusY: number`
- `angle: number`

### `Line`
*implements `TaggedWithShape`*
```ts
constructor(p1: Vec2, p2: Vec2): Line
```
**Properties:**
- `type: LINE`
- `p1: Vec2`
- `p2: Vec2`

### `Point`
*implements `TaggedWithShape`*
```ts
constructor(pt: Vec2): Point
```
**Properties:**
- `type: POINT`
- `pt: Vec2`

### `Polygon`
*implements `TaggedWithShape`*
```ts
constructor(pts: Vec2[]): Polygon
```
**Properties:**
- `type: POLYGON`
- `pts: [Vec2, Vec2, Vec2, ...Vec2[]]`

### `Rect`
*implements `TaggedWithShape`*
```ts
constructor(pos: Vec2, size: Vec2): Rect
```
**Properties:**
- `type: RECTANGLE`
- `pos: Vec2`
- `size: Vec2`
