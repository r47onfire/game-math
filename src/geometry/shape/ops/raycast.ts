import { last } from "lib0/array";
import { abs, floor, max, min, sign, sqrt } from "lib0/math";
import {
    Mat2_fromRotation,
    Mat2_fromScale,
    Mat2_inverse,
    Mat2_transformPoint,
    V2_ZERO,
    Vec2,
    Vec2_add,
    Vec2_addScaled_m,
    Vec2_cross,
    Vec2_distance,
    Vec2_dot,
    Vec2_length,
    Vec2_length_squared,
    Vec2_normal,
    Vec2_scale_sv,
    Vec2_scale_sv_m,
    Vec2_sub,
    Vec2_unit_i,
} from "../../../linearAlgebra";
import { Degrees, deg2rad } from "../../../angle";
import { Circle } from "../Circle";
import { Ellipse_toMat2 } from "../Ellipse";
import { Line } from "../Line";
import { Shape, ShapeClassForType, ShapeType } from "../Shape";
import { Shape_transform } from "./transform";

/**
 * A raycast hit. `fraction` is the parameter t where the hit point is origin +
 * t * direction (so 0 at the origin, 1 at origin + direction; the direction
 * need not be normalized; though if it is, then `fraction` is simply the
 * distance). `point` is that hit point and `normal` the unit surface normal
 * there, facing against the ray. `gridPos` is only set by raycastGrid: the grid
 * cell that was hit.
 */
export type RaycastHit = {
    fraction: number;
    normal: Vec2;
    point: Vec2;
    gridPos?: Vec2;
};

/** A raycast hit, or null for no hit within the ray segment. */
export type RaycastResult = RaycastHit | null;

type RaycastDispatchTable = {
    [T in ShapeType]: (
        shape: ShapeClassForType<T>,
        origin: Vec2,
        direction: Vec2,
    ) => RaycastResult;
};

/**
 * Cast the ray segment origin -> origin + direction against the filled
 * `circle`.
 *
 * @returns The nearest hit with fraction in [0, 1] (endpoints included), or
 *   null. If the origin is inside, the exit point is reported with the normal
 *   flipped to face against the ray. A zero direction never hits.
 */
export const Circle_raycast: RaycastDispatchTable[ShapeType.CIRCLE] = (
    circle,
    origin,
    direction,
) => {
    const a = origin;
    const c = circle.center;
    const ab = direction;
    const A = Vec2_length_squared(ab);
    const centerToOrigin = Vec2_sub(a, c);
    const B = 2 * Vec2_dot(ab, centerToOrigin);
    const C =
        Vec2_length_squared(centerToOrigin) - circle.radius * circle.radius;
    // Calculate the discriminant of ax^2 + bx + c
    const disc = B * B - 4 * A * C;
    // No root
    if (A <= Number.EPSILON || disc < 0) {
        return null;
    }
    let t: number | null = null;
    // One possible root
    if (disc == 0) {
        const t0 = -B / (2 * A);
        if (t0 >= 0 && t0 <= 1) {
            t = t0;
        }
    }
    // Two possible roots
    else {
        const t1 = (-B + sqrt(disc)) / (2 * A);
        const t2 = (-B - sqrt(disc)) / (2 * A);
        if (t1 >= 0 && t1 <= 1) {
            t = t1;
        }
        if (t2 >= 0 && t2 <= 1) {
            t = min(t2, t ?? t2);
        }
    }
    if (t != null) {
        const point = Vec2_addScaled_m(a, ab, t, new Vec2());
        const normal = Vec2_unit_i(Vec2_sub(point, c));
        // Origin inside the circle: the normal faces against the ray,
        // same convention as the other shapes. (kaplay #1122)
        if (C < 0) Vec2_scale_sv_m(normal, -1, normal);
        return {
            point: point,
            normal: normal,
            fraction: t,
        };
    }
    return null;
};

/**
 * Cast the ray segment origin -> origin + direction against the filled,
 * possibly rotated `ellipse` (via unit-circle space).
 *
 * @returns The nearest hit with fraction in [0, 1], or null. If the origin is
 *   inside, the exit point is reported with the normal flipped to face against
 *   the ray.
 */
export const Ellipse_raycast: RaycastDispatchTable[ShapeType.ELLIPSE] = (
    ellipse,
    origin,
    direction,
) => {
    // Transforms from unit circle to rotated ellipse
    const T = Ellipse_toMat2(ellipse);
    // Transforms from rotated ellipse to unit circle
    const TI = Mat2_inverse(T);
    // Transform both origin and direction into the unit circle coordinate system
    const T_origin = Mat2_transformPoint(TI, Vec2_sub(origin, ellipse.center));
    const T_direction = Mat2_transformPoint(TI, direction);
    // Raycast as if we have a circle
    const result = Circle_raycast(
        new Circle(V2_ZERO, 1),
        T_origin,
        T_direction,
    );
    if (!result) return null;
    const R = Mat2_fromRotation(deg2rad(-ellipse.angle as Degrees));
    const S = Mat2_fromScale(ellipse.radiusX, ellipse.radiusY);
    // Scale the point so we have a point on the un-rotated ellipse
    const p = Mat2_transformPoint(S, result.point);
    // transform the result point to the coordinate system of the rotated ellipse
    const point = Vec2_add(
        Mat2_transformPoint(T, result.point),
        ellipse.center,
    );
    const fraction = Vec2_distance(point, origin) / Vec2_length(direction);
    const normal = Vec2_unit_i(
        Mat2_transformPoint(
            R,
            new Vec2(ellipse.radiusY ** 2 * p.x, ellipse.radiusX ** 2 * p.y),
        ),
    );
    // Origin inside the ellipse: flip, as with the circle. (kaplay #1122)
    if (Vec2_dot(T_origin, T_origin) < 1.0) Vec2_scale_sv_m(normal, -1, normal);
    return {
        point: point,
        normal: normal,
        fraction,
    };
};

/**
 * Cast the ray segment origin -> origin + direction against segment `line`.
 *
 * @returns The crossing hit, with the normal facing against the ray, or null.
 *   Both parameters must lie strictly between 0 and 1, so touching an endpoint
 *   of either segment, and parallel/collinear overlap, never hit.
 */
export const Line_raycast: RaycastDispatchTable[ShapeType.LINE] = (
    line,
    origin,
    direction,
) => {
    const a = origin;
    const c = line.p1;
    const d = line.p2;
    const ab = direction;
    const cd = Vec2_sub(d, c);
    const abXcd = Vec2_cross(ab, cd);
    // If parallel, no intersection
    if (abs(abXcd) < Number.EPSILON) {
        return null;
    }
    const ac = Vec2_sub(c, a);
    const s = Vec2_cross(ac, cd) / abXcd;
    // Outside the ray
    if (s <= 0 || s >= 1) {
        return null;
    }
    // Outside the line
    const t = Vec2_cross(ac, ab) / abXcd;
    if (t <= 0 || t >= 1) {
        return null;
    }

    const normal = Vec2_unit_i(Vec2_normal(cd));
    if (Vec2_dot(direction, normal) > 0) {
        Vec2_scale_sv_m(normal, -1, normal);
    }

    return {
        point: Vec2_addScaled_m(a, ab, s, new Vec2()),
        normal,
        fraction: s,
    };
};

/**
 * Cast against a point shape: always null, even for a direct hit (a point has
 * no surface normal).
 */
export const Point_raycast: RaycastDispatchTable[ShapeType.POINT] = (
    _point,
    _origin,
    _direction,
) => {
    // TODO: if it's a direct hit, return the point
    // but normal will be undefined???
    return null;
};

/**
 * Cast the ray segment origin -> origin + direction against `polygon`'s
 * outline, edge by edge via Line_raycast.
 *
 * @returns The nearest edge hit, or null. Because Line_raycast is strict, hits
 *   exactly at a vertex are missed; an origin inside reports the exit edge.
 */
export const Polygon_raycast: RaycastDispatchTable[ShapeType.POLYGON] = (
    polygon,
    origin,
    direction,
) => {
    const points = polygon.pts;
    let minHit = null;
    let prev = last(points);
    for (let i = 0; i < points.length; i++) {
        const cur = points[i]!;
        const hit = Line_raycast(new Line(prev, cur), origin, direction);
        if (hit && (!minHit || minHit.fraction > hit.fraction)) {
            minHit = hit;
        }
        prev = cur;
    }

    return minHit;
};

/**
 * Cast the ray segment origin -> origin + direction against the filled
 * axis-aligned `rect` (slab test).
 *
 * @returns The entry hit with fraction in [0, 1], or null. If the origin is
 *   inside, the exit face is reported (when within the segment) with the normal
 *   still facing against the ray; a segment lying entirely inside the rect
 *   therefore reports null.
 */
export const Rect_raycast: RaycastDispatchTable[ShapeType.RECTANGLE] = (
    rect,
    origin,
    direction,
) => {
    let tMin = -Infinity,
        tMax = Infinity;
    let entryNormal: Vec2 | undefined;
    let exitNormal: Vec2 | undefined;

    if (direction.x === 0) {
        if (origin.x < rect.pos.x || origin.x > rect.pos.x + rect.width) {
            return null;
        }
    } else {
        const tx1 = (rect.pos.x - origin.x) / direction.x;
        const tx2 = (rect.pos.x + rect.width - origin.x) / direction.x;
        const nearX = min(tx1, tx2);
        const farX = max(tx1, tx2);
        if (nearX > tMin) {
            tMin = nearX;
            entryNormal = new Vec2(-sign(direction.x), 0);
        }
        if (farX < tMax) {
            tMax = farX;
            exitNormal = new Vec2(-sign(direction.x), 0);
        }
    }

    if (direction.y === 0) {
        if (origin.y < rect.pos.y || origin.y > rect.pos.y + rect.height) {
            return null;
        }
    } else {
        const ty1 = (rect.pos.y - origin.y) / direction.y;
        const ty2 = (rect.pos.y + rect.height - origin.y) / direction.y;
        const nearY = min(ty1, ty2);
        const farY = max(ty1, ty2);
        if (nearY > tMin) {
            tMin = nearY;
            entryNormal = new Vec2(0, -sign(direction.y));
        }
        if (farY < tMax) {
            tMax = farY;
            exitNormal = new Vec2(0, -sign(direction.y));
        }
    }

    if (tMax >= tMin && tMax >= 0 && tMin <= 1) {
        // Origin inside the rect (tMin < 0): report the exit face, with
        // the normal still facing against the ray. (kaplay #1122)
        const t = tMin < 0 ? tMax : tMin;
        if (t <= 1) {
            return {
                point: Vec2_addScaled_m(origin, direction, t, new Vec2()),
                normal: (tMin < 0 ? exitNormal : entryNormal)!,
                fraction: t,
            };
        }
    }
    return null;
};

/**
 * Cast the ray segment origin -> origin + direction against every part of
 * `compound` in world space (its transform applied).
 *
 * @returns The nearest part hit (ties keep the earlier part), or null; an empty
 *   compound never hits.
 */
export const Compound_raycast: RaycastDispatchTable[ShapeType.COMPOUND] = (
    compound,
    origin,
    direction,
) => {
    let best: RaycastResult = null;
    let temp: Shape | undefined;
    for (let i = 0; i < compound.parts.length; i++) {
        const part = compound.parts[i]!;
        const hit = Shape_raycast(
            (temp = Shape_transform(part, compound.transform, temp)),
            origin,
            direction,
        );
        if (hit && (!best || hit.fraction < best.fraction)) best = hit;
    }
    return best;
};

const raycastDispatchTable: RaycastDispatchTable = {
    [ShapeType.CIRCLE]: Circle_raycast,
    [ShapeType.ELLIPSE]: Ellipse_raycast,
    [ShapeType.LINE]: Line_raycast,
    [ShapeType.POINT]: Point_raycast,
    [ShapeType.POLYGON]: Polygon_raycast,
    [ShapeType.RECTANGLE]: Rect_raycast,
    [ShapeType.COMPOUND]: Compound_raycast,
};

/**
 * Cast the ray segment origin -> origin + direction against any shape,
 * dispatched on shape.type. Endpoint/border inclusion follows the per-shape
 * variant.
 *
 * @returns The hit, or null.
 */
export const Shape_raycast = (shape: Shape, origin: Vec2, direction: Vec2) => {
    return raycastDispatchTable[shape.type](shape as any, origin, direction);
};

/**
 * Walk the ray through a unit grid (cell size 1, cells addressed by integer
 * floor coordinates) with a DDA, testing each entered cell.
 *
 * @param origin - Ray start, in grid/world coordinates.
 * @param direction - Ray direction; need not be normalized, and its length sets
 *   the fraction scale.
 * @param gridPosHit - Called once per entered cell, starting with the origin's
 *   cell, with a reused Vec2 holding the cell coordinates (copy it to keep it;
 *   it is mutated as the walk proceeds). Return true to report a hit on that
 *   cell, a RaycastResult to return it as-is, or a falsy value to keep
 *   walking.
 * @param maxDistance - How far along the ray to walk, in world units (not
 *   fraction). Default 64.
 * @returns For a `true` callback: the cell entry point, the entry face normal
 *   (the zero vector for the origin's own cell), fraction = distance /
 *   |direction| (which can exceed 1), and gridPos set to the hit cell (the same
 *   reused Vec2). Null if no cell hits within maxDistance.
 */
export const raycastGrid = (
    origin: Vec2,
    direction: Vec2,
    gridPosHit: (gridPos: Vec2) => boolean | RaycastResult,
    maxDistance: number = 64,
): RaycastResult | null => {
    const pos = origin;
    const len = Vec2_length(direction);
    const dir = Vec2_scale_sv(direction, 1 / len);
    let t = 0;
    const gridPos = new Vec2(floor(origin.x), floor(origin.y));
    const step = new Vec2(dir.x > 0 ? 1 : -1, dir.y > 0 ? 1 : -1);
    const tDelta = new Vec2(abs(1 / dir.x), abs(1 / dir.y));
    const dist = new Vec2(
        step.x > 0 ? gridPos.x + 1 - origin.x : origin.x - gridPos.x,
        step.y > 0 ? gridPos.y + 1 - origin.y : origin.y - gridPos.y,
    );
    const tMax = new Vec2(
        tDelta.x < Infinity ? tDelta.x * dist.x : Infinity,
        tDelta.y < Infinity ? tDelta.y * dist.y : Infinity,
    );
    let steppedIndex = -1;
    while (t <= maxDistance) {
        const hit = gridPosHit(gridPos);
        if (hit === true) {
            return {
                point: Vec2_addScaled_m(pos, dir, t, new Vec2()),
                normal: new Vec2(
                    steppedIndex === 0 ? -step.x : 0,
                    steppedIndex === 1 ? -step.y : 0,
                ),
                fraction: t / len, // Since dir is normalized, t is len times too large
                gridPos,
            };
        } else if (hit) {
            return hit;
        }
        if (tMax.x < tMax.y) {
            gridPos.x += step.x;
            t = tMax.x;
            tMax.x += tDelta.x;
            steppedIndex = 0;
        } else {
            gridPos.y += step.y;
            t = tMax.y;
            tMax.y += tDelta.y;
            steppedIndex = 1;
        }
    }

    return null;
};
