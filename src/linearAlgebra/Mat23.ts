import { sqrt } from "lib0/math";
import { freeze } from "lib0/object.js";
import { atan2, cos, sin, tan } from "../common";
import { Degrees, deg2rad, Radians, rad2deg } from "../angle";
import { Mat2 } from "./Mat2";
import { Vec2 } from "./Vec2";

/**
 * A 2D affine transform as a 2x3 matrix with rows (a, c, e) and (b, d, f) and
 * an implicit last row (0, 0, 1); (e, f) is the translation. All components
 * default to the identity.
 */
export class Mat23 {
    // 2x3 matrix, 2 rows and 3 columns, the last row is implicitly (0, 0, 1)
    // | a c e |
    // | b d f |
    // | 0 0 1 |
    // Acts like a Mat2 + Vec2, but that would be 3 objects for 1 matrix
    constructor(
        public a: number = 1,
        public b: number = 0,
        public c: number = 0,
        public d: number = 1,
        public e: number = 0,
        public f: number = 0,
    ) {}
}
/**
 * New Mat23 holding m's a, b, c, d components with zero translation (note this
 * transposes m's linear part, since Mat23 stores rows as (a, c) and (b, d)).
 */
export const Mat23_from_Mat2 = (m: Mat2) => {
    return new Mat23(m.a, m.c, m.b, m.d, 0, 0);
};
/**
 * New Mat2 holding m's a, b, c, d components, dropping the translation (the
 * transpose of m's linear part; see Mat23_from_Mat2).
 */
export const Mat23_to_Mat2 = (m: Mat23) => {
    return new Mat2(m.a, m.c, m.b, m.d);
};
// | 1 0 x |
// | 0 1 y |
// | 0 0 1 |
/** New Mat23: translation by t, with identity linear part. */
export const Mat23_fromTranslation = (t: Vec2) => {
    return new Mat23(1, 0, 0, 1, t.x, t.y);
};
// | c -s 0 |
// | s  c 0 |
// | 0 0 1 |
/** New Mat23: rotation by the given angle in radians, with no translation. */
export const Mat23_fromRotation = (radians: Radians) => {
    const c = cos(radians);
    const s = sin(radians);
    return new Mat23(c, s, -s, c, 0, 0);
};
// | x 0 0 |
// | 0 y 0 |
// | 0 0 1 |
/** New Mat23: scale by (s.x, s.y), with no translation. */
export const Mat23_fromScale = (s: Vec2): Mat23 => {
    return new Mat23(s.x, 0, 0, s.y, 0, 0);
};
// | 1 x 0 |
// | y 1 0 |
// | 0 0 1 |
/**
 * New Mat23: skew by angles s.x and s.y in radians (entries tan(s.x) and
 * tan(s.y)), with no translation; the components are plain numbers because Vec2
 * components cannot carry the Radians brand. Note Mat23_skewSelf takes degrees
 * instead.
 */
export const Mat23_fromSkew = (s: Vec2): Mat23 => {
    const x = tan(s.x);
    const y = tan(s.y);
    return new Mat23(1, y, x, 1, 0, 0);
};
/** New Mat23 with the same components as m. */
export const Mat23_clone = (m: Mat23) => {
    return new Mat23(m.a, m.b, m.c, m.d, m.e, m.f);
};
/** Copies m's components into self, mutating self; returns self. */
export const Mat23_copyFrom = (self: Mat23, m: Mat23) => {
    if (self === m) return self;
    const partner = Mat23__inverse_map.get(self);
    if (partner && Mat23__inverse_map.get(partner) === self) {
        Mat23__inverse_map.delete(partner);
    }
    Mat23__inverse_map.delete(self);
    self.a = m.a;
    self.b = m.b;
    self.c = m.c;
    self.d = m.d;
    self.e = m.e;
    self.f = m.f;
    return self;
};
// | 1 0 0 |
// | 0 1 0 |
// | 0 0 1 |
/** Resets m to the identity in place; returns m. */
export const Mat23_setIdentity = (m: Mat23) => {
    m.a = 1;
    m.b = 0;
    m.c = 0;
    m.d = 1;
    m.e = 0;
    m.f = 0;
    Mat23__inverse_map.delete(m);
    return m;
};
/**
 * Sets m in place to translation (x, y), then rotation by angle degrees, then
 * scale (sx, sy) -- i.e. T * R * S. Returns the given matrix.
 */
export const Mat23_setTRS = (
    m: Mat23,
    x: number,
    y: number,
    angle: Degrees,
    sx: number,
    sy: number,
) => {
    const radians = deg2rad(angle);
    const c = cos(radians);
    const s = sin(radians);
    m.a = c * sx;
    m.b = s * sx;
    m.c = -s * sy;
    m.d = c * sy;
    m.e = x;
    m.f = y;
    Mat23__inverse_map.delete(m);
    return m;
};
/**
 * New Mat23: the product m * other, so transforming a point applies other
 * first, then m.
 */
export const Mat23_mul_Mat23 = (m: Mat23, other: Mat23): Mat23 => {
    return new Mat23(
        other.a * m.a + other.b * m.c,
        other.a * m.b + other.b * m.d,
        other.c * m.a + other.d * m.c,
        other.c * m.b + other.d * m.d,
        other.e * m.a + other.f * m.c + m.e,
        other.e * m.b + other.f * m.d + m.f,
    );
};
// | a c e |   | 1 0 x |
// | b d f | * | 0 1 y |
// | 0 0 1 |   | 0 0 1 |
/**
 * Translates m in place by t in m's local (pre-transform) coordinates: m = m *
 * T(t). Returns m.
 */
export const Mat23_translateSelfV = (m: Mat23, t: Vec2): Mat23 => {
    m.e += t.x * m.a + t.y * m.c;
    m.f += t.x * m.b + t.y * m.d;
    Mat23__inverse_map.delete(m);
    return m;
};
// | a c e |   | 1 0 x |
// | b d f | * | 0 1 y |
// | 0 0 1 |   | 0 0 1 |
/**
 * Translates m in place by (x, y) in m's local (pre-transform) coordinates: m =
 * m * T(x, y). Returns m.
 */
export const Mat23_translateSelf = (m: Mat23, x: number, y: number): Mat23 => {
    m.e += x * m.a + y * m.c;
    m.f += x * m.b + y * m.d;
    Mat23__inverse_map.delete(m);
    return m;
};
// | a c e |   | c -s 0 |
// | b d f | * | s  c 0 |
// | 0 0 1 |   | 0  0 1 |
/**
 * Rotates m in place by degrees in m's local coordinates: m = m * R(degrees).
 * Returns m.
 */
export const Mat23_rotateSelf = (m: Mat23, degrees: Degrees): Mat23 => {
    const radians = deg2rad(degrees);
    const c = cos(radians);
    const s = sin(radians);
    const oldA = m.a;
    const oldB = m.b;
    m.a = c * m.a + s * m.c;
    m.b = c * m.b + s * m.d;
    m.c = c * m.c - s * oldA;
    m.d = c * m.d - s * oldB;
    Mat23__inverse_map.delete(m);
    return m;
};
// | a c e |   | x 0 0 |
// | b d f | * | 0 y 0 |
// | 0 0 1 |   | 0 0 1 |
/**
 * Scales m in place by (s.x, s.y) in m's local coordinates: m = m * S(s).
 * Returns m.
 */
export const Mat23_scaleSelfV = (m: Mat23, s: Vec2): Mat23 => {
    m.a *= s.x;
    m.b *= s.x;
    m.c *= s.y;
    m.d *= s.y;
    Mat23__inverse_map.delete(m);
    return m;
};
// | a c e |   | x 0 0 |
// | b d f | * | 0 y 0 |
// | 0 0 1 |   | 0 0 1 |
/**
 * Scales m in place by (x, y) in m's local coordinates: m = m * S(x, y).
 * Returns m.
 */
export const Mat23_scaleSelf = (m: Mat23, x: number, y: number): Mat23 => {
    m.a *= x;
    m.b *= x;
    m.c *= y;
    m.d *= y;
    Mat23__inverse_map.delete(m);
    return m;
};
// | a c e |   | 1 x 0 |
// | b d f | * | y 1 0 |
// | 0 0 1 |   | 0 0 1 |
/**
 * Skews m in place by angles s.x and s.y in degrees, in m's local coordinates:
 * m = m * Skew(s). Returns m.
 */
export const Mat23_skewSelfV = (m: Mat23, s: Vec2): Mat23 => {
    const x = tan(deg2rad(s.x as Degrees));
    const y = tan(deg2rad(s.y as Degrees));
    const oldA = m.a;
    const oldB = m.b;
    m.a += m.c * y;
    m.b += m.d * y;
    m.c += oldA * x;
    m.d += oldB * x;
    Mat23__inverse_map.delete(m);
    return m;
};
// | a c e |   | 1 x 0 |
// | b d f | * | y 1 0 |
// | 0 0 1 |   | 0 0 1 |
/**
 * Skews m in place by angles x and y in degrees, in m's local coordinates: m =
 * m * Skew(x, y). Returns m.
 */
export const Mat23_skewSelf = (m: Mat23, x: Degrees, y: Degrees): Mat23 => {
    const tx = tan(deg2rad(x));
    const ty = tan(deg2rad(y));
    const oldA = m.a;
    const oldB = m.b;
    m.a += m.c * ty;
    m.b += m.d * ty;
    m.c += oldA * tx;
    m.d += oldB * tx;
    Mat23__inverse_map.delete(m);
    return m;
};
/**
 * Multiplies m by other in place: m = m * other (other applies to points
 * first). Returns m.
 */
export const Mat23_mul_Mat23_i = (m: Mat23, other: Mat23): Mat23 => {
    const a = other.a * m.a + other.b * m.c;
    const b = other.a * m.b + other.b * m.d;
    const c = other.c * m.a + other.d * m.c;
    const d = other.c * m.b + other.d * m.d;
    const e = other.e * m.a + other.f * m.c + m.e;
    const f = other.e * m.b + other.f * m.d + m.f;
    m.a = a;
    m.b = b;
    m.c = c;
    m.d = d;
    m.e = e;
    m.f = f;
    Mat23__inverse_map.delete(m);
    return m;
};
// | a c e |   | x |
// | b d f | * | y |
// | 0 0 1 |   | 1 |
/** New Vec2: point p transformed by m, including translation. */
export const Mat23_transform_Vec2 = (m: Mat23, p: Vec2) => {
    return new Vec2(m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f);
};
// | a c e |   | x |
// | b d f | * | y |
// | 0 0 1 |   | 1 |
/**
 * Transforms point p by m (including translation) into out, mutating out;
 * returns out.
 */
export const Mat23_transformPointV_m = (m: Mat23, p: Vec2, out: Vec2): Vec2 => {
    const tmp = p.x;
    out.x = m.a * p.x + m.c * p.y + m.e;
    out.y = m.b * tmp + m.d * p.y + m.f;
    return out;
};
// | a c e |   | x |
// | b d f | * | y |
// | 0 0 1 |   | 0 |
/**
 * Transforms direction v by m's linear part only (no translation) into out,
 * mutating out; returns out.
 */
export const Mat23_transformVectorV_m = (
    m: Mat23,
    v: Vec2,
    out: Vec2,
): Vec2 => {
    const tmp = v.x;
    out.x = m.a * v.x + m.c * v.y;
    out.y = m.b * tmp + m.d * v.y;
    return out;
};
// | a c e |   | x |
// | b d f | * | y |
// | 0 0 1 |   | 1 |
/**
 * Transforms point (x, y) by m (including translation) into out, mutating out;
 * returns out.
 */
export const Mat23_transformPoint_m = (
    m: Mat23,
    x: number,
    y: number,
    out: Vec2,
): Vec2 => {
    const tmp = x;
    out.x = m.a * x + m.c * y + m.e;
    out.y = m.b * tmp + m.d * y + m.f;
    return out;
};
// | a c e |   | x |
// | b d f | * | y |
// | 0 0 1 |   | 0 |
/**
 * Transforms direction (x, y) by m's linear part only (no translation) into
 * out, mutating out; returns out.
 */
export const Mat23_transformVector_m = (
    m: Mat23,
    x: number,
    y: number,
    out: Vec2,
): Vec2 => {
    const tmp = x;
    out.x = m.a * x + m.c * y;
    out.y = m.b * tmp + m.d * y;
    return out;
};

/** Determinant of m's linear part (a * d - b * c). */
export const Mat23_det = (m: Mat23) => {
    return m.a * m.d - m.b * m.c;
};

const Mat23__inverse_map = new WeakMap<Mat23, Mat23>();
/**
 * The inverse of m, cached per matrix: repeat calls return the same object
 * until a mutating Mat23_*Self/setIdentity/mul_i/copyFrom call discards the
 * cache (writing m's fields directly do not). A singular m gives Infinity/NaN
 * entries.
 */
export const Mat23_inverse = (m: Mat23) =>
    Mat23__inverse_map.getOrInsertComputed(m, () => {
        const det = Mat23_det(m);
        const i = new Mat23(
            m.d / det,
            -m.b / det,
            -m.c / det,
            m.a / det,
            (m.c * m.f - m.d * m.e) / det,
            (m.b * m.e - m.a * m.f) / det,
        );
        Mat23__inverse_map.set(i, m);
        return i;
    });
// The translation is directly accessible
/** New Vec2: m's translation (e, f). */
export const Mat23_getTranslation = (m: Mat23) => {
    return new Vec2(m.e, m.f);
};
// Using atan2(y, x) = angle
// since a = sx * cos(angle)
//       b = sx * sin(angle)
// and atan2 does y / x, thus sx is eliminated
/** Result is in **degrees** */
export const Mat23_getRotation = (m: Mat23): Degrees => {
    if (m.a || m.b) {
        return rad2deg(atan2(m.b, m.a));
    } else {
        return (90 - rad2deg(atan2(m.d, m.c))) as Degrees;
    }
};
// Using cos^2 + sin^2 = 1, thus sqrt(a^2 + b^2) contains the scale
// since a = sx * cos(angle)
//       b = sx * sin(angle)
/**
 * New Vec2: the scale extracted from m's linear part (the y scale carries the
 * sign of the determinant); (0, 0) if m is singular.
 */
export const Mat23_getScale = (m: Mat23) => {
    const d = Mat23_det(m);
    if (d != 0) {
        if (m.a || m.b) {
            const r = sqrt(m.a * m.a + m.b * m.b);
            return new Vec2(r, d / r);
        } else if (m.c || m.d) {
            const s = sqrt(m.c * m.c + m.d * m.d);
            return new Vec2(d / s, s);
        }
    }
    return new Vec2(0);
};
/**
 * New Vec2: the skew extracted from m's linear part, in degrees (plain Vec2
 * components, which cannot carry the Degrees brand), reported on one axis with
 * the other 0; (0, 0) for a zero linear part.
 */
export const Mat23_getSkew = (m: Mat23) => {
    if (m.a || m.b) {
        return new Vec2(
            rad2deg(atan2(m.a * m.c + m.b * m.d, m.a * m.a + m.b * m.b)),
            0,
        );
    } else if (m.c || m.d) {
        return new Vec2(
            0,
            rad2deg(atan2(m.a * m.c + m.b * m.d, m.c * m.c + m.d * m.d)),
        );
    }
    return new Vec2(0);
};

/** The frozen identity Mat23. */
export const M23_IDENTITY = /* @__PURE__ */ freeze(new Mat23());
