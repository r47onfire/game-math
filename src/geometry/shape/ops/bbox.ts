import { abs, max, min, sqrt } from "lib0/math";
import { cos, sin } from "../../../common";
import {
    Vec2,
    Vec2_addComponents_m,
    Vec2_clone,
    Vec2_copy,
    Vec2_set,
    Vec2_subC,
    Vec2_subC_m,
} from "../../../linearAlgebra";
import { deg2rad } from "../../../angle";
import { Rect, Rect_fromPoints } from "../Rect";
import { Shape, ShapeClassForType, ShapeType } from "../Shape";
import { Rect_clone } from "./clone";
import { Shape_transform } from "./transform";

type BboxDispatchTable = {
    [T in ShapeType]: (shape: ShapeClassForType<T>, out?: Rect) => Rect;
};

/**
 * Axis-aligned bounding box of `circle`. If `out` is given it is overwritten in
 * place and returned; otherwise a new Rect is allocated.
 */
export const Circle_bbox: BboxDispatchTable[ShapeType.CIRCLE] = (circle, r) => {
    const { center, radius } = circle;
    if (r) {
        Vec2_addComponents_m(center, -radius, -radius, r.pos);
        r.width = r.height = radius * 2;
        return r;
    } else {
        return new Rect(
            Vec2_subC(center, radius, radius),
            new Vec2(radius * 2),
        );
    }
};

/**
 * Axis-aligned bounding box of the (possibly rotated) `ellipse`. If `out` is
 * given it is overwritten in place and returned; otherwise a new Rect is
 * allocated.
 */
export const Ellipse_bbox: BboxDispatchTable[ShapeType.ELLIPSE] = (
    ellipse,
    r,
) => {
    const { center, radiusX, radiusY } = ellipse;
    if (ellipse.angle == 0) {
        // No rotation, so the semi-major and semi-minor axis give the extends
        if (r) {
            Vec2_addComponents_m(center, -radiusX, -radiusY, r.pos);
            r.width = radiusX * 2;
            r.height = radiusY * 2;
            return r;
        } else {
            return new Rect(
                Vec2_subC_m(center, radiusX, radiusY, new Vec2()),
                new Vec2(radiusX * 2, radiusY * 2),
            );
        }
    } else {
        // Rotation. We need to find the maximum x and y distance from the
        // center of the rotated ellipse
        const angle = deg2rad(ellipse.angle);
        const c = cos(angle);
        const s = sin(angle);
        const ux = radiusX * c;
        const uy = radiusX * s;
        const vx = radiusY * s;
        const vy = radiusY * c;

        const halfwidth = sqrt(ux * ux + vx * vx);
        const halfheight = sqrt(uy * uy + vy * vy);

        if (r) {
            Vec2_addComponents_m(center, -halfwidth, -halfheight, r.pos);
            r.width = halfwidth * 2;
            r.height = halfheight * 2;
            return r;
        } else {
            return new Rect(
                Vec2_subC_m(center, halfwidth, halfheight, new Vec2()),
                new Vec2(halfwidth * 2, halfheight * 2),
            );
        }
    }
};

/**
 * Axis-aligned bounding box of segment `line` (zero width or height for a
 * vertical/horizontal segment). If `out` is given it is overwritten in place
 * and returned; otherwise a new Rect is allocated.
 */
export const Line_bbox: BboxDispatchTable[ShapeType.LINE] = (line, r) => {
    if (r) {
        r.pos.x = min(line.p1.x, line.p2.x);
        r.pos.y = min(line.p1.y, line.p2.y);
        r.width = abs(line.p2.x - line.p1.x);
        r.height = abs(line.p2.y - line.p1.y);
        return r;
    } else {
        return Rect_fromPoints(line.p1, line.p2);
    }
};

/**
 * Zero-size bounding box at `point`. If `out` is given it is overwritten in
 * place and returned; otherwise a new Rect is allocated.
 */
export const Point_bbox: BboxDispatchTable[ShapeType.POINT] = (point, r) => {
    if (r) {
        Vec2_copy(point.pt, r.pos);
        r.width = 0;
        r.height = 0;
        return r;
    }
    return new Rect(Vec2_clone(point.pt), new Vec2());
};

/**
 * Axis-aligned bounding box of the point list `pts`. If `out` is given it is
 * overwritten in place and returned; otherwise a new Rect is allocated. An
 * empty list yields an infinite-size box at (+Infinity, +Infinity).
 */
export const Points_bbox = (pts: Vec2[], out?: Rect) => {
    if (!out) out = new Rect(new Vec2(), new Vec2());
    let x0 = Infinity,
        y0 = Infinity,
        x1 = -Infinity,
        y1 = -Infinity;
    for (let i = 0; i < pts.length; i++) {
        const p = pts[i]!;
        if (p.x < x0) x0 = p.x;
        if (p.y < y0) y0 = p.y;
        if (p.x > x1) x1 = p.x;
        if (p.y > y1) y1 = p.y;
    }
    Vec2_set(out.pos, x0, y0);
    Vec2_set(out.size, x1 - x0, y1 - y0);
    return out;
};

/**
 * Axis-aligned bounding box of `polygon`'s vertices. If `out` is given it is
 * overwritten in place and returned; otherwise a new Rect is allocated.
 */
export const Polygon_bbox: BboxDispatchTable[ShapeType.POLYGON] = (
    polygon,
    r,
) => Points_bbox(polygon.pts, r);

/**
 * Bounding box of `rect` itself: a copy, never `rect` itself. If `out` is given
 * it is overwritten in place and returned; otherwise a new Rect is allocated.
 */
export const Rect_bbox: BboxDispatchTable[ShapeType.RECTANGLE] = (rect, r) => {
    if (r) {
        Vec2_copy(rect.pos, r.pos);
        r.width = rect.width;
        r.height = rect.height;
        return r;
    } else {
        return Rect_clone(rect);
    }
};

/**
 * Axis-aligned bounding box of `compound`'s parts in world space (its transform
 * applied). If `out` is given it is overwritten in place and returned;
 * otherwise a new Rect is allocated. An empty compound yields a zero-size box
 * at the transform origin.
 */
export const Compound_bbox: BboxDispatchTable[ShapeType.COMPOUND] = (
    compound,
    r,
) => {
    const out = r ?? new Rect(new Vec2(), new Vec2());
    let temp: Shape | undefined;
    const partBox = new Rect(new Vec2(), new Vec2());
    let x1 = Infinity,
        y1 = Infinity,
        x2 = -Infinity,
        y2 = -Infinity;
    for (let i = 0; i < compound.parts.length; i++) {
        const part = compound.parts[i]!;
        const b = Shape_bbox(
            (temp = Shape_transform(part, compound.transform, temp)),
            partBox,
        );
        x1 = min(x1, b.pos.x);
        y1 = min(y1, b.pos.y);
        x2 = max(x2, b.pos.x + b.width);
        y2 = max(y2, b.pos.y + b.height);
    }
    if (compound.parts.length === 0) {
        // Empty compound: a zero-size box at the transform origin.
        out.pos.x = compound.transform.e;
        out.pos.y = compound.transform.f;
        out.width = out.height = 0;
        return out;
    }
    out.pos.x = x1;
    out.pos.y = y1;
    out.width = x2 - x1;
    out.height = y2 - y1;
    return out;
};

const bboxDispatchTable: BboxDispatchTable = {
    [ShapeType.CIRCLE]: Circle_bbox,
    [ShapeType.ELLIPSE]: Ellipse_bbox,
    [ShapeType.LINE]: Line_bbox,
    [ShapeType.POINT]: Point_bbox,
    [ShapeType.POLYGON]: Polygon_bbox,
    [ShapeType.RECTANGLE]: Rect_bbox,
    [ShapeType.COMPOUND]: Compound_bbox,
};

/**
 * Axis-aligned bounding box of any shape, dispatched on shape.type. If `out` is
 * given it is overwritten in place and returned; otherwise a new Rect is
 * allocated.
 */
export const Shape_bbox = (shape: Shape, out?: Rect): Rect => {
    return bboxDispatchTable[shape.type](shape as any, out);
};
