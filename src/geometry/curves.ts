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
 * lengthAt(t) and its inverse tAtLength(l), both linearly interpolated between
 * sampled entries (Kaplay curveLengthApproximation).
 */
export class CurveLength {
    /** Total approximate arc length. */
    readonly length: number;
    #lengths: Float64Array;
    #ts: Float64Array;
    constructor(
        evaluate: (t: number, out: Vec2) => void,
        entries: number = 10,
        detail: number = 10,
    ) {
        this.#lengths = new Float64Array(entries);
        this.#ts = new Float64Array(entries);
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
            this.#lengths[e] = length;
            this.#ts[e] = t;
        }
        this.#ts[entries - 1] = 1;
        this.length = length;
    }
    /** Approximate arc length from t=0 to t. */
    lengthAt(t: number): number {
        if (t <= 0) return 0;
        if (t >= 1) return this.length;
        const lengths = this.#lengths;
        const ts = this.#ts;
        let index = 0;
        while (ts[index + 1]! < t) index++;
        const a = (t - ts[index]!) / (ts[index + 1]! - ts[index]!);
        return lerpNumber(lengths[index]!, lengths[index + 1]!, a);
    }
    /** Parameter t at approximate arc length l from the start. */
    tAtLength(l: number): number {
        if (l <= 0) return 0;
        if (l >= this.length) return 1;
        const lengths = this.#lengths;
        const ts = this.#ts;
        let index = 0;
        while (lengths[index + 1]! < l) index++;
        const a =
            (l - lengths[index]!) / (lengths[index + 1]! - lengths[index]!);
        return lerpNumber(ts[index]!, ts[index + 1]!, a);
    }
}

/**
 * Piecewise Catmull-Rom through all points (endpoints reflected for the outer
 * neighbors, as Kaplay), parameterized by normalized arc length s in [0,1] so
 * speed is uniform. {@link angleAt} gives the tangent direction in degrees for
 * orienting a follower.
 */
export class PiecewiseCatmullRom {
    /** Total approximate arc length. */
    readonly length: number;
    #pts: Vec2[];
    #segLengths: CurveLength[];
    #cumulative: Float64Array;
    constructor(pts: Vec2[]) {
        if (pts.length < 2)
            throw new Error("PiecewiseCatmullRom needs >= 2 points");
        // Reflect endpoints to synthesize outer neighbors.
        const first = pts[0]!;
        const second = pts[1]!;
        const lastPt = pts[pts.length - 1]!;
        const prevPt = pts[pts.length - 2]!;
        this.#pts = [new Vec2(2 * first.x - second.x, 2 * first.y - second.y)];
        for (let i = 0; i < pts.length; i++) this.#pts.push(pts[i]!);
        this.#pts.push(
            new Vec2(2 * lastPt.x - prevPt.x, 2 * lastPt.y - prevPt.y),
        );
        const segments = pts.length - 1;
        this.#segLengths = [];
        this.#cumulative = new Float64Array(segments + 1);
        let total = 0;
        for (let i = 0; i < segments; i++) {
            const cl = new CurveLength((t, out) => this.#evalSeg(i, t, out));
            this.#segLengths.push(cl);
            total += cl.length;
            this.#cumulative[i + 1] = total;
        }
        this.length = total;
    }
    #evalSeg(i: number, t: number, out: Vec2): void {
        const p = this.#pts;
        catmullRom_m(p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!, t, out);
    }
    #locate(s: number): [seg: number, t: number] {
        const l = clamp(s, 0, 1) * this.length;
        let seg = 0;
        while (
            seg < this.#cumulative.length - 2 &&
            this.#cumulative[seg + 1]! < l
        )
            seg++;
        return [
            seg,
            this.#segLengths[seg]!.tAtLength(l - this.#cumulative[seg]!),
        ];
    }
    /** Position at normalized arc length s in [0,1], into out. */
    eval_m(s: number, out: Vec2): Vec2 {
        const [seg, t] = this.#locate(s);
        this.#evalSeg(seg, t, out);
        return out;
    }
    /** Tangent vector at normalized arc length s, into out. */
    tangent_m(s: number, out: Vec2): Vec2 {
        const [seg, t] = this.#locate(s);
        const p = this.#pts;
        return catmullRomDerivative_m(
            p[seg]!,
            p[seg + 1]!,
            p[seg + 2]!,
            p[seg + 3]!,
            t,
            out,
        );
    }
    /** FollowMotion heading at s: tangent direction in degrees. */
    angleAt(s: number) {
        return Vec2_angle(this.tangent_m(s, _scratch));
    }
}

const _scratch = new Vec2();
