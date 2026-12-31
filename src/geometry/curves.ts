/**
 * Spline interpolation: Hermite, Cardinal, Catmull-Rom, cubic Bezier and
 * Kochanek-Bartels segments, their first derivatives (tangents), arc-length
 * approximation, and piecewise curves parameterized by arc length.
 *
 * Ported from Kaplay's math.ts / animate.ts followMotion (MIT), adapted to
 * out-parameter style: the `_m` forms write into a caller-provided Vec2 and
 * allocate nothing.
 */
import { sqrt } from "lib0/math";
import { Vec2, Vec2_angle, Vec2_distance } from "../linearAlgebra/Vec2";
import { clamp, lerpNumber } from "../misc";

/** Evaluate the 1D Hermite curve through pt1/pt2 with tangents m1/m2 at t. */
export const hermite = (
    pt1: number,
    m1: number,
    m2: number,
    pt2: number,
    t: number,
): number => {
    const t2 = t * t;
    const t3 = t2 * t;
    return (
        (2 * pt1 + m1 - 2 * pt2 + m2) * t3 +
        (-3 * pt1 + 3 * pt2 - 2 * m1 - m2) * t2 +
        m1 * t +
        pt1
    );
};

/** First derivative of {@link hermite} at t. */
export const hermiteDerivative = (
    pt1: number,
    m1: number,
    m2: number,
    pt2: number,
    t: number,
): number => {
    return (
        3 * (2 * pt1 + m1 - 2 * pt2 + m2) * t * t +
        2 * (-3 * pt1 + 3 * pt2 - 2 * m1 - m2) * t +
        m1
    );
};

/**
 * Cardinal segment from pt2 to pt3 (pt1/pt4 are neighbors), tension in [0..1]
 * from round to tight; Catmull-Rom is tension 0.5. Writes into out.
 */
export const cardinal_m = (
    pt1: Vec2,
    pt2: Vec2,
    pt3: Vec2,
    pt4: Vec2,
    tension: number,
    t: number,
    out: Vec2,
): Vec2 => {
    const s = 1 - tension;
    out.x = hermite(pt2.x, s * (pt3.x - pt1.x), s * (pt4.x - pt2.x), pt3.x, t);
    out.y = hermite(pt2.y, s * (pt3.y - pt1.y), s * (pt4.y - pt2.y), pt3.y, t);
    return out;
};

/** Allocating form of {@link cardinal_m}. */
export const cardinal = (
    pt1: Vec2,
    pt2: Vec2,
    pt3: Vec2,
    pt4: Vec2,
    tension: number,
    t: number,
): Vec2 => cardinal_m(pt1, pt2, pt3, pt4, tension, t, new Vec2());

/** Tangent (first derivative) of {@link cardinal_m} at t, into out. */
export const cardinalDerivative_m = (
    pt1: Vec2,
    pt2: Vec2,
    pt3: Vec2,
    pt4: Vec2,
    tension: number,
    t: number,
    out: Vec2,
): Vec2 => {
    const s = 1 - tension;
    out.x = hermiteDerivative(
        pt2.x,
        s * (pt3.x - pt1.x),
        s * (pt4.x - pt2.x),
        pt3.x,
        t,
    );
    out.y = hermiteDerivative(
        pt2.y,
        s * (pt3.y - pt1.y),
        s * (pt4.y - pt2.y),
        pt3.y,
        t,
    );
    return out;
};

/** Catmull-Rom segment from pt2 to pt3 (pt1/pt4 neighbors), into out. */
export const catmullRom_m = (
    pt1: Vec2,
    pt2: Vec2,
    pt3: Vec2,
    pt4: Vec2,
    t: number,
    out: Vec2,
): Vec2 => cardinal_m(pt1, pt2, pt3, pt4, 0.5, t, out);

/** Allocating form of {@link catmullRom_m}. */
export const catmullRom = (
    pt1: Vec2,
    pt2: Vec2,
    pt3: Vec2,
    pt4: Vec2,
    t: number,
): Vec2 => catmullRom_m(pt1, pt2, pt3, pt4, t, new Vec2());

/** Tangent of {@link catmullRom_m} at t, into out. */
export const catmullRomDerivative_m = (
    pt1: Vec2,
    pt2: Vec2,
    pt3: Vec2,
    pt4: Vec2,
    t: number,
    out: Vec2,
): Vec2 => cardinalDerivative_m(pt1, pt2, pt3, pt4, 0.5, t, out);

/**
 * Cubic Bezier from pt1 to pt4 with control points pt2/pt3, into out. Direct
 * Bernstein form (Kaplay converts to Catmull-Rom; equivalent curve, this avoids
 * the synthetic neighbor points).
 */
export const bezier_m = (
    pt1: Vec2,
    pt2: Vec2,
    pt3: Vec2,
    pt4: Vec2,
    t: number,
    out: Vec2,
): Vec2 => {
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t * t * t;
    out.x = a * pt1.x + b * pt2.x + c * pt3.x + d * pt4.x;
    out.y = a * pt1.y + b * pt2.y + c * pt3.y + d * pt4.y;
    return out;
};

/** Allocating form of {@link bezier_m}. */
export const bezier = (
    pt1: Vec2,
    pt2: Vec2,
    pt3: Vec2,
    pt4: Vec2,
    t: number,
): Vec2 => bezier_m(pt1, pt2, pt3, pt4, t, new Vec2());

/** Tangent of {@link bezier_m} at t, into out. */
export const bezierDerivative_m = (
    pt1: Vec2,
    pt2: Vec2,
    pt3: Vec2,
    pt4: Vec2,
    t: number,
    out: Vec2,
): Vec2 => {
    const u = 1 - t;
    const a = 3 * u * u;
    const b = 6 * u * t;
    const c = 3 * t * t;
    out.x = a * (pt2.x - pt1.x) + b * (pt3.x - pt2.x) + c * (pt4.x - pt3.x);
    out.y = a * (pt2.y - pt1.y) + b * (pt3.y - pt2.y) + c * (pt4.y - pt3.y);
    return out;
};

/**
 * Kochanek-Bartels segment from pt2 to pt3; tension/continuity/bias each in
 * [-1..1]. Writes into out.
 */
export const kochanekBartels_m = (
    pt1: Vec2,
    pt2: Vec2,
    pt3: Vec2,
    pt4: Vec2,
    tension: number,
    continuity: number,
    bias: number,
    t: number,
    out: Vec2,
): Vec2 => {
    const s = 0.5 * (1 - tension);
    const m1x =
        s * (1 + bias) * (1 + continuity) * (pt2.x - pt1.x) +
        s * (1 - bias) * (1 - continuity) * (pt3.x - pt2.x);
    const m2x =
        s * (1 + bias) * (1 - continuity) * (pt3.x - pt2.x) +
        s * (1 - bias) * (1 + continuity) * (pt4.x - pt3.x);
    const m1y =
        s * (1 + bias) * (1 + continuity) * (pt2.y - pt1.y) +
        s * (1 - bias) * (1 - continuity) * (pt3.y - pt2.y);
    const m2y =
        s * (1 + bias) * (1 - continuity) * (pt3.y - pt2.y) +
        s * (1 - bias) * (1 + continuity) * (pt4.y - pt3.y);
    out.x = hermite(pt2.x, m1x, m2x, pt3.x, t);
    out.y = hermite(pt2.y, m1y, m2y, pt3.y, t);
    return out;
};

/**
 * Arc-length lookup table for a parametric curve eval(t, out), t in [0,1]:
 * {@link CurveLength_lengthAt} and its inverse {@link CurveLength_tAtLength},
 * both linearly interpolated between sampled entries (Kaplay
 * curveLengthApproximation). Plain data; operations are standalone functions so
 * a dead-code eliminator can drop the ones not used.
 */
export interface CurveLength {
    /** Total approximate arc length. */
    readonly length: number;
    /** Cumulative arc length at each sampled t. */
    readonly lengths: Float64Array;
    /** Sampled t values, ascending from 0 to 1. */
    readonly ts: Float64Array;
}

/** Options for {@link CurveLength_fromCurve} adaptive subdivision. */
export interface CurveLengthOptions {
    /**
     * Approximate relative arc-length error tolerance. An interval is
     * subdivided while its estimated length error exceeds this fraction, or its
     * midpoint deviates from the chord midpoint by more than sqrt(tolerance) of
     * the interval length (the deviation test catches non-uniform speed, which
     * length error alone misses). Default 1e-4.
     */
    tolerance?: number;
    /** Always subdivide at least this deep (2 = quarter points). Default 2. */
    minDepth?: number;
    /** Never subdivide deeper than this. Default 16. */
    maxDepth?: number;
}

/**
 * Build a {@link CurveLength} table by adaptive binary subdivision of
 * evaluate(t, out): intervals subdivide while the curve midpoint deviates from
 * the chord midpoint by more than the tolerance, so entries cluster where the
 * curve bends or changes speed and stay sparse where it is straight and
 * uniform. Leaf lengths use the two half-chords through the midpoint, which
 * bounds the length error by the same tolerance.
 */
export const CurveLength_fromCurve = (
    evaluate: (t: number) => Vec2,
    options: CurveLengthOptions = {},
): CurveLength => {
    const tolerance = options.tolerance ?? 1e-4;
    const minDepth = options.minDepth ?? 2;
    const maxDepth = options.maxDepth ?? 16;
    if (!(tolerance > 0) || !Number.isFinite(tolerance))
        throw new RangeError("CurveLength tolerance must be positive");
    if (!Number.isInteger(minDepth) || minDepth < 0)
        throw new RangeError("CurveLength minDepth must be an integer >= 0");
    if (!Number.isInteger(maxDepth) || maxDepth < minDepth)
        throw new RangeError("CurveLength maxDepth must be >= minDepth");
    const ts: number[] = [0];
    const lengths: number[] = [0];
    let length = 0;
    const subdivide = (
        t0: number,
        p0: Vec2,
        t1: number,
        p1: Vec2,
        depth: number,
    ): void => {
        const tm = (t0 + t1) / 2;
        const pm = evaluate(tm);
        const chord = Vec2_distance(p0, p1);
        const twoSeg = Vec2_distance(p0, pm) + Vec2_distance(pm, p1);
        // Midpoint deviation from chord midpoint: nonzero for curvature and
        // for straight-but-nonuniform parameterization alike.
        const devX = pm.x - (p0.x + p1.x) / 2;
        const devY = pm.y - (p0.y + p1.y) / 2;
        const deviation = sqrt(devX * devX + devY * devY);
        if (
            depth < maxDepth &&
            (depth < minDepth ||
                // Richardson estimate: true length ~= twoSeg + (twoSeg-chord)/3.
                twoSeg - chord > 3 * tolerance * twoSeg ||
                deviation > sqrt(tolerance) * twoSeg)
        ) {
            subdivide(t0, p0, tm, pm, depth + 1);
            subdivide(tm, pm, t1, p1, depth + 1);
            return;
        }
        length += twoSeg;
        ts.push(t1);
        lengths.push(length);
    };
    const p0 = evaluate(0);
    const p1 = evaluate(1);
    subdivide(0, p0, 1, p1, 0);
    return {
        length,
        lengths: Float64Array.from(lengths),
        ts: Float64Array.from(ts),
    };
};

/** Approximate arc length from t=0 to t. */
export const CurveLength_lengthAt = (cl: CurveLength, t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return cl.length;
    const lengths = cl.lengths;
    const ts = cl.ts;
    let index = 0;
    while (ts[index + 1]! < t) index++;
    const a = (t - ts[index]!) / (ts[index + 1]! - ts[index]!);
    return lerpNumber(lengths[index]!, lengths[index + 1]!, a);
};

/** Parameter t at approximate arc length l from the start. */
export const CurveLength_tAtLength = (cl: CurveLength, l: number): number => {
    if (l <= 0) return 0;
    if (l >= cl.length) return 1;
    const lengths = cl.lengths;
    const ts = cl.ts;
    let index = 0;
    while (lengths[index + 1]! < l) index++;
    const span = lengths[index + 1]! - lengths[index]!;
    if (span === 0) return ts[index]!;
    const a = (l - lengths[index]!) / span;
    return lerpNumber(ts[index]!, ts[index + 1]!, a);
};

/**
 * Piecewise Catmull-Rom through all points (endpoints reflected for the outer
 * neighbors, as Kaplay), parameterized by normalized arc length s in [0,1] so
 * speed is uniform. {@link PiecewiseCatmullRom_angleAt} gives the tangent
 * direction in degrees for orienting a follower. Plain data; operations are
 * standalone functions so a dead-code eliminator can drop the ones not used.
 */
export interface PiecewiseCatmullRom {
    /** Total approximate arc length. */
    readonly length: number;
    /** Points with reflected outer neighbors prepended/appended. */
    readonly pts: Vec2[];
    /** Per-segment arc-length tables. */
    readonly segLengths: CurveLength[];
    /** Cumulative arc length at each point, starting at 0. */
    readonly cumulative: Float64Array;
}

/** Build a {@link PiecewiseCatmullRom} through pts (at least 2). */
export const PiecewiseCatmullRom_fromPoints = (
    pts: Vec2[],
): PiecewiseCatmullRom => {
    if (pts.length < 2)
        throw new Error("PiecewiseCatmullRom needs >= 2 points");
    // Reflect endpoints to synthesize outer neighbors.
    const first = pts[0]!;
    const second = pts[1]!;
    const lastPt = pts[pts.length - 1]!;
    const prevPt = pts[pts.length - 2]!;
    const allPts = [new Vec2(2 * first.x - second.x, 2 * first.y - second.y)];
    for (let i = 0; i < pts.length; i++) allPts.push(pts[i]!);
    allPts.push(new Vec2(2 * lastPt.x - prevPt.x, 2 * lastPt.y - prevPt.y));
    const segments = pts.length - 1;
    const segLengths: CurveLength[] = [];
    const cumulative = new Float64Array(segments + 1);
    let total = 0;
    for (let i = 0; i < segments; i++) {
        const seg = i;
        const cl = CurveLength_fromCurve((t) =>
            evalSeg(allPts, seg, t, new Vec2()),
        );
        segLengths.push(cl);
        total += cl.length;
        cumulative[i + 1] = total;
    }
    return { length: total, pts: allPts, segLengths, cumulative };
};

const evalSeg = (pts: Vec2[], i: number, t: number, out: Vec2): Vec2 => {
    catmullRom_m(pts[i]!, pts[i + 1]!, pts[i + 2]!, pts[i + 3]!, t, out);
    return out;
};

const locate = (
    curve: PiecewiseCatmullRom,
    s: number,
    located: { seg: number; t: number },
): void => {
    const l = clamp(s, 0, 1) * curve.length;
    const cumulative = curve.cumulative;
    let seg = 0;
    while (seg < cumulative.length - 2 && cumulative[seg + 1]! < l) seg++;
    located.seg = seg;
    located.t = CurveLength_tAtLength(
        curve.segLengths[seg]!,
        l - cumulative[seg]!,
    );
};

// Scratch for locate(); consumed immediately by eval/tangent, never kept.
const _located = { seg: 0, t: 0 };

/** Position at normalized arc length s in [0,1], into out. */
export const PiecewiseCatmullRom_eval_m = (
    curve: PiecewiseCatmullRom,
    s: number,
    out: Vec2,
): Vec2 => {
    locate(curve, s, _located);
    evalSeg(curve.pts, _located.seg, _located.t, out);
    return out;
};

/** Tangent vector at normalized arc length s, into out. */
export const PiecewiseCatmullRom_tangent_m = (
    curve: PiecewiseCatmullRom,
    s: number,
    out: Vec2,
): Vec2 => {
    locate(curve, s, _located);
    const p = curve.pts;
    const seg = _located.seg;
    return catmullRomDerivative_m(
        p[seg]!,
        p[seg + 1]!,
        p[seg + 2]!,
        p[seg + 3]!,
        _located.t,
        out,
    );
};

const _scratch = /* @__PURE__ */ new Vec2();

/** FollowMotion heading at s: tangent direction in degrees. */
export const PiecewiseCatmullRom_angleAt = (
    curve: PiecewiseCatmullRom,
    s: number,
) => Vec2_angle(PiecewiseCatmullRom_tangent_m(curve, s, _scratch));
