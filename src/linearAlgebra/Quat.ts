import { abs, sqrt } from "lib0/math";
import { acos, cos, sin } from "../common";
import { Degrees, deg2rad } from "../angle";
import { Mat4 } from "./Mat4";
import { Vec3, Vec3_unit } from "./Vec3";

/** A quaternion with components (x, y, z, w), w being the scalar part. */
export class Quat {
    constructor(
        public x: number,
        public y: number,
        public z: number,
        public w: number,
    ) {}
}

/**
 * New Quat: rotation by angle degrees about axis (axis is normalized
 * internally).
 */
export const Quat_fromAxisAngle = (axis: Vec3, angle: Degrees) => {
    axis = Vec3_unit(axis);
    const radians = deg2rad(angle);
    const s = sin(radians / 2);
    return new Quat(axis.x * s, axis.y * s, axis.z * s, cos(radians / 2));
};

/** New Mat4: the rotation matrix for q, assuming q is a unit quaternion. */
export const Quat_toMat4 = (q: Quat): Mat4 => {
    const x = q.x;
    const y = q.y;
    const z = q.z;
    const w = q.w;

    return new Mat4([
        1 - 2 * y * y - 2 * z * z,
        2 * x * y - 2 * w * z,
        2 * x * z + 2 * w * y,
        0,
        2 * x * y + 2 * w * z,
        1 - 2 * x * x - 2 * z * z,
        2 * y * z - 2 * w * x,
        0,
        2 * x * z - 2 * w * y,
        2 * y * z + 2 * w * x,
        1 - 2 * x * x - 2 * y * y,
        0,
        0,
        0,
        0,
        1,
    ]);
};

/** New Quat: q + other, componentwise. */
export const Quat_add = (q: Quat, other: Quat) => {
    return new Quat(q.x + other.x, q.y + other.y, q.z + other.z, q.w + other.w);
};

/** New Quat: q - other, componentwise. */
export const Quat_sub = (q: Quat, other: Quat) => {
    return new Quat(q.x - other.x, q.y - other.y, q.z - other.z, q.w - other.w);
};

/**
 * New Quat: the Hamilton product q * other (composing rotations, other applies
 * first).
 */
export const Quat_mul = (q: Quat, other: Quat) => {
    return new Quat(
        q.x * other.w + q.y * other.z - q.z * other.y + q.w * other.x,
        -q.x * other.z + q.y * other.w + q.z * other.x + q.w * other.y,
        q.x * other.y - q.y * other.x + q.z * other.w + q.w * other.z,
        -q.x * other.x - q.y * other.y - q.z * other.z + q.w * other.w,
    );
};

/** New Quat: q * inverse(other). */
export const Quat_div = (q: Quat, other: Quat) => {
    return Quat_mul(q, Quat_inverse(other));
};

/** New Quat: q scaled by scalar. */
export const Quat_sMul = (q: Quat, scalar: number) => {
    return new Quat(q.x * scalar, q.y * scalar, q.z * scalar, q.w * scalar);
};

/** New Quat: q divided by scalar. */
export const Quat_sDiv = (q: Quat, scalar: number) => {
    return new Quat(q.x / scalar, q.y / scalar, q.z / scalar, q.w / scalar);
};

/** Squared length of q. */
export const Quat_length_squared = (q: Quat) => {
    return q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w;
};

/** Length (magnitude) of q. */
export const Quat_length = (q: Quat) => {
    return sqrt(Quat_length_squared(q));
};

/**
 * New Quat: q normalized to unit length (no zero guard, so the zero quaternion
 * gives NaN components).
 */
export const Quat_unit = (q: Quat) => {
    return Quat_sDiv(q, Quat_length(q));
};

/** New Quat: the conjugate (-x, -y, -z, w) of q. */
export const Quat_conjugate = (q: Quat) => {
    return new Quat(-q.x, -q.y, -q.z, q.w);
};

/** New Quat: the inverse of q, conjugate divided by squared length. */
export const Quat_inverse = (q: Quat) => {
    return Quat_sDiv(Quat_conjugate(q), Quat_length_squared(q));
};

/** Whether q and other have exactly equal components. */
export const Quat_equals = (q: Quat, other: Quat) => {
    return (
        q.x === other.x && q.y === other.y && q.z === other.z && q.w === other.w
    );
};

/**
 * New Quat: spherical interpolation (slerp) from q to other by fraction t;
 * near-parallel inputs fall back to their midpoint average, and identical or
 * opposite inputs give a clone of q.
 */
export const Quat_sphericalLerp = (q: Quat, other: Quat, t: number) => {
    const cosHalfTheta =
        q.x * other.x + q.y * other.y + q.z * other.z + q.w * other.w;
    if (abs(cosHalfTheta) >= 1) {
        return Quat_clone(q);
    }
    const halfTheta = acos(cosHalfTheta);
    const sinHalfTheta = sqrt(1 - cosHalfTheta * cosHalfTheta);
    if (abs(sinHalfTheta) < 0.001) {
        return new Quat(
            q.x * 0.5 + other.x * 0.5,
            q.y * 0.5 + other.y * 0.5,
            q.z * 0.5 + other.z * 0.5,
            q.w * 0.5 + other.w * 0.5,
        );
    }
    const ratioA = sin((1 - t) * halfTheta) / sinHalfTheta;
    const ratioB = sin(t * halfTheta) / sinHalfTheta;
    return new Quat(
        q.x * ratioA + other.x * ratioB,
        q.y * ratioA + other.y * ratioB,
        q.z * ratioA + other.z * ratioB,
        q.w * ratioA + other.w * ratioB,
    );
};

/** New Vec3: point p rotated by q, assuming q is a unit quaternion. */
export const Quat_rotate = (q: Quat, p: Vec3) => {
    const { x, y, z, w } = q;
    return new Vec3(
        w * w * p.x +
            2 * y * w * p.z -
            2 * z * w * p.y +
            x * x * p.x +
            2 * y * x * p.y +
            2 * z * x * p.z -
            z * z * p.x -
            y * y * p.x,

        2 * x * y * p.x +
            y * y * p.y +
            2 * z * y * p.z +
            2 * w * z * p.x -
            z * z * p.y +
            w * w * p.y -
            2 * x * w * p.z -
            x * x * p.y,

        2 * x * z * p.x +
            2 * y * z * p.y +
            z * z * p.z -
            2 * w * y * p.x -
            y * y * p.z +
            2 * w * x * p.y -
            x * x * p.z +
            w * w * p.z,
    );
};

/** New Quat with the same components as q. */
export const Quat_clone = (q: Quat) => {
    return new Quat(q.x, q.y, q.z, q.w);
};
