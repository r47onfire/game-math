# Variables & Constants

## circuits

### `GROUND`
```ts
const GROUND: 0
```

## color

### `COLOR_RED`
```ts
const COLOR_RED: Readonly<Color>
```

### `COLOR_GREEN`
```ts
const COLOR_GREEN: Readonly<Color>
```

### `COLOR_BLUE`
```ts
const COLOR_BLUE: Readonly<Color>
```

### `COLOR_YELLOW`
```ts
const COLOR_YELLOW: Readonly<Color>
```

### `COLOR_MAGENTA`
```ts
const COLOR_MAGENTA: Readonly<Color>
```

### `COLOR_CYAN`
```ts
const COLOR_CYAN: Readonly<Color>
```

### `COLOR_WHITE`
```ts
const COLOR_WHITE: Readonly<Color>
```

### `COLOR_BLACK`
```ts
const COLOR_BLACK: Readonly<Color>
```

### `BLACK`
```ts
const BLACK: Readonly<Color>
```

### `WHITE`
```ts
const WHITE: Readonly<Color>
```

### `RED`
```ts
const RED: Readonly<Color>
```

### `GREEN`
```ts
const GREEN: Readonly<Color>
```

### `BLUE`
```ts
const BLUE: Readonly<Color>
```

### `CYAN`
```ts
const CYAN: Readonly<Color>
```

### `MAGENTA`
```ts
const MAGENTA: Readonly<Color>
```

### `YELLOW`
```ts
const YELLOW: Readonly<Color>
```

## common

### `sin`
```ts
const sin: (x: number) => number
```

### `cos`
```ts
const cos: (x: number) => number
```

### `tan`
```ts
const tan: (x: number) => number
```

### `PI`
```ts
const PI: number
```

### `TAU`
```ts
const TAU: number
```

### `HALF_PI`
```ts
const HALF_PI: number
```

### `atan2`
```ts
const atan2: (y: number, x: number) => number
```

### `asin`
```ts
const asin: (x: number) => number
```

### `acos`
```ts
const acos: (x: number) => number
```

### `atan`
```ts
const atan: (x: number) => number
```

## dsa/sort

### `compareNumbers`
```ts
const compareNumbers: Comparator<number>
```

## events

### `STOP_EVENT`
```ts
const STOP_EVENT: typeof STOP_EVENT
```

## geometry

### `Quad_UNIT`
```ts
const Quad_UNIT: Readonly<Quad>
```

## geometry/shape

### `Circle_UNIT_DISC`
```ts
const Circle_UNIT_DISC: Circle
```

### `Circle_area`
```ts
const Circle_area: AreaDispatchTable[CIRCLE]
```

### `Ellipse_area`
```ts
const Ellipse_area: AreaDispatchTable[ELLIPSE]
```

### `Point_area`
```ts
const Point_area: () => 0
```

### `Polygon_area`
```ts
const Polygon_area: AreaDispatchTable[POLYGON]
```

### `Rect_area`
```ts
const Rect_area: AreaDispatchTable[RECTANGLE]
```

### `Compound_area`
```ts
const Compound_area: AreaDispatchTable[COMPOUND]
```

### `Circle_bbox`
```ts
const Circle_bbox: BboxDispatchTable[CIRCLE]
```

### `Ellipse_bbox`
```ts
const Ellipse_bbox: BboxDispatchTable[ELLIPSE]
```

### `Line_bbox`
```ts
const Line_bbox: BboxDispatchTable[LINE]
```

### `Point_bbox`
```ts
const Point_bbox: BboxDispatchTable[POINT]
```

### `Polygon_bbox`
```ts
const Polygon_bbox: BboxDispatchTable[POLYGON]
```

### `Rect_bbox`
```ts
const Rect_bbox: BboxDispatchTable[RECTANGLE]
```

### `Compound_bbox`
```ts
const Compound_bbox: BboxDispatchTable[COMPOUND]
```

### `Circle_clone`
```ts
const Circle_clone: CloneDispatchTable[CIRCLE]
```

### `Ellipse_clone`
```ts
const Ellipse_clone: CloneDispatchTable[ELLIPSE]
```

### `Line_clone`
```ts
const Line_clone: CloneDispatchTable[LINE]
```

### `Point_clone`
```ts
const Point_clone: CloneDispatchTable[POINT]
```

### `Polygon_clone`
```ts
const Polygon_clone: CloneDispatchTable[POLYGON]
```

### `Rect_clone`
```ts
const Rect_clone: CloneDispatchTable[RECTANGLE]
```

### `Compound_clone`
```ts
const Compound_clone: CloneDispatchTable[COMPOUND]
```

### `Circle_closestPoint`
```ts
const Circle_closestPoint: ClosestPointDispatchTable[CIRCLE]
```

### `Ellipse_closestPoint`
```ts
const Ellipse_closestPoint: ClosestPointDispatchTable[ELLIPSE]
```

### `Line_closestPoint`
```ts
const Line_closestPoint: ClosestPointDispatchTable[LINE]
```

### `Polygon_closestPoint`
```ts
const Polygon_closestPoint: ClosestPointDispatchTable[POLYGON]
```

### `Rect_closestPoint`
```ts
const Rect_closestPoint: ClosestPointDispatchTable[RECTANGLE]
```

### `Compound_closestPoint`
```ts
const Compound_closestPoint: ClosestPointDispatchTable[COMPOUND]
```

### `Circle_contains`
```ts
const Circle_contains: ContainsDispatchTable[CIRCLE]
```

### `Ellipse_contains`
```ts
const Ellipse_contains: ContainsDispatchTable[ELLIPSE]
```

### `Rect_contains`
```ts
const Rect_contains: ContainsDispatchTable[RECTANGLE]
```

### `Compound_contains`
```ts
const Compound_contains: ContainsDispatchTable[COMPOUND]
```

### `Circle_random`
```ts
const Circle_random: RandomDispatchTable[CIRCLE]
```

### `Ellipse_random`
```ts
const Ellipse_random: RandomDispatchTable[ELLIPSE]
```

### `Line_random`
```ts
const Line_random: RandomDispatchTable[LINE]
```

### `Polygon_random`
```ts
const Polygon_random: RandomDispatchTable[POLYGON]
```

### `Rect_random`
```ts
const Rect_random: RandomDispatchTable[RECTANGLE]
```

### `Compound_random`
```ts
const Compound_random: RandomDispatchTable[COMPOUND]
```

### `Circle_raycast`
```ts
const Circle_raycast: RaycastDispatchTable[CIRCLE]
```

### `Ellipse_raycast`
```ts
const Ellipse_raycast: RaycastDispatchTable[ELLIPSE]
```

### `Line_raycast`
```ts
const Line_raycast: RaycastDispatchTable[LINE]
```

### `Point_raycast`
```ts
const Point_raycast: RaycastDispatchTable[POINT]
```

### `Polygon_raycast`
```ts
const Polygon_raycast: RaycastDispatchTable[POLYGON]
```

### `Rect_raycast`
```ts
const Rect_raycast: RaycastDispatchTable[RECTANGLE]
```

### `Compound_raycast`
```ts
const Compound_raycast: RaycastDispatchTable[COMPOUND]
```

### `Circle_support`
```ts
const Circle_support: SupportDispatchTable[CIRCLE]
```

### `Circle_gjkCenter`
```ts
const Circle_gjkCenter: GJKCenterDispatchTable[CIRCLE]
```

### `Ellipse_support`
```ts
const Ellipse_support: SupportDispatchTable[ELLIPSE]
```

### `Ellipse_gjkCenter`
```ts
const Ellipse_gjkCenter: GJKCenterDispatchTable[ELLIPSE]
```

### `Line_support`
```ts
const Line_support: SupportDispatchTable[LINE]
```

### `Line_gjkCenter`
```ts
const Line_gjkCenter: GJKCenterDispatchTable[LINE]
```

### `Point_gjkCenter`
```ts
const Point_gjkCenter: (p: Point) => Vec2
```

### `Polygon_support`
```ts
const Polygon_support: SupportDispatchTable[POLYGON]
```

### `Polygon_gjkCenter`
```ts
const Polygon_gjkCenter: GJKCenterDispatchTable[POLYGON]
```

### `Rect_support`
```ts
const Rect_support: SupportDispatchTable[RECTANGLE]
```

### `Rect_gjkCenter`
```ts
const Rect_gjkCenter: GJKCenterDispatchTable[RECTANGLE]
```

### `Compound_support`
```ts
const Compound_support: SupportDispatchTable[COMPOUND]
```

### `Compound_gjkCenter`
```ts
const Compound_gjkCenter: GJKCenterDispatchTable[COMPOUND]
```

### `Circle_collides_Circle`
```ts
const Circle_collides_Circle: CollisionDispatchTableT<CIRCLE>[CIRCLE]
```

### `Circle_collides_Ellipse`
```ts
const Circle_collides_Ellipse: CollisionDispatchTableT<CIRCLE>[ELLIPSE]
```

### `Circle_collides_Line`
```ts
const Circle_collides_Line: CollisionDispatchTableT<CIRCLE>[LINE]
```

### `Circle_collides_Point`
```ts
const Circle_collides_Point: CollisionDispatchTableT<CIRCLE>[POINT]
```

### `Circle_collides_Polygon`
```ts
const Circle_collides_Polygon: CollisionDispatchTableT<CIRCLE>[POLYGON]
```

### `Circle_collides_Rect`
```ts
const Circle_collides_Rect: CollisionDispatchTableT<CIRCLE>[RECTANGLE]
```

### `Circle_collides_Compound`
```ts
const Circle_collides_Compound: CollisionDispatchTableT<CIRCLE>[COMPOUND]
```

### `Circle_collides_Shape`
```ts
const Circle_collides_Shape: CollisionDispatchTable[CIRCLE]
```

### `Ellipse_collides_Circle`
```ts
const Ellipse_collides_Circle: CollisionDispatchTableT<ELLIPSE>[CIRCLE]
```

### `Ellipse_collides_Ellipse`
```ts
const Ellipse_collides_Ellipse: CollisionDispatchTableT<ELLIPSE>[ELLIPSE]
```

### `Ellipse_collides_Line`
```ts
const Ellipse_collides_Line: CollisionDispatchTableT<ELLIPSE>[LINE]
```

### `Ellipse_collides_Point`
```ts
const Ellipse_collides_Point: CollisionDispatchTableT<ELLIPSE>[POINT]
```

### `Ellipse_collides_Polygon`
```ts
const Ellipse_collides_Polygon: CollisionDispatchTableT<ELLIPSE>[POLYGON]
```

### `Ellipse_collides_Rect`
```ts
const Ellipse_collides_Rect: CollisionDispatchTableT<ELLIPSE>[RECTANGLE]
```

### `Ellipse_collides_Compound`
```ts
const Ellipse_collides_Compound: CollisionDispatchTableT<ELLIPSE>[COMPOUND]
```

### `Ellipse_collides_Shape`
```ts
const Ellipse_collides_Shape: CollisionDispatchTable[ELLIPSE]
```

### `Line_collides_Circle`
```ts
const Line_collides_Circle: CollisionDispatchTableT<LINE>[CIRCLE]
```

### `Line_collides_Ellipse`
```ts
const Line_collides_Ellipse: CollisionDispatchTableT<LINE>[ELLIPSE]
```

### `Line_collides_Line`
```ts
const Line_collides_Line: CollisionDispatchTableT<LINE>[LINE]
```

### `Line_collides_Point`
```ts
const Line_collides_Point: CollisionDispatchTableT<LINE>[POINT]
```

### `Line_collides_Polygon`
```ts
const Line_collides_Polygon: CollisionDispatchTableT<LINE>[POLYGON]
```

### `Line_collides_Rect`
```ts
const Line_collides_Rect: CollisionDispatchTableT<LINE>[RECTANGLE]
```

### `Line_collides_Compound`
```ts
const Line_collides_Compound: CollisionDispatchTableT<LINE>[COMPOUND]
```

### `Line_collides_Shape`
```ts
const Line_collides_Shape: CollisionDispatchTable[LINE]
```

### `Point_collides_Circle`
```ts
const Point_collides_Circle: CollisionDispatchTableT<POINT>[CIRCLE]
```

### `Point_collides_Ellipse`
```ts
const Point_collides_Ellipse: CollisionDispatchTableT<POINT>[ELLIPSE]
```

### `Point_collides_Line`
```ts
const Point_collides_Line: CollisionDispatchTableT<POINT>[LINE]
```

### `Point_collides_Point`
```ts
const Point_collides_Point: CollisionDispatchTableT<POINT>[POINT]
```

### `Point_collides_Polygon`
```ts
const Point_collides_Polygon: CollisionDispatchTableT<POINT>[POLYGON]
```

### `Point_collides_Rect`
```ts
const Point_collides_Rect: CollisionDispatchTableT<POINT>[RECTANGLE]
```

### `Point_collides_Compound`
```ts
const Point_collides_Compound: CollisionDispatchTableT<POINT>[COMPOUND]
```

### `Point_collides_Shape`
```ts
const Point_collides_Shape: CollisionDispatchTable[POINT]
```

### `Polygon_collides_Circle`
```ts
const Polygon_collides_Circle: CollisionDispatchTableT<POLYGON>[CIRCLE]
```

### `Polygon_collides_Ellipse`
```ts
const Polygon_collides_Ellipse: CollisionDispatchTableT<POLYGON>[ELLIPSE]
```

### `Polygon_collides_Line`
```ts
const Polygon_collides_Line: CollisionDispatchTableT<POLYGON>[LINE]
```

### `Polygon_collides_Point`
```ts
const Polygon_collides_Point: CollisionDispatchTableT<POLYGON>[POINT]
```

### `Polygon_collides_Polygon`
```ts
const Polygon_collides_Polygon: CollisionDispatchTableT<POLYGON>[POLYGON]
```

### `Polygon_collides_Rect`
```ts
const Polygon_collides_Rect: CollisionDispatchTableT<POLYGON>[RECTANGLE]
```

### `Polygon_collides_Compound`
```ts
const Polygon_collides_Compound: CollisionDispatchTableT<POLYGON>[COMPOUND]
```

### `Polygon_collides_Shape`
```ts
const Polygon_collides_Shape: CollisionDispatchTable[POLYGON]
```

### `Rect_collides_Circle`
```ts
const Rect_collides_Circle: CollisionDispatchTableT<RECTANGLE>[CIRCLE]
```

### `Rect_collides_Ellipse`
```ts
const Rect_collides_Ellipse: CollisionDispatchTableT<RECTANGLE>[ELLIPSE]
```

### `Rect_collides_Line`
```ts
const Rect_collides_Line: CollisionDispatchTableT<RECTANGLE>[LINE]
```

### `Rect_collides_Point`
```ts
const Rect_collides_Point: CollisionDispatchTableT<RECTANGLE>[POINT]
```

### `Rect_collides_Polygon`
```ts
const Rect_collides_Polygon: CollisionDispatchTableT<RECTANGLE>[POLYGON]
```

### `Rect_collides_Compound`
```ts
const Rect_collides_Compound: CollisionDispatchTableT<RECTANGLE>[COMPOUND]
```

### `Rect_collides_Shape`
```ts
const Rect_collides_Shape: CollisionDispatchTable[RECTANGLE]
```

### `Compound_collides_Shape`
```ts
const Compound_collides_Shape: CollisionDispatchTable[COMPOUND]
```

### `Circle_transform`
```ts
const Circle_transform: TransformDispatchTable[CIRCLE]
```

### `Ellipse_transform`
```ts
const Ellipse_transform: TransformDispatchTable[ELLIPSE]
```

### `Line_transform`
```ts
const Line_transform: TransformDispatchTable[LINE]
```

### `Point_transform`
```ts
const Point_transform: TransformDispatchTable[POINT]
```

### `Polygon_transform`
```ts
const Polygon_transform: TransformDispatchTable[POLYGON]
```

### `Rect_transform`
```ts
const Rect_transform: TransformDispatchTable[RECTANGLE]
```

### `Compound_transform`
```ts
const Compound_transform: TransformDispatchTable[COMPOUND]
```

## linearAlgebra

### `M23_IDENTITY`
```ts
const M23_IDENTITY: Readonly<Mat23>
```

### `M4_IDENTITY`
```ts
const M4_IDENTITY: Readonly<Mat4>
```

### `V2_ZERO`
An empty 2D vector. (0, 0)
```ts
const V2_ZERO: Readonly<Vec2>
```

### `V2_ONE`
A 2D vector with both components of 1. (1, 1)
```ts
const V2_ONE: Readonly<Vec2>
```

### `V2_LEFT`
A 2D vector signaling to the left. (-1, 0)
```ts
const V2_LEFT: Readonly<Vec2>
```

### `V2_RIGHT`
A 2D vector signaling to the right. (1, 0)
```ts
const V2_RIGHT: Readonly<Vec2>
```

### `V2_UP`
A 2D vector signaling up. (0, -1)
```ts
const V2_UP: Readonly<Vec2>
```

### `V2_DOWN`
A 2D vector signaling down. (0, 1)
```ts
const V2_DOWN: Readonly<Vec2>
```

### `V2_TOP_LEFT`
```ts
const V2_TOP_LEFT: Readonly<Vec2>
```

### `V2_TOP`
```ts
const V2_TOP: Readonly<Vec2>
```

### `V2_TOP_RIGHT`
```ts
const V2_TOP_RIGHT: Readonly<Vec2>
```

### `V2_CENTER`
```ts
const V2_CENTER: Readonly<Vec2>
```

### `V2_BOTTOM_LEFT`
```ts
const V2_BOTTOM_LEFT: Readonly<Vec2>
```

### `V2_BOTTOM`
```ts
const V2_BOTTOM: Readonly<Vec2>
```

### `V2_BOTTOM_RIGHT`
```ts
const V2_BOTTOM_RIGHT: Readonly<Vec2>
```

### `V3_LEFT`
```ts
const V3_LEFT: Readonly<Vec3>
```

### `V3_RIGHT`
```ts
const V3_RIGHT: Readonly<Vec3>
```

### `V3_UP`
```ts
const V3_UP: Readonly<Vec3>
```

### `V3_DOWN`
```ts
const V3_DOWN: Readonly<Vec3>
```

### `V3_FORWARD`
```ts
const V3_FORWARD: Readonly<Vec3>
```

### `V3_BACK`
```ts
const V3_BACK: Readonly<Vec3>
```

### `V3_ZERO`
```ts
const V3_ZERO: Readonly<Vec3>
```

### `V3_ONE`
```ts
const V3_ONE: Readonly<Vec3>
```
