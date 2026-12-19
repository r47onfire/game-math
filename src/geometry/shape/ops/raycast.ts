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
import { deg2rad } from "../../../misc";
import { Circle } from "../Circle";
import { Ellipse_toMat2 } from "../Ellipse";
import { Line } from "../Line";
import { Shape, ShapeClassForType, ShapeType } from "../Shape";
import { Shape_transform } from "./transform";

export type RaycastHit = {
    fraction: number;
    normal: Vec2;
    point: Vec2;
    gridPos?: Vec2;
};

export type RaycastResult = RaycastHit | null;

type RaycastDispatchTable = {
    [T in ShapeType]: (
        shape: ShapeClassForType<T>,
        origin: Vec2,
        direction: Vec2,
    ) => RaycastResult;
};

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
    const R = Mat2_fromRotation(deg2rad(-ellipse.angle));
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

export const Point_raycast: RaycastDispatchTable[ShapeType.POINT] = (
    _point,
    _origin,
    _direction,
) => {
    // TODO: if it's a direct hit, return the point
    // but normal will be undefined???
    return null;
};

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

export const Shape_raycast = (shape: Shape, origin: Vec2, direction: Vec2) => {
    return raycastDispatchTable[shape.type](shape as any, origin, direction);
};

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
