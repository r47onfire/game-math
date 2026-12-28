import { abs } from "lib0/math";
import { PI } from "../../../common";
import { Shape, ShapeClassForType, ShapeType } from "../Shape";
import { Shape_transform } from "./transform";

type AreaDispatchTable = {
    [T in ShapeType]: (shape: ShapeClassForType<T>) => number;
};

/** Area of `circle`: PI * radius^2. */
export const Circle_area: AreaDispatchTable[ShapeType.CIRCLE] = (circle) =>
    circle.radius ** 2 * PI;

/** Area of `ellipse`: PI * radiusX * radiusY (rotation does not matter). */
export const Ellipse_area: AreaDispatchTable[ShapeType.ELLIPSE] = (ellipse) =>
    ellipse.radiusX * ellipse.radiusY * PI;

/** Area of a line segment: always 0. */
export const Line_area = () => 0 as const;

/** Area of a point: always 0. Same function as Line_area. */
export const Point_area = Line_area;

/**
 * Area enclosed by `polygon` (shoelace formula, absolute value, so either
 * winding works). For a self-intersecting polygon this is the net signed area
 * magnitude, not the covered area.
 */
export const Polygon_area: AreaDispatchTable[ShapeType.POLYGON] = (polygon) => {
    let total = 0;
    const l = polygon.pts.length;
    for (let i = 0; i < l; i++) {
        const p1 = polygon.pts[i]!;
        const p2 = polygon.pts[(i + 1) % l]!;
        total += p1.x * p2.y - p2.x * p1.y;
    }
    return abs(total / 2);
};

/** Area of `rect`: width * height (signed if a size component is negative). */
export const Rect_area: AreaDispatchTable[ShapeType.RECTANGLE] = (rect) =>
    rect.width * rect.height;

/**
 * Sum of the areas of `compound`'s parts after applying its transform, so
 * transform scale counts. Overlapping parts are double-counted.
 */
export const Compound_area: AreaDispatchTable[ShapeType.COMPOUND] = (
    compound,
) => {
    // Sum of the transformed parts, so transform scale counts. Overlapping
    // parts double-count, same as summing fixture areas in Box2D.
    let total = 0;
    for (let i = 0; i < compound.parts.length; i++) {
        const part = compound.parts[i]!;
        total += Shape_area(Shape_transform(part, compound.transform));
    }
    return total;
};

const areaDispatchTable: AreaDispatchTable = {
    [ShapeType.CIRCLE]: Circle_area,
    [ShapeType.ELLIPSE]: Ellipse_area,
    [ShapeType.LINE]: Line_area,
    [ShapeType.POINT]: Point_area,
    [ShapeType.POLYGON]: Polygon_area,
    [ShapeType.RECTANGLE]: Rect_area,
    [ShapeType.COMPOUND]: Compound_area,
};

/** Area of any shape, dispatched on shape.type. See the per-shape variants. */
export const Shape_area = (shape: Shape) => {
    return areaDispatchTable[shape.type](shape as any);
};
