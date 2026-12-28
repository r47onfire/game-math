import {
    Vec2,
    Vec2_addC,
    Vec2_copy,
    Vec2_distance_squared,
    Vec2_sub,
} from "../../../linearAlgebra";
import { Point } from "../Point";
import { Shape, ShapeClassForType, ShapeType } from "../Shape";
import { Circle_support, Ellipse_support } from "./support";
import { Shape_transform } from "./transform";

type ClosestPointDispatchTable = {
    [T in ShapeType]: (shape: ShapeClassForType<T>, pt: Vec2) => Vec2;
};

/**
 * Point on `circle`'s boundary in the direction from its center toward `pt`, as
 * a new Vec2. For `pt` outside the circle this is the closest point of the
 * filled disc; for `pt` inside it is the boundary point in that direction, not
 * `pt` itself.
 */
export const Circle_closestPoint: ClosestPointDispatchTable[ShapeType.CIRCLE] =
    (circle, pt) => Circle_support(circle, Vec2_sub(pt, circle.center));

/**
 * Support point of `ellipse` in the direction from its center toward `pt`, as a
 * new Vec2: the boundary point facing `pt`. For `pt` inside the ellipse this is
 * a boundary point, not `pt` itself, and it is the true closest boundary point
 * only on the axes.
 */
export const Ellipse_closestPoint: ClosestPointDispatchTable[ShapeType.ELLIPSE] =
    (ellipse, pt) => Ellipse_support(ellipse, Vec2_sub(pt, ellipse.center));

/**
 * Closest point on segment p1-p2 to p, written into out. The one segment
 * projection every closest-point loop shares (polygon edges, manifold
 * narrowphase), so the clamping/degenerate cases live in one place.
 */
export const closestPointOnSegment = (
    p1: Vec2,
    p2: Vec2,
    p: Vec2,
    out: Vec2,
): Vec2 => {
    const ex = p2.x - p1.x;
    const ey = p2.y - p1.y;
    const lenSq = ex * ex + ey * ey;
    let t = lenSq > 0 ? ((p.x - p1.x) * ex + (p.y - p1.y) * ey) / lenSq : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    out.x = p1.x + t * ex;
    out.y = p1.y + t * ey;
    return out;
};

/** Caller-owned result slot for {@link closestPointOnPolygon}. */
export interface ClosestPolygonPoint {
    /** Index of the closest edge, pts[edge] -> pts[edge + 1]. */
    edge: number;
    distanceSquared: number;
}

/**
 * Closest point on a polygon outline (point list, edges wrap) to pt, written
 * into out; edge index and squared distance go into the caller-owned result so
 * hot loops allocate nothing. Degenerate lists work: 1 point is a point, 2
 * points a segment (both edges coincide).
 */
export const closestPointOnPolygon = (
    pts: Vec2[],
    pt: Vec2,
    out: Vec2,
    result: ClosestPolygonPoint,
): Vec2 => {
    let bestD2 = Infinity;
    let bestEdge = 0;
    // inlined closestPointOnSegment due to hot code
    for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        const ex = b.x - a.x;
        const ey = b.y - a.y;
        const lenSq = ex * ex + ey * ey;
        let t = lenSq > 0 ? ((pt.x - a.x) * ex + (pt.y - a.y) * ey) / lenSq : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = a.x + t * ex;
        const py = a.y + t * ey;
        const dx = px - pt.x;
        const dy = py - pt.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) {
            bestD2 = d2;
            bestEdge = i;
            out.x = px;
            out.y = py;
        }
    }
    result.edge = bestEdge;
    result.distanceSquared = bestD2;
    return out;
};

const closestResult: ClosestPolygonPoint = { edge: 0, distanceSquared: 0 };

/** Closest point on segment `line` to `pt`, as a new Vec2. */
export const Line_closestPoint: ClosestPointDispatchTable[ShapeType.LINE] = (
    line,
    pt,
) => closestPointOnSegment(line.p1, line.p2, pt, new Vec2());

/**
 * The point itself: returns `point.pt` directly (aliased, not a copy), ignoring
 * the query point.
 */
export const Point_closestPoint = (point: Point) => point.pt;

/**
 * Closest point on `polygon`'s outline (edges only, not the interior) to `pt`,
 * as a new Vec2. A `pt` inside the polygon gets the nearest edge point, not
 * itself.
 */
export const Polygon_closestPoint: ClosestPointDispatchTable[ShapeType.POLYGON] =
    (polygon, pt) =>
        closestPointOnPolygon(polygon.pts, pt, new Vec2(), closestResult);

/**
 * Closest point of the filled `rect` to `pt`. Aliasing: a `pt` inside returns
 * `pt` itself, and the top-left corner case returns `rect.pos` itself; other
 * cases allocate a new Vec2.
 */
export const Rect_closestPoint: ClosestPointDispatchTable[ShapeType.RECTANGLE] =
    (rect, pt) => {
        const above = pt.y < rect.pos.y;
        const notBelow = pt.y < rect.pos.y + rect.height;
        // to the left
        if (pt.x < rect.pos.x) {
            if (above) return rect.pos; // above and to the left
            if (notBelow) return new Vec2(rect.pos.x, pt.y); // to the left
            return Vec2_addC(rect.pos, 0, rect.height); // below and to the left
        }
        // center section
        if (pt.x < rect.pos.x + rect.width) {
            if (above) return new Vec2(pt.x, rect.pos.y); // above
            if (notBelow) return pt; // inside
            return new Vec2(pt.x, rect.pos.y + rect.height); // below
        }
        // to the right
        if (above) return Vec2_addC(rect.pos, rect.width, 0); // above and to the right
        if (notBelow) return new Vec2(rect.pos.x + rect.width, pt.y); // to the right
        return Vec2_addC(rect.pos, rect.width, rect.height); // below and to the right
    };

/**
 * Closest point among `compound`'s parts in world space (its transform
 * applied), using each part's own closest-point rule, as a new Vec2. An empty
 * compound returns the transform origin.
 */
export const Compound_closestPoint: ClosestPointDispatchTable[ShapeType.COMPOUND] =
    (compound, pt) => {
        // copy to prevent aliasing
        const best = new Vec2(compound.transform.e, compound.transform.f);
        let bestDistance = Infinity;
        let temp: Shape | undefined;
        for (let i = 0; i < compound.parts.length; i++) {
            const part = compound.parts[i]!;
            const closest = Shape_closestPoint(
                (temp = Shape_transform(part, compound.transform, temp)),
                pt,
            );
            const distance = Vec2_distance_squared(pt, closest);
            if (distance < bestDistance) {
                bestDistance = distance;
                Vec2_copy(closest, best);
            }
        }
        return best;
    };

const closestPointDispatchTable: ClosestPointDispatchTable = {
    [ShapeType.CIRCLE]: Circle_closestPoint,
    [ShapeType.ELLIPSE]: Ellipse_closestPoint,
    [ShapeType.LINE]: Line_closestPoint,
    [ShapeType.POINT]: Point_closestPoint,
    [ShapeType.POLYGON]: Polygon_closestPoint,
    [ShapeType.RECTANGLE]: Rect_closestPoint,
    [ShapeType.COMPOUND]: Compound_closestPoint,
};

/**
 * Closest point of any shape to `pt`, dispatched on shape.type. The exact
 * meaning (filled vs outline, aliasing) follows the per-shape variant.
 */
export const Shape_closestPoint = (shape: Shape, pt: Vec2) => {
    return closestPointDispatchTable[shape.type](shape as any, pt);
};
