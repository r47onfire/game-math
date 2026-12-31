/**
 * Spline interpolation: Hermite, Cardinal, Catmull-Rom, cubic Bezier and
 * Kochanek-Bartels segments, their first derivatives (tangents), arc-length
 * approximation, and piecewise curves parameterized by arc length.
 *
 * Ported from Kaplay's math.ts / animate.ts followMotion (MIT), adapted to
 * out-parameter style: the `_m` forms write into a caller-provided Vec2 and
 * allocate nothing.
 */
import {
    Vec2,
    Vec2_angle,
    Vec2_copy,
    Vec2_distance,
} from "../linearAlgebra/Vec2";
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

/** Build a {@link CurveLength} table by sampling evaluate(t, out). */
export const CurveLength_fromCurve = (
    evaluate: (t: number, out: Vec2) => void,
    entries: number = 10,
    detail: number = 10,
): CurveLength => {
    const lengths = new Float64Array(entries);
    const ts = new Float64Array(entries);
    const dt = 1 / (entries - 1);
    const ddt = dt / detail;
    let length = 0;
    let t = 0;
    const pp = new Vec2();
    const p = new Vec2();
    evaluate(0, pp);
    for (let e = 1; e < entries; e++) {
        for (let d = 0; d < detail; d++) {
            t += ddt;
            evaluate(t, p);
            length += Vec2_distance(p, pp);
            Vec2_copy(p, pp);
        }
        lengths[e] = length;
        ts[e] = t;
    }
    ts[entries - 1] = 1;
    return { length, lengths, ts };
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
    const a = (l - lengths[index]!) / (lengths[index + 1]! - lengths[index]!);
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
        const cl = CurveLength_fromCurve((t, out) =>
            evalSeg(allPts, seg, t, out),
        );
        segLengths.push(cl);
        total += cl.length;
        cumulative[i + 1] = total;
    }
    return { length: total, pts: allPts, segLengths, cumulative };
};

const evalSeg = (pts: Vec2[], i: number, t: number, out: Vec2): void => {
    catmullRom_m(pts[i]!, pts[i + 1]!, pts[i + 2]!, pts[i + 3]!, t, out);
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
): number => Vec2_angle(PiecewiseCatmullRom_tangent_m(curve, s, _scratch));
