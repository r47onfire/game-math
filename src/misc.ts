import { max, min } from "lib0/math";
import { cos, PI } from "./common";
/**
 * Clamps val into the range between a and b; the bounds may be given in either
 * order.
 */
export const clamp = (val: number, a: number, b: number): number => {
    return a > b ? clamp(val, b, a) : min(max(val, a), b);
};

/**
 * Assuming angle is in degrees. Clamps angle to [-180, 180], wrapping properly
 * when it crosses the boundary.
 */
export const clampAngle = (degrees: number) => {
    degrees = degrees % 360;
    if (degrees < -180) {
        degrees += 360;
    } else if (degrees > 180) {
        degrees -= 360;
    }
    return degrees;
};

/**
 * Linear interpolation from a to b by fraction t (t outside [0, 1]
 * extrapolates).
 */
export const lerpNumber = (a: number, b: number, t: number) => {
    return a + (b - a) * t;
};

/**
 * Interpolates from angle a to angle b (both degrees) by fraction t along the
 * shortest arc; result is in degrees, wrapped to [-180, 180].
 */
export const lerpAngle = (a: number, b: number, t: number) => {
    return clampAngle(a + clampAngle(b - a) * t);
};

/**
 * Linearly remaps v from range [l1, h1] to [l2, h2], extrapolating outside the
 * input range.
 */
export const map = (
    v: number,
    l1: number,
    h1: number,
    l2: number,
    h2: number,
): number => {
    return l2 + ((v - l1) / (h1 - l1)) * (h2 - l2);
};

/** Like map, but the result is clamped into the range between l2 and h2. */
export const mapClamped = (
    v: number,
    l1: number,
    h1: number,
    l2: number,
    h2: number,
): number => {
    return clamp(map(v, l1, h1, l2, h2), l2, h2);
};

/** Like the GLSL function of the same name */
export const step = (edge: number, x: number) => {
    return x < edge ? 0 : 1;
};

/** Like the GLSL function of the same name */
export const smoothstep = (edge0: number, edge1: number, x: number) => {
    x = mapClamped(x, edge0, edge1, 0, 1);
    return x * x * (3 - 2 * x);
};

/**
 * Oscillates between lo and hi as t advances: lerp(lo, hi, (periodicFunction(t) + 1)
 * / 2). periodicFunction defaults to -cos, so t is in radians and the result
 * starts at lo; pass a custom lerp for non-number values.
 */
export const wave = <V = number>(
    lo: V,
    hi: V,
    t: number,
    periodicFunction = (t: number) => -cos(t),
    lerp: (a: V, b: V, t: number) => V = lerpNumber as any,
): V => {
    return lerp(lo, hi, (periodicFunction(t) + 1) / 2);
};

/** Converts an angle from degrees to radians. */
export const deg2rad = (deg: number): number => {
    return (deg * PI) / 180;
};

/** Converts an angle from radians to degrees. */
export const rad2deg = (rad: number): number => {
    return (rad * 180) / PI;
};
