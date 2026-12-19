import { sqrt } from "lib0/math";
import {
    Vec2,
    Vec2_add_m,
    Vec2_clone,
    Vec2_dot,
    Vec2_rotate_a_m,
    Vec2_scale_sv_m,
    Vec2_unit_i,
} from "../../../linearAlgebra";
import { deg2rad } from "../../../misc";
import { Point } from "../Point";
import { Rect_points } from "../Rect";
import { Shape, ShapeClassForType, ShapeType } from "../Shape";
import { Shape_transform } from "./transform";

type SupportDispatchTable = {
    [T in ShapeType]: (shape: ShapeClassForType<T>, direction: Vec2) => Vec2;
};
type GJKCenterDispatchTable = {
    [T in ShapeType]: (shape: ShapeClassForType<T>) => Vec2;
};

export const Circle_support: SupportDispatchTable[ShapeType.CIRCLE] = (
    circle,
    direction,
) => {
    const s = Vec2_unit_i(Vec2_clone(direction));
    Vec2_scale_sv_m(s, circle.radius, s);
    Vec2_add_m(s, circle.center, s);
    return s;
};
export const Circle_gjkCenter: GJKCenterDispatchTable[ShapeType.CIRCLE] = (
    circle,
) => circle.center;

export const Ellipse_support: SupportDispatchTable[ShapeType.ELLIPSE] = (
    ellipse,
    direction,
) => {
    const { angle, center, radiusX, radiusY } = ellipse;
    // Support point of an ellipse: center + R * (rx^2 dx, ry^2 dy) /
    // sqrt((rx dx)^2 + (ry dy)^2) in the ellipse's frame. (Scaling the
    // unit direction componentwise, as Kaplay does, is not the support
    // point except on the axes.)
    const d = Vec2_clone(direction);
    if (angle !== 0.0) Vec2_rotate_a_m(d, -deg2rad(angle), d);
    const denom = sqrt((radiusX * d.x) ** 2 + (radiusY * d.y) ** 2) || 1;
    d.x = (radiusX * radiusX * d.x) / denom;
    d.y = (radiusY * radiusY * d.y) / denom;
    if (angle !== 0.0) Vec2_rotate_a_m(d, deg2rad(angle), d);
    Vec2_add_m(d, center, d);
    return d;
};
export const Ellipse_gjkCenter: GJKCenterDispatchTable[ShapeType.ELLIPSE] = (
    ellipse,
) => ellipse.center;

export const Line_support: SupportDispatchTable[ShapeType.LINE] = (
    line,
    direction,
) => {
    const { p1, p2 } = line;
    return Vec2_dot(p1, direction) > Vec2_dot(p2, direction) ? p1 : p2;
};
export const Line_gjkCenter: GJKCenterDispatchTable[ShapeType.LINE] = (
    line,
) => {
    return new Vec2((line.p1.x + line.p2.x) / 2, (line.p1.y + line.p2.y) / 2);
};

export const Point_support = (p: Point) => p.pt;
export const Point_gjkCenter = Point_support;

const Polygon_support_helper = (pts: Vec2[], direction: Vec2) => {
    let maxPoint!: Vec2;
    let maxDistance = -Infinity;
    for (let i = 0; i < pts.length; i++) {
        const vertex = pts[i]!;
        const distance = Vec2_dot(vertex, direction);
        if (distance > maxDistance) {
            maxDistance = distance;
            maxPoint = vertex;
        }
    }
    return maxPoint;
};
export const Polygon_support: SupportDispatchTable[ShapeType.POLYGON] = (
    polygon,
    direction,
) => {
    return Polygon_support_helper(polygon.pts, direction);
};
export const Polygon_gjkCenter: GJKCenterDispatchTable[ShapeType.POLYGON] = (
    poly,
) => poly.pts[0];

export const Rect_support: SupportDispatchTable[ShapeType.RECTANGLE] = (
    rect,
    direction,
) => {
    return Polygon_support_helper(Rect_points(rect), direction);
};
export const Rect_gjkCenter: GJKCenterDispatchTable[ShapeType.RECTANGLE] = (
    rect,
) => rect.pos;

export const Compound_support: SupportDispatchTable[ShapeType.COMPOUND] = (
    compound,
    direction,
) => {
    // Owned copy: support points can reference the reused temp shape,
    // which the next part's transform would mutate.
    const best = new Vec2();
    let bestDistance = -Infinity;
    let temp: Shape | undefined;
    for (let i = 0; i < compound.parts.length; i++) {
        const part = compound.parts[i]!;
        const support = Shape_support(
            (temp = Shape_transform(part, compound.transform, temp)),
            direction,
        );
        const distance = Vec2_dot(support, direction);
        if (distance > bestDistance) {
            bestDistance = distance;
            best.x = support.x;
            best.y = support.y;
        }
    }
    if (bestDistance === -Infinity) {
        // Empty compound: the transform origin.
        best.x = compound.transform.e;
        best.y = compound.transform.f;
    }
    return best;
};
export const Compound_gjkCenter: GJKCenterDispatchTable[ShapeType.COMPOUND] = (
    compound,
) => {
    const first = compound.parts[0];
    if (!first) return new Vec2(compound.transform.e, compound.transform.f);
    return Shape_gjkCenter(Shape_transform(first, compound.transform));
};

const supportDispatchTable: SupportDispatchTable = {
    [ShapeType.CIRCLE]: Circle_support,
    [ShapeType.ELLIPSE]: Ellipse_support,
    [ShapeType.LINE]: Line_support,
    [ShapeType.POINT]: Point_support,
    [ShapeType.POLYGON]: Polygon_support,
    [ShapeType.RECTANGLE]: Rect_support,
    [ShapeType.COMPOUND]: Compound_support,
};

const gjkCenterDispatchTable: GJKCenterDispatchTable = {
    [ShapeType.CIRCLE]: Circle_gjkCenter,
    [ShapeType.ELLIPSE]: Ellipse_gjkCenter,
    [ShapeType.LINE]: Line_gjkCenter,
    [ShapeType.POINT]: Point_gjkCenter,
    [ShapeType.POLYGON]: Polygon_gjkCenter,
    [ShapeType.RECTANGLE]: Rect_gjkCenter,
    [ShapeType.COMPOUND]: Compound_gjkCenter,
};

export const Shape_support = (shape: Shape, direction: Vec2) => {
    return supportDispatchTable[shape.type](shape as any, direction);
};

export const Shape_gjkCenter = (shape: Shape) => {
    return gjkCenterDispatchTable[shape.type](shape as any);
};
