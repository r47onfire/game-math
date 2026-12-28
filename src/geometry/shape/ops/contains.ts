import { cos, sin } from "../../../common";
import {
    Vec2,
    Vec2_cross,
    Vec2_distance_squared,
    Vec2_dot,
    Vec2_equals,
    Vec2_length_squared,
    Vec2_sub,
} from "../../../linearAlgebra";
import { deg2rad } from "../../../misc";
import { Line } from "../Line";
import { Point } from "../Point";
import { Polygon } from "../Polygon";
import { Shape, ShapeClassForType, ShapeType } from "../Shape";
import { Shape_transform } from "./transform";

type ContainsDispatchTable = {
    [T in ShapeType]: (
        shape: ShapeClassForType<T>,
        point: Vec2,
        includeBorder?: boolean,
    ) => boolean;
};

/**
 * `a < b`, or `a <= b` when `orEqualTo` is true. The shared border test for the
 * contains variants.
 */
export const lessThan = (a: number, b: number, orEqualTo: boolean) =>
    orEqualTo ? a <= b : a < b;

/**
 * True if `point` is in `circle`, comparing the squared distance from the
 * center against `circle.radius` (not radius squared): <= when `includeBorder`
 * is true (the default), < when false.
 */
export const Circle_contains: ContainsDispatchTable[ShapeType.CIRCLE] = (
    circle,
    point,
    includeBorder = true,
) =>
    lessThan(
        Vec2_distance_squared(circle.center, point),
        circle.radius,
        includeBorder,
    );

/**
 * True if `point` is inside the (possibly rotated) `ellipse`; the border counts
 * when `includeBorder` is true (the default), and is excluded when false.
 */
export const Ellipse_contains: ContainsDispatchTable[ShapeType.ELLIPSE] = (
    ellipse,
    point,
    includeBorder = true,
) => {
    // Both methods work, but the second one is faster
    /*point = Vec2_sub(point, ellipse.center);
    point = Mat2_transformPoint(Mat2_inverse(Ellipse_toMat2(ellipse)), point);
    return Circle_contains(Circle_UNIT_DISC, point, includeBorder) */
    const { center, radiusX, radiusY } = ellipse;
    point = Vec2_sub(point, center);
    const angle = deg2rad(ellipse.angle);
    const c = cos(angle);
    const s = sin(angle);
    const vx = point.x * c + point.y * s;
    const vy = -point.x * s + point.y * c;
    return lessThan(
        (vx * vx) / (radiusX * radiusX) + (vy * vy) / (radiusY * radiusY),
        1,
        includeBorder,
    );
};

/**
 * True if `pt` lies exactly on segment `line`, endpoints included. The test is
 * exact, so near-misses from floating point rounding do not count. There is no
 * border flag, since the entire line is border.
 */
export const Line_contains = (line: Line, pt: Vec2) => {
    const v1 = Vec2_sub(pt, line.p1);
    const v2 = Vec2_sub(line.p2, line.p1);

    // Check if sine is 0, in that case lines are parallel.
    // If not parallel, the point cannot lie on the line.
    if (Vec2_cross(v1, v2) !== 0) {
        return false;
    }

    // Scalar projection of v1 on v2
    const t = Vec2_dot(v1, v2) / Vec2_length_squared(v2);
    // Since t is fraction distance of pt from line.p1 on the line,
    // it should be between 0% and 100%
    return t >= 0 && t <= 1;
};

/** True if `pt` is exactly equal to `point.pt`. */
export const Point_contains = (point: Point, pt: Vec2) =>
    Vec2_equals(point.pt, pt);

// https://wrfranklin.org/Research/Short_Notes/pnpoly.html
/**
 * True if `pt` is inside `polygon` (even-odd ray cast, either winding, concave
 * allowed). Points exactly on an edge may report either way; there is no border
 * flag, and a dispatch-level includeBorder argument is ignored.
 */
export const Polygon_contains = (poly: Polygon, pt: Vec2) => {
    let inside = false;
    const p = poly.pts,
        l = p.length;
    for (let i = 0, j = l - 1; i < l; j = i++) {
        if (
            p[i]!.y > pt.y != p[j]!.y > pt.y &&
            pt.x <
                ((p[j]!.x - p[i]!.x) * (pt.y - p[i]!.y)) / (p[j]!.y - p[i]!.y) +
                    p[i]!.x
        )
            inside = !inside;
    }
    return inside;
};

/**
 * True if `pt` is inside `rect`; all four edges count when `includeEdge` is
 * true (the default), and are excluded when false.
 */
export const Rect_contains: ContainsDispatchTable[ShapeType.RECTANGLE] = (
    r,
    pt,
    includeEdge = true,
) => {
    return (
        lessThan(r.pos.x, pt.x, includeEdge) &&
        lessThan(pt.x, r.pos.x + r.width, includeEdge) &&
        lessThan(r.pos.y, pt.y, includeEdge) &&
        lessThan(pt.y, r.pos.y + r.height, includeEdge)
    );
};

/**
 * True if `pt` is inside any part of `compound` in world space (its transform
 * applied). `includeBorder` (default true) is forwarded to each part; parts
 * without a border concept ignore it. An empty compound contains nothing.
 */
export const Compound_contains: ContainsDispatchTable[ShapeType.COMPOUND] = (
    compound,
    pt,
    includeBorder = true,
) => {
    let temp: Shape | undefined;
    for (let i = 0; i < compound.parts.length; i++) {
        const part = compound.parts[i]!;
        if (
            Shape_contains(
                (temp = Shape_transform(part, compound.transform, temp)),
                pt,
                includeBorder,
            )
        )
            return true;
    }
    return false;
};

const containsDispatchTable: ContainsDispatchTable = {
    [ShapeType.CIRCLE]: Circle_contains,
    [ShapeType.ELLIPSE]: Ellipse_contains,
    [ShapeType.LINE]: Line_contains,
    [ShapeType.POINT]: Point_contains,
    [ShapeType.POLYGON]: Polygon_contains,
    [ShapeType.RECTANGLE]: Rect_contains,
    [ShapeType.COMPOUND]: Compound_contains,
};

/**
 * True if `pt` is inside any shape, dispatched on shape.type. `includeBorder`
 * defaults to true in the variants that support it; Line, Point and Polygon
 * ignore it.
 */
export const Shape_contains = (
    shape: Shape,
    pt: Vec2,
    includeBorder?: boolean,
) => {
    return containsDispatchTable[shape.type](shape as any, pt, includeBorder);
};
