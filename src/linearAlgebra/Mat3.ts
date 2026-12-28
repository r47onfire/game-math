import type { Radians } from "../angle";
import { cos, sin } from "../common";
import { Mat2 } from "./Mat2";

/**
 * A 3x3 matrix; constructor arguments are row-major: m11, m12, m13, m21, ...,
 * m33.
 */
export class Mat3 {
    // m11 m12 m13
    // m21 m22 m23
    // m31 m32 m33

    constructor(
        public m11: number,
        public m12: number,
        public m13: number,
        public m21: number,
        public m22: number,
        public m23: number,
        public m31: number,
        public m32: number,
        public m33: number,
    ) {}
}

/** New Mat3 embedding m in the top-left 2x2 block, with m33 = 1 and the rest 0. */
export const Mat3_fromMat2 = (m: Mat2) => {
    return new Mat3(m.a, m.b, 0, m.c, m.d, 0, 0, 0, 1);
};

/** New Mat2 from the top-left 2x2 block of m. */
export const Mat3_toMat2 = (m: Mat3) => {
    return new Mat2(m.m11, m.m12, m.m21, m.m22);
};

/** New Mat3: the matrix product m * other. */
export const Mat3_mul_Mat3 = (m: Mat3, other: Mat3): Mat3 => {
    return new Mat3(
        m.m11 * other.m11 + m.m12 * other.m21 + m.m13 * other.m31,
        m.m11 * other.m12 + m.m12 * other.m22 + m.m13 * other.m32,
        m.m11 * other.m13 + m.m12 * other.m23 + m.m13 * other.m33,
        m.m21 * other.m11 + m.m22 * other.m21 + m.m23 * other.m31,
        m.m21 * other.m12 + m.m22 * other.m22 + m.m23 * other.m32,
        m.m21 * other.m13 + m.m22 * other.m23 + m.m23 * other.m33,
        m.m31 * other.m11 + m.m32 * other.m21 + m.m33 * other.m31,
        m.m31 * other.m12 + m.m32 * other.m22 + m.m33 * other.m32,
        m.m31 * other.m13 + m.m32 * other.m23 + m.m33 * other.m33,
    );
};

/** Determinant of m. */
export const Mat3_det = (m: Mat3): number => {
    return (
        m.m11 * m.m22 * m.m33 +
        m.m12 * m.m23 * m.m31 +
        m.m13 * m.m21 * m.m32 -
        m.m13 * m.m22 * m.m31 -
        m.m12 * m.m21 * m.m33 -
        m.m11 * m.m23 * m.m32
    );
};

/**
 * Rotates the first two rows of m in place (premultiplying the top-left 2x2
 * block by [[cos, sin], [-sin, cos]]); angle in radians. Returns m.
 */
export const Mat3_rotate_i = (m: Mat3, radians: Radians) => {
    const c = cos(radians);
    const s = sin(radians);
    const oldA = m.m11;
    const oldB = m.m12;
    m.m11 = c * m.m11 + s * m.m21;
    m.m12 = c * m.m12 + s * m.m22;
    m.m21 = c * m.m21 - s * oldA;
    m.m22 = c * m.m22 - s * oldB;
    return m;
};

/** Scales the first row of m by x and the second row by y, in place; returns m. */
export const Mat3_scale_i = (m: Mat3, x: number, y: number) => {
    m.m11 *= x;
    m.m12 *= x;
    m.m21 *= y;
    m.m22 *= y;
    return m;
};

/** New Mat3: the inverse of m (a singular m gives Infinity/NaN entries). */
export const Mat3_inverse = (m: Mat3): Mat3 => {
    const det = Mat3_det(m);
    return new Mat3(
        (m.m22 * m.m33 - m.m23 * m.m32) / det,
        (m.m13 * m.m32 - m.m12 * m.m33) / det,
        (m.m12 * m.m23 - m.m13 * m.m22) / det,
        (m.m23 * m.m31 - m.m21 * m.m33) / det,
        (m.m11 * m.m33 - m.m13 * m.m31) / det,
        (m.m13 * m.m21 - m.m11 * m.m23) / det,
        (m.m21 * m.m32 - m.m22 * m.m31) / det,
        (m.m12 * m.m31 - m.m11 * m.m32) / det,
        (m.m11 * m.m22 - m.m12 * m.m21) / det,
    );
};

/** New Mat3: the transpose of m. */
export const Mat3_transpose = (m: Mat3): Mat3 => {
    return new Mat3(
        m.m11,
        m.m21,
        m.m31,
        m.m12,
        m.m22,
        m.m32,
        m.m13,
        m.m23,
        m.m33,
    );
};
