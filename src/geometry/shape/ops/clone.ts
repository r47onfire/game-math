import { Mat23_clone, Vec2_clone } from "../../../linearAlgebra";
import { Circle } from "../Circle";
import { CompoundShape } from "../CompoundShape";
import { Ellipse } from "../Ellipse";
import { Line } from "../Line";
import { Point } from "../Point";
import { Polygon } from "../Polygon";
import { Rect } from "../Rect";
import { ShapeType, ShapeClassForType, Shape } from "../Shape";

type CloneDispatchTable = {
    [T in ShapeType]: (shape: ShapeClassForType<T>) => ShapeClassForType<T>;
};

/** Deep copy of `c`, with a cloned center Vec2. */
export const Circle_clone: CloneDispatchTable[ShapeType.CIRCLE] = (c) =>
    new Circle(Vec2_clone(c.center), c.radius);
/** Deep copy of `e`, with a cloned center Vec2. */
export const Ellipse_clone: CloneDispatchTable[ShapeType.ELLIPSE] = (e) =>
    new Ellipse(Vec2_clone(e.center), e.radiusX, e.radiusY, e.angle);
/** Deep copy of `l`, with cloned endpoint Vec2s. */
export const Line_clone: CloneDispatchTable[ShapeType.LINE] = (l) =>
    new Line(Vec2_clone(l.p1), Vec2_clone(l.p2));
/** Deep copy of `p`, with a cloned pt Vec2. */
export const Point_clone: CloneDispatchTable[ShapeType.POINT] = (p) =>
    new Point(Vec2_clone(p.pt));
/** Deep copy of `p`, with a new pts array of cloned Vec2s. */
export const Polygon_clone: CloneDispatchTable[ShapeType.POLYGON] = (p) =>
    new Polygon(p.pts.map(Vec2_clone));
/** Deep copy of `r`, with cloned pos and size Vec2s. */
export const Rect_clone: CloneDispatchTable[ShapeType.RECTANGLE] = (r) =>
    new Rect(Vec2_clone(r.pos), Vec2_clone(r.size));

/**
 * Deep copy of `c`: every part is cloned via Shape_clone and the transform is
 * cloned, so nothing is shared with the original.
 */
export const Compound_clone: CloneDispatchTable[ShapeType.COMPOUND] = (c) =>
    new CompoundShape(
        c.parts.map((part) => Shape_clone(part)),
        Mat23_clone(c.transform),
    );

const cloneDispatchTable: CloneDispatchTable = {
    [ShapeType.CIRCLE]: Circle_clone,
    [ShapeType.ELLIPSE]: Ellipse_clone,
    [ShapeType.LINE]: Line_clone,
    [ShapeType.POINT]: Point_clone,
    [ShapeType.POLYGON]: Polygon_clone,
    [ShapeType.RECTANGLE]: Rect_clone,
    [ShapeType.COMPOUND]: Compound_clone,
};

/**
 * Deep copy of any shape, dispatched on shape.type; the result has the same
 * class as the input and shares no Vec2s, arrays or transforms with it.
 */
export const Shape_clone = <T extends Shape>(shape: T): T => {
    return cloneDispatchTable[shape.type](shape as any) as any;
};
