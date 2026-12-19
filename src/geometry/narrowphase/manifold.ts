import { abs, max, min, sqrt } from "lib0/math";
import { szudzikPair } from "../../hash";
import {
    Mat2_inverse,
    Mat2_transformPoint,
    Mat2_transpose,
    Vec2,
    Vec2_add,
    Vec2_clone,
    Vec2_dot,
    Vec2_length,
    Vec2_scale_sv,
    Vec2_set,
    Vec2_sub,
    Vec2_sub_m,
    Vec2_unit,
} from "../../linearAlgebra";
import { clamp } from "../../misc";
import { Circle } from "../shape/Circle";
import { CompoundShape } from "../shape/CompoundShape";
import { Ellipse, Ellipse_toMat2 } from "../shape/Ellipse";
import { Line } from "../shape/Line";
import { Point } from "../shape/Point";
import { Polygon } from "../shape/Polygon";
import { Rect, Rect_points } from "../shape/Rect";
import { Shape, ShapeClassForType, ShapeType } from "../shape/Shape";
import { Shape_transform } from "../shape/ops/transform";
import { triangulate } from "../triangulate";
import { isConvex } from "../utils";
import { gjkIntersection } from "./gjk";

/**
 * A contact manifold between two shapes: the multipoint result GJK alone can't
 * give (it only ever finds one point). Polygon-polygon contacts get up to two
 * points via Box2D v3's reference-face clipping; smooth shapes (ellipse, the
 * general case; circle is the fast path) get one.
 *
 * Conventions, Box2D's: {@link Manifold.normal} points from shape A to shape B,
 * and separation is negative when penetrating. (sat/gjk give a displacement for
 * A, so their sign is opposite.)
 */
export type ManifoldPoint = {
    point: Vec2;
    /** Negative when penetrating, by that depth. */
    separation: number;
    /**
     * This point's normal, A -> B. Same as the manifold's except for
     * compound/concave merges, where parts can disagree.
     */
    normal: Vec2;
    /**
     * Stable feature-pair id (szudzikPair of the two feature indices), so a
     * warm-starting solver can match points across frames.
     */
    id: number;
    /**
     * Carried across frames by {@link cached_collideToManifold} for physics
     * purposes. The collision code doesn't use this
     */
    impulse?: number;
};

export type Manifold = {
    /** A -> B. For merges, the deepest point's normal. */
    normal: Vec2;
    points: ManifoldPoint[];
};

const flip = (m: Manifold | null): Manifold | null => {
    if (!m) return null;
    m.normal = Vec2_scale_sv(m.normal, -1);
    for (let i = 0; i < m.points.length; i++)
        m.points[i]!.normal = Vec2_scale_sv(m.points[i]!.normal, -1);
    return m;
};

const single = (
    normal: Vec2,
    point: Vec2,
    separation: number,
    id: number,
): Manifold => ({
    normal,
    points: [{ point, separation, normal, id }],
});

// --- polygonal shapes -------------------------------------------------------
// Polygon, Rect, Line, Point are all just point lists; Line/Point are the
// degenerate 2/1-point cases.

const polyPts = (shape: Shape): Vec2[] | null => {
    switch (shape.type) {
        case ShapeType.POLYGON:
            return (shape as Polygon).pts;
        case ShapeType.RECTANGLE:
            return Rect_points(shape as Rect);
        case ShapeType.LINE: {
            // Degenerate triangle, as in Kaplay's collision handling.
            const l = shape as Line;
            return [l.p1, l.p2, l.p2];
        }
        case ShapeType.POINT: {
            const pt = (shape as Point).pt;
            return [pt, pt, pt];
        }
        default:
            return null;
    }
};

/** Signed area x2; sign is the winding. */
const winding = (pts: Vec2[]): number => {
    let total = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        total += (pts[i]!.x - pts[j]!.x) * (pts[i]!.y + pts[j]!.y);
    }
    return total;
};

// Scratch vectors for the functions below (don't reuse these)
const scratchLocal: Vec2[] = [];
const scratchOrigin: Vec2[] = [new Vec2(0, 0)];
const scratchN = new Vec2();
const scratchDir = new Vec2();
const scratchDelta = new Vec2();

/** Outward unit normal of edge i (pts[i] -> pts[i+1]), either winding. */
const edgeNormal = (
    pts: Vec2[],
    i: number,
    sign: number,
    out: Vec2 = new Vec2(),
): Vec2 => {
    const a = pts[i]!,
        b = pts[(i + 1) % pts.length]!;
    const ex = b.x - a.x,
        ey = b.y - a.y;
    const len = sqrt(ex * ex + ey * ey) || 1;
    // y-down coordinates: for CCW-in-math winding (signed area < 0 here)
    // outward is (ey, -ex); flip with the winding sign.
    Vec2_set(out, (sign * ey) / len, (-sign * ex) / len);
    return out;
};

const supportIndex = (pts: Vec2[], dir: Vec2): number => {
    let best = 0,
        bestDot = -Infinity;
    for (let i = 0; i < pts.length; i++) {
        const d = Vec2_dot(pts[i]!, dir);
        if (d > bestDot) {
            bestDot = d;
            best = i;
        }
    }
    return best;
};

/**
 * Box2D's b2FindMaxSeparation: the face of A with the largest separation from
 * B. Positive separation means the shapes are apart on that axis.
 */
const maxSeparation = (a: Vec2[], b: Vec2[], signA: number) => {
    let bestSep = -Infinity,
        bestEdge = 0;
    for (let i = 0; i < a.length; i++) {
        const n = edgeNormal(a, i, signA, scratchN);
        scratchDir.x = -n.x;
        scratchDir.y = -n.y;
        const s = b[supportIndex(b, scratchDir)]!;
        Vec2_sub_m(s, a[i]!, scratchDelta);
        const sep = Vec2_dot(scratchDelta, n);
        if (sep > bestSep) {
            bestSep = sep;
            bestEdge = i;
        }
    }
    return { sep: bestSep, edge: bestEdge };
};

/** Clip segment [p1, p2] (with feature ids) to dot(n, p) <= offset. */
const clipSegment = (
    pts: { p: Vec2; id: number }[],
    n: Vec2,
    offset: number,
): { p: Vec2; id: number }[] => {
    const out: { p: Vec2; id: number }[] = [];
    const d0 = Vec2_dot(n, pts[0]!.p) - offset;
    const d1 = Vec2_dot(n, pts[1]!.p) - offset;
    if (d0 <= 0) out.push(pts[0]!);
    if (d1 <= 0) out.push(pts[1]!);
    if (d0 * d1 < 0) {
        const t = d0 / (d0 - d1);
        out.push({
            p: new Vec2(
                pts[0]!.p.x + t * (pts[1]!.p.x - pts[0]!.p.x),
                pts[0]!.p.y + t * (pts[1]!.p.y - pts[0]!.p.y),
            ),
            id: pts[d0 > 0 ? 0 : 1]!.id,
        });
    }
    return out;
};

/**
 * Convex polygon vs convex polygon (both >= 3 points), Box2D v3 style: pick the
 * reference face by max separation, clip the incident edge against its side
 * planes, keep points below the face. Face-face contact yields two points.
 */
const collideConvexPolys = (a: Vec2[], b: Vec2[]): Manifold | null => {
    const signA = winding(a) < 0 ? 1 : -1;
    const signB = winding(b) < 0 ? 1 : -1;
    const sepA = maxSeparation(a, b, signA);
    if (sepA.sep > 0) return null;
    const sepB = maxSeparation(b, a, signB);
    if (sepB.sep > 0) return null;

    // Reference face is on the shape with the larger (least negative)
    // separation; normal must end up pointing A -> B.
    const refIsA = sepB.sep > sepA.sep + 0.01 ? false : true;
    const ref = refIsA ? a : b;
    const inc = refIsA ? b : a;
    const refEdge = refIsA ? sepA.edge : sepB.edge;
    const refNormal = edgeNormal(ref, refEdge, refIsA ? signA : signB);
    const normal = refIsA ? refNormal : Vec2_scale_sv(refNormal, -1);

    // Incident edge: most anti-parallel to the reference normal.
    let incEdge = 0,
        bestDot = Infinity;
    for (let i = 0; i < inc.length; i++) {
        const d = Vec2_dot(
            edgeNormal(inc, i, refIsA ? signB : signA, scratchN),
            refNormal,
        );
        if (d < bestDot) {
            bestDot = d;
            incEdge = i;
        }
    }
    let clipped = [
        { p: inc[incEdge]!, id: incEdge },
        { p: inc[(incEdge + 1) % inc.length]!, id: (incEdge + 1) % inc.length },
    ];
    // Clip by the reference face's side planes.
    const refP1 = ref[refEdge]!;
    const refP2 = ref[(refEdge + 1) % ref.length]!;
    const tangent = Vec2_unit(Vec2_sub(refP2, refP1));
    scratchDir.x = -tangent.x;
    scratchDir.y = -tangent.y;
    clipped = clipSegment(clipped, scratchDir, -Vec2_dot(tangent, refP1));
    if (clipped.length < 2) return null;
    clipped = clipSegment(clipped, tangent, Vec2_dot(tangent, refP2));
    if (clipped.length < 2) return null;

    const points: ManifoldPoint[] = [];
    for (let i = 0; i < clipped.length; i++) {
        const c = clipped[i]!;
        Vec2_sub_m(c.p, refP1, scratchDelta);
        const separation = Vec2_dot(scratchDelta, refNormal);
        if (separation <= 0) {
            points.push({
                point: c.p,
                separation,
                normal,
                id: refIsA
                    ? szudzikPair(refEdge, c.id)
                    : szudzikPair(c.id, refEdge),
            });
        }
    }
    return points.length ? { normal, points } : null;
};

const collidePolys = (a: Vec2[], b: Vec2[]): Manifold | null => {
    // Concave polygons act like compounds of their triangles.
    if (a.length >= 3 && !isConvex(a)) return collideConcave(a, b, true);
    if (b.length >= 3 && !isConvex(b)) return collideConcave(b, a, false);
    return collideConvexPolys(a, b);
};

const collideConcave = (
    concave: Vec2[],
    other: Vec2[],
    concaveIsA: boolean,
): Manifold | null => {
    const indices = triangulate(concave);
    const manifolds: Manifold[] = [];
    for (let i = 0; i < indices.length; i += 3) {
        const tri = [
            concave[indices[i]!]!,
            concave[indices[i + 1]!]!,
            concave[indices[i + 2]!]!,
        ];
        const m = concaveIsA
            ? collidePolys(tri, other)
            : collidePolys(other, tri);
        if (m) manifolds.push(m);
    }
    return mergeManifolds(manifolds);
};

/** Merge part manifolds: all points, normal from the deepest. */
const mergeManifolds = (manifolds: Manifold[]): Manifold | null => {
    const points: ManifoldPoint[] = [];
    for (let i = 0; i < manifolds.length; i++) {
        const mp = manifolds[i]!.points;
        for (let j = 0; j < mp.length; j++) points.push(mp[j]!);
    }
    if (!points.length) return null;
    // Dedupe coincident points (shared triangle edges), keep deepest.
    points.sort((p, q) => p.separation - q.separation);
    const kept: ManifoldPoint[] = [];
    for (let i = 0; i < points.length; i++) {
        const p = points[i]!;
        let duplicate = false;
        for (let j = 0; j < kept.length; j++) {
            const k = kept[j]!;
            if (
                abs(k.point.x - p.point.x) < 1e-9 &&
                abs(k.point.y - p.point.y) < 1e-9
            ) {
                duplicate = true;
                break;
            }
        }
        if (!duplicate) kept.push(p);
    }
    return { normal: kept[0]!.normal, points: kept };
};

// --- smooth shapes ----------------------------------------------------------
// Ellipse is the general smooth shape; circle is its fast path.

/** Circle (A) vs polygonal (B): closest point on the polygon, no transform. */
const collideCirclePoly = (c: Circle, pts: Vec2[]): Manifold | null => {
    if (pts.length >= 3 && !isConvex(pts)) {
        const indices = triangulate(pts);
        const manifolds: Manifold[] = [];
        for (let i = 0; i < indices.length; i += 3) {
            const m = collideCirclePoly(c, [
                pts[indices[i]!]!,
                pts[indices[i + 1]!]!,
                pts[indices[i + 2]!]!,
            ]);
            if (m) manifolds.push(m);
        }
        return mergeManifolds(manifolds);
    }
    let closestEdge = 0,
        closestD2 = Infinity;
    const closest = new Vec2();
    for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!,
            b = pts[(i + 1) % pts.length]!;
        const abx = b.x - a.x,
            aby = b.y - a.y;
        let t =
            ((c.center.x - a.x) * abx + (c.center.y - a.y) * aby) /
            (abx * abx + aby * aby || 1);
        t = clamp(t, 0, 1);
        scratchDir.x = a.x + t * abx;
        scratchDir.y = a.y + t * aby;
        scratchDelta.x = scratchDir.x - c.center.x;
        scratchDelta.y = scratchDir.y - c.center.y;
        const d2 = Vec2_dot(scratchDelta, scratchDelta);
        if (d2 < closestD2) {
            closestD2 = d2;
            closest.x = scratchDir.x;
            closest.y = scratchDir.y;
            closestEdge = i;
        }
    }
    const dist = sqrt(closestD2);
    const insideSep =
        pts.length >= 3
            ? maxSeparation(pts, [c.center], winding(pts) < 0 ? 1 : -1)
            : null;
    const inside = insideSep !== null && insideSep.sep <= 0;
    if (!inside && dist > c.radius) return null;
    scratchDelta.x = closest.x - c.center.x;
    scratchDelta.y = closest.y - c.center.y;
    const normal =
        dist > 0
            ? Vec2_scale_sv(scratchDelta, (inside ? -1 : 1) / dist)
            : new Vec2(1, 0);
    const separation = inside ? insideSep!.sep - c.radius : dist - c.radius;
    return single(normal, closest, separation, szudzikPair(0, closestEdge));
};

/** Ellipse (A) vs polygonal (B), via unit-circle space. */
const collideEllipsePoly = (e: Ellipse, pts: Vec2[]): Manifold | null => {
    // TODO: don't use triangulate here.
    if (pts.length >= 3 && !isConvex(pts)) {
        const indices = triangulate(pts);
        const manifolds: Manifold[] = [];
        for (var i = 0; i < indices.length; i += 3) {
            const m = collideEllipsePoly(e, [
                pts[indices[i]!]!,
                pts[indices[i + 1]!]!,
                pts[indices[i + 2]!]!,
            ]);
            if (m) manifolds.push(m);
        }
        return mergeManifolds(manifolds);
    }
    // Transform polygon into ellipse space, where the ellipse is the unit
    // circle at the origin. Scratch array, reused across calls (the
    // concave recursion above returns before this point, so no nesting).
    const T = Ellipse_toMat2(e);
    const inv = Mat2_inverse(T);
    const local = scratchLocal;
    local.length = pts.length;
    for (var i = 0; i < pts.length; i++) {
        const v = (local[i] ??= new Vec2());
        scratchDelta.x = pts[i]!.x - e.center.x;
        scratchDelta.y = pts[i]!.y - e.center.y;
        const t = Mat2_transformPoint(inv, scratchDelta);
        v.x = t.x;
        v.y = t.y;
    }
    // Closest point on the (filled) polygon to the origin.
    let closest: Vec2 | null = null,
        closestEdge = 0,
        closestD2 = Infinity;
    for (var i = 0; i < local.length; i++) {
        const a = local[i]!,
            b = local[(i + 1) % local.length]!;
        const abx = b.x - a.x,
            aby = b.y - a.y;
        let t = (-a.x * abx - a.y * aby) / (abx * abx + aby * aby || 1);
        t = max(0, min(1, t));
        scratchDir.x = a.x + t * abx;
        scratchDir.y = a.y + t * aby;
        const d2 = Vec2_dot(scratchDir, scratchDir);
        if (d2 < closestD2) {
            closestD2 = d2;
            closest = closest ??= new Vec2();
            closest.x = scratchDir.x;
            closest.y = scratchDir.y;
            closestEdge = i;
        }
    }
    if (!closest) return null;
    const dist = sqrt(closestD2);
    // Origin inside the polygon: penetration is to the nearest edge, and
    // the manifold normal flips (push polygon out the way it came).
    const insideSep =
        local.length >= 3
            ? maxSeparation(local, scratchOrigin, winding(local) < 0 ? 1 : -1)
            : null;
    const inside = insideSep !== null && insideSep.sep <= 0;
    if (!inside && dist > 1) return null;
    const pointWorld = Vec2_add(Mat2_transformPoint(T, closest), e.center);
    // Normal in unit space points from circle to polygon; map it back with
    // the inverse transpose.
    const nLocal = inside
        ? Vec2_scale_sv(Vec2_unit(closest), -1)
        : Vec2_unit(closest);
    const normal = Vec2_unit(Mat2_transformPoint(Mat2_transpose(inv), nLocal));
    // Separation along the world normal between the ellipse surface point
    // in that direction and the polygon point. Exact for circles.
    const surface = Vec2_add(
        e.center,
        Mat2_transformPoint(T, Vec2_unit(closest)),
    );
    // Inside: exit distance is boundary distance + radius, scaled from
    // unit space. Outside: signed gap along the normal.
    const separation = inside
        ? -(1 - insideSep!.sep) *
          (Vec2_length(Vec2_sub(pointWorld, e.center)) / (dist || 1))
        : Vec2_dot(Vec2_sub(pointWorld, surface), normal);
    if (!inside && separation > 0) return null;
    return single(normal, pointWorld, separation, szudzikPair(0, closestEdge));
};

/** Ellipse vs ellipse. Circle-circle is the distance-check fast path. */
const collideEllipses = (
    a: Ellipse | Circle,
    b: Ellipse | Circle,
): Manifold | null => {
    if (a.type === ShapeType.CIRCLE && b.type === ShapeType.CIRCLE) {
        const delta = Vec2_sub(b.center, a.center);
        const dist = Vec2_length(delta);
        const separation = dist - a.radius - b.radius;
        if (separation > 0) return null;
        const normal =
            dist > 0 ? Vec2_scale_sv(delta, 1 / dist) : new Vec2(1, 0);
        const point = Vec2_add(
            a.center,
            Vec2_scale_sv(normal, a.radius + separation / 2),
        );
        return single(normal, point, separation, 0);
    }
    // General case: GJK/EPA displacement (single point, smooth shapes).
    const displacement = gjkIntersection(a, b);
    if (!displacement) return null;
    const depth = Vec2_length(displacement);
    // gjkIntersection gives the displacement that separates A from B, so
    // the A -> B normal is its negation.
    const normal = Vec2_scale_sv(displacement, -1 / (depth || 1));
    const point = Vec2_scale_sv(Vec2_add(a.center, b.center), 0.5);
    return single(normal, point, -depth, 0);
};

// --- compound ---------------------------------------------------------------

const collideCompound = (
    compound: CompoundShape,
    other: Shape,
    compoundIsA: boolean,
): Manifold | null => {
    const manifolds: Manifold[] = [];
    let temp: Shape | undefined;
    for (let i = 0; i < compound.parts.length; i++) {
        temp = Shape_transform(compound.parts[i]!, compound.transform, temp);
        const m = compoundIsA
            ? collideToManifold(temp, other)
            : collideToManifold(other, temp);
        if (m) {
            // Namespace point ids by part so warm-start matching is stable.
            // Clone points: to prevent aliasing
            for (let j = 0; j < m.points.length; j++) {
                const p = m.points[j]!;
                p.id = szudzikPair(i, p.id);
                p.point = Vec2_clone(p.point);
            }
            manifolds.push(m);
        }
    }
    return mergeManifolds(manifolds);
};

// --- dispatch ---------------------------------------------------------------

type ManifoldFn<A extends Shape, B extends Shape> = (
    a: A,
    b: B,
) => Manifold | null;

type ManifoldDispatchTable = {
    [T in ShapeType]: {
        [U in ShapeType]: ManifoldFn<
            ShapeClassForType<T>,
            ShapeClassForType<U>
        >;
    };
};

const polyPoly: ManifoldFn<Shape, Shape> = (a, b) =>
    collidePolys(polyPts(a)!, polyPts(b)!);
const circlePoly: ManifoldFn<Circle, Shape> = (a, b) =>
    collideCirclePoly(a, polyPts(b)!);
const polyCircle: ManifoldFn<Shape, Circle> = (a, b) =>
    flip(collideCirclePoly(b, polyPts(a)!));
const ellipsePoly: ManifoldFn<Ellipse, Shape> = (a, b) =>
    collideEllipsePoly(a, polyPts(b)!);
const polyEllipse: ManifoldFn<Shape, Ellipse> = (a, b) =>
    flip(collideEllipsePoly(b, polyPts(a)!));
const smoothSmooth: ManifoldFn<Ellipse | Circle, Ellipse | Circle> = (a, b) =>
    collideEllipses(a, b);
const compoundAny: ManifoldFn<Shape, Shape> = (a, b) =>
    collideCompound(a as CompoundShape, b, true);
const anyCompound: ManifoldFn<Shape, Shape> = (a, b) =>
    collideCompound(b as CompoundShape, a, false);

const manifoldDispatchTable: ManifoldDispatchTable = {
    [ShapeType.CIRCLE]: {
        [ShapeType.CIRCLE]: smoothSmooth,
        [ShapeType.ELLIPSE]: smoothSmooth,
        [ShapeType.LINE]: circlePoly,
        [ShapeType.POINT]: circlePoly,
        [ShapeType.POLYGON]: circlePoly,
        [ShapeType.RECTANGLE]: circlePoly,
        [ShapeType.COMPOUND]: anyCompound,
    },
    [ShapeType.ELLIPSE]: {
        [ShapeType.CIRCLE]: smoothSmooth,
        [ShapeType.ELLIPSE]: smoothSmooth,
        [ShapeType.LINE]: ellipsePoly,
        [ShapeType.POINT]: ellipsePoly,
        [ShapeType.POLYGON]: ellipsePoly,
        [ShapeType.RECTANGLE]: ellipsePoly,
        [ShapeType.COMPOUND]: anyCompound,
    },
    [ShapeType.LINE]: {
        [ShapeType.CIRCLE]: polyCircle,
        [ShapeType.ELLIPSE]: polyEllipse,
        [ShapeType.LINE]: polyPoly,
        [ShapeType.POINT]: polyPoly,
        [ShapeType.POLYGON]: polyPoly,
        [ShapeType.RECTANGLE]: polyPoly,
        [ShapeType.COMPOUND]: anyCompound,
    },
    [ShapeType.POINT]: {
        [ShapeType.CIRCLE]: polyCircle,
        [ShapeType.ELLIPSE]: polyEllipse,
        [ShapeType.LINE]: polyPoly,
        [ShapeType.POINT]: polyPoly,
        [ShapeType.POLYGON]: polyPoly,
        [ShapeType.RECTANGLE]: polyPoly,
        [ShapeType.COMPOUND]: anyCompound,
    },
    [ShapeType.POLYGON]: {
        [ShapeType.CIRCLE]: polyCircle,
        [ShapeType.ELLIPSE]: polyEllipse,
        [ShapeType.LINE]: polyPoly,
        [ShapeType.POINT]: polyPoly,
        [ShapeType.POLYGON]: polyPoly,
        [ShapeType.RECTANGLE]: polyPoly,
        [ShapeType.COMPOUND]: anyCompound,
    },
    [ShapeType.RECTANGLE]: {
        [ShapeType.CIRCLE]: polyCircle,
        [ShapeType.ELLIPSE]: polyEllipse,
        [ShapeType.LINE]: polyPoly,
        [ShapeType.POINT]: polyPoly,
        [ShapeType.POLYGON]: polyPoly,
        [ShapeType.RECTANGLE]: polyPoly,
        [ShapeType.COMPOUND]: anyCompound,
    },
    [ShapeType.COMPOUND]: {
        [ShapeType.CIRCLE]: compoundAny,
        [ShapeType.ELLIPSE]: compoundAny,
        [ShapeType.LINE]: compoundAny,
        [ShapeType.POINT]: compoundAny,
        [ShapeType.POLYGON]: compoundAny,
        [ShapeType.RECTANGLE]: compoundAny,
        [ShapeType.COMPOUND]: compoundAny,
    },
};

/**
 * The contact manifold between two shapes in world coordinates, or null if they
 * aren't touching. Supports every shape type: polygonal
 * (Polygon/Rect/Line/Point, concave included via triangulation), smooth
 * (Ellipse/Circle), and Compound.
 */
export const collideToManifold = (a: Shape, b: Shape): Manifold | null => {
    return manifoldDispatchTable[a.type][b.type](a as never, b as never);
};

/**
 * Warm-starting cache helper: remembers the last manifold for a pair of shape
 * ids and carries each point's impulse over to the matching point (same
 * feature-pair id) next frame.
 */
export const cached_collideToManifold = (
    cache: Map<number, Manifold>,
    idA: number,
    a: Shape,
    idB: number,
    b: Shape,
): Manifold | null => {
    const key = szudzikPair(min(idA, idB), max(idA, idB));
    const manifold =
        idA <= idB ? collideToManifold(a, b) : flip(collideToManifold(b, a));
    const previous = cache.get(key);
    if (manifold && previous) {
        for (let i = 0; i < manifold.points.length; i++) {
            const p = manifold.points[i]!;
            for (let j = 0; j < previous.points.length; j++) {
                if (previous.points[j]!.id === p.id) {
                    p.impulse = previous.points[j]!.impulse;
                    break;
                }
            }
        }
    }
    if (manifold) cache.set(key, manifold);
    else cache.delete(key);
    return manifold;
};
