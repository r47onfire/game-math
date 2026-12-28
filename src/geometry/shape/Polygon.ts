import { last } from "lib0/array";
import {
    Vec2,
    Vec2_cross,
    Vec2_dot,
    Vec2_length_squared,
    Vec2_lerp,
    Vec2_sub,
    Vec2_sub_m,
} from "../../linearAlgebra";
import { Line } from "./Line";
import { ShapeType, TaggedWithShape } from "./Shape";
import { Line_raycast } from "./ops";

/**
 * A polygon through `pts` in order; the closing edge from the last point back
 * to the first is implicit. The constructor stores the array and its Vec2s as
 * given (no clone). Throws if fewer than 3 points are given. Either winding is
 * accepted; concave polygons are allowed, though some ops assume convexity (see
 * their docs).
 */
export class Polygon implements TaggedWithShape {
    readonly type = ShapeType.POLYGON;
    pts: [Vec2, Vec2, Vec2, ...Vec2[]];
    // center: Vec2;
    constructor(pts: Vec2[]) {
        if (pts.length < 3) {
            throw new Error("Polygons should have at least 3 vertices");
        }
        this.pts = pts as [Vec2, Vec2, Vec2, ...Vec2[]];
        // const center = this.center = new Vec2();
        // for (let i = 1; i < pts.length; i++) {
        //     Vec2_add_m(center, pts[i]!, center);
        // }
        // Vec2_scale_sv_m(center, 1 / pts.length, center);
    }
}

/**
 * Split `polygon` by the infinite line through `a` and `b` into the part on
 * each side.
 *
 * @param polygon - Polygon to cut; not mutated, and its vertices are shared
 *   (not cloned) into the results.
 * @param a - A point on the cut line.
 * @param b - A second point on the cut line; direction a -> b decides which
 *   side is which: result[0] is the side where cross(b - a, p - a) > 0 (the
 *   left side in math orientation, right side on a y-down screen), result[1] is
 *   the other side, including points exactly on the line.
 * @param srcUv - Optional per-vertex UVs parallel to polygon.pts.
 * @param dstUv - Optional pair of arrays that receive the UVs for result[0] and
 *   result[1], appended in vertex order, with cut intersections linearly
 *   interpolated. Only used when `srcUv` is also given; not cleared first.
 * @returns [side0, side1]; a side with no vertices is null. Both sides share
 *   the same intersection Vec2 objects where the cut crosses an edge.
 */
export const Polygon_cut = (
    polygon: Polygon,
    a: Vec2,
    b: Vec2,
    srcUv?: Vec2[],
    dstUv?: [Vec2[], Vec2[]],
): [Polygon | null, Polygon | null] => {
    const left: Vec2[] = [];
    const right: Vec2[] = [];
    const ab = Vec2_sub(b, a);
    const pts = polygon.pts;
    const ap = Vec2_sub(last(pts), a);
    let wasLeft = Vec2_cross(ab, ap) > 0;
    const line = new Line(new Vec2(), new Vec2());
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const p = pts[i]!,
            q = pts[j]!;
        Vec2_sub_m(p, a, ap);
        const isLeft = Vec2_cross(ab, ap) > 0;
        if (wasLeft != isLeft) {
            // Since the points are on opposite sides of the line, we know they intersect
            line.p1 = q;
            line.p2 = p;
            const intersection: Vec2 = Line_raycast(line, a, ab)!.point;
            left.push(intersection);
            right.push(intersection);
            if (srcUv && dstUv) {
                const uv1 = i === 0 ? last(srcUv) : srcUv[i - 1]!;
                const uv2 = srcUv[i]!;
                const ab = Vec2_sub(p, q);
                const ac = Vec2_sub(intersection, q);
                const alpha = Vec2_dot(ac, ab) / Vec2_length_squared(ab);
                const uv = Vec2_lerp(uv1, uv2, alpha);
                dstUv[0].push(uv);
                dstUv[1].push(uv);
            }
            wasLeft = isLeft;
        }
        (isLeft ? left : right).push(p);
        if (srcUv && dstUv) {
            (isLeft ? dstUv[0] : dstUv[1]).push(srcUv[i]!);
        }
    }
    return [
        left.length ? new Polygon(left) : null,
        right.length ? new Polygon(right) : null,
    ];
};
