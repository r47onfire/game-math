import { abs, max, min, sign } from "lib0/math";
import {
    Vec2,
    Vec2_dot,
    Vec2_normal,
    Vec2_scale_sv,
    Vec2_sub,
    Vec2_unit_i,
} from "../../linearAlgebra";
import { Polygon, Rect_points, Shape, Shape_bbox, ShapeType } from "../shape";

/**
 * Result of a SAT intersection test. `normal` is a unit vector and `distance`
 * the penetration depth: translating the first polygon by normal * distance is
 * the smallest move that separates it from the second (the opposite sign
 * convention from Manifold, whose normal points from A to B).
 */
export type SatResult = {
    normal: Vec2;
    distance: number;
};

const ensurePolygon = (shape: Shape): Polygon => {
    return shape.type === ShapeType.POLYGON
        ? (shape as Polygon)
        : new Polygon(Rect_points(Shape_bbox(shape)));
};

/**
 * SAT intersection test for arbitrary shapes. Polygons are used as-is; every
 * other shape (including Rect, exactly) is replaced by its axis-aligned
 * bounding box, so circles/ellipses/lines/compounds are tested as their AABB,
 * not their true outline.
 *
 * @returns The SatResult for the (possibly approximated) polygons, or null if
 *   they do not overlap. See sat.
 */
export const satShapeIntersection = (shape1: Shape, shape2: Shape) =>
    sat(ensurePolygon(shape1), ensurePolygon(shape2));

/**
 * Separating-axis test for two convex polygons (concave input can report false
 * intersections, since only edge axes of the given vertices are tested).
 *
 * @param p1 - First polygon.
 * @param p2 - Second polygon.
 * @returns Null if a separating axis exists, including when the polygons merely
 *   touch (zero overlap). Otherwise the minimum translation that separates p1
 *   from p2, as a SatResult.
 */
export const sat = (p1: Polygon, p2: Polygon): SatResult | null => {
    let overlap = Infinity;
    let result: SatResult | null = null;
    for (const poly of [p1, p2]) {
        const pts = poly.pts,
            len = pts.length;
        for (let i = 0, j = len - 1; i < len; j = i++) {
            const a = poly.pts[j]!;
            const b = poly.pts[i]!;
            const axisProj = Vec2_unit_i(Vec2_normal(Vec2_sub(b, a)));
            let min1 = Infinity;
            let max1 = -Infinity;
            for (let k = 0; k < p1.pts.length; k++) {
                const q = Vec2_dot(p1.pts[k]!, axisProj);
                min1 = min(min1, q);
                max1 = max(max1, q);
            }
            let min2 = Infinity;
            let max2 = -Infinity;
            for (let k = 0; k < p2.pts.length; k++) {
                const q = Vec2_dot(p2.pts[k]!, axisProj);
                min2 = min(min2, q);
                max2 = max(max2, q);
            }
            const o = min(max1, max2) - max(min1, min2);
            if (o <= 0) {
                return null;
            }
            // Compare the distance needed to separate the shapes on this
            // axis, not the length of the overlap: when one projection
            // contains the other the two differ.
            const o1 = max2 - min1;
            const o2 = min2 - max1;
            const axisOverlap = abs(o1) < abs(o2) ? o1 : o2;
            if (abs(axisOverlap) < abs(overlap)) {
                overlap = axisOverlap;
                if (!result) {
                    result = {
                        normal:
                            overlap !== 0
                                ? Vec2_scale_sv(axisProj, sign(overlap))
                                : Vec2_scale_sv(axisProj, sign(min1 - max2)),
                        distance: abs(overlap),
                    };
                } else {
                    const s = overlap !== 0 ? sign(overlap) : sign(min1 - max2);
                    result.normal.x = s * axisProj.x;
                    result.normal.y = s * axisProj.y;
                    result.distance = abs(overlap);
                }
            }
        }
    }
    return result;
};
