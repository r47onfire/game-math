import { abs, max, sqrt } from "lib0/math";
import type { Radians } from "../angle";
import { cos, sin } from "../common";
import { V2_DOWN, V2_RIGHT, Vec2 } from "./Vec2";

/** A 2x2 matrix with rows (a, b) and (c, d), in constructor order. */
export class Mat2 {
    // 2x2 matrix
    // | a b |
    // | c d |

    constructor(
        public a: number,
        public b: number,
        public c: number,
        public d: number,
    ) {}
}

/** New Mat2: the matrix product m * other. */
export const Mat2_mul_Mat2 = (m: Mat2, other: Mat2) => {
    return new Mat2(
        m.a * other.a + m.b * other.c,
        m.a * other.b + m.b * other.d,
        m.c * other.a + m.d * other.c,
        m.c * other.b + m.d * other.d,
    );
};

/** New Vec2: m applied to point (m * point). */
export const Mat2_transformPoint = (m: Mat2, point: Vec2): Vec2 => {
    return new Vec2(
        m.a * point.x + m.b * point.y,
        m.c * point.x + m.d * point.y,
    );
};

/** New Mat2: the inverse of m (a singular m gives Infinity/NaN entries). */
export const Mat2_inverse = (m: Mat2) => {
    const det = Mat2_det(m);
    return new Mat2(m.d / det, -m.b / det, -m.c / det, m.a / det);
};

/** New Mat2: the transpose of m. */
export const Mat2_transpose = (m: Mat2) => {
    return new Mat2(m.a, m.c, m.b, m.d);
};

/**
 * The eigenvalues of m as [larger, smaller]; the discriminant is clamped at 0,
 * so a matrix with complex eigenvalues yields its real part twice.
 */
export const Mat2_eigenvalues = (m_: Mat2): [number, number] => {
    const m = Mat2_trace(m_) / 2;
    const d = Mat2_det(m_);
    // for equal eigenvalues (e.g. a rotated circle) rounding error can
    // make m*m - d negative
    const disc = sqrt(max(m * m - d, 0));
    return [m + disc, m - disc];
};

/**
 * Unnormalized eigenvectors [v1, v2] for eigenvalues e1 and e2 of m (as from
 * Mat2_eigenvalues); for a diagonal m these are the frozen V2_RIGHT/V2_DOWN
 * axis vectors, in eigenvalue order.
 */
export const Mat2_eigenvectors = (
    m: Mat2,
    e1: number,
    e2: number,
): [Vec2, Vec2] => {
    if (m.c != 0) {
        return [new Vec2(e1 - m.d, m.c), new Vec2(e2 - m.d, m.c)];
    } else if (m.b != 0) {
        return [new Vec2(m.b, e1 - m.a), new Vec2(m.b, e2 - m.a)];
    } else {
        if (abs(Mat2_transformPoint(m, V2_RIGHT).x - e1) < Number.EPSILON) {
            return [V2_RIGHT, V2_DOWN];
        } else {
            return [V2_DOWN, V2_RIGHT];
        }
    }
};

/** Determinant of m. */
export const Mat2_det = (m: Mat2) => {
    return m.a * m.d - m.b * m.c;
};

/** Trace of m (a + d). */
export const Mat2_trace = (m: Mat2) => {
    return m.a + m.d;
};

/**
 * New Mat2 with entries [[cos, sin], [-sin, cos]] for the given angle in
 * radians.
 */
export const Mat2_fromRotation = (radians: Radians) => {
    const c = cos(radians);
    const s = sin(radians);
    return new Mat2(c, s, -s, c);
};

/** New Mat2: the diagonal scale matrix diag(x, y). */
export const Mat2_fromScale = (x: number, y: number) => {
    return new Mat2(x, 0, 0, y);
};
