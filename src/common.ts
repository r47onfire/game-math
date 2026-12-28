import type { Radians } from "./angle";

declare global {
    interface Math {
        sin(angle: Radians): number;
        cos(angle: Radians): number;
        tan(angle: Radians): number;
        asin(value: number): Radians;
        acos(value: number): Radians;
        atan(value: number): Radians;
        atan2(y: number, x: number): Radians;
    }
}

export const sin = Math.sin;
export const cos = Math.cos;
export const tan = Math.tan;
/** The constant pi (Math.PI). */
export const PI = /* @__PURE__ */ Math.PI as Radians;
/** A full turn in radians: 2 * PI. */
export const TAU = /* @__PURE__ */ (PI * 2) as Radians;
/** A quarter turn in radians: PI / 2. */
export const HALF_PI = /* @__PURE__ */ (PI / 2) as Radians;
export const atan2 = Math.atan2;
export const asin = Math.asin;
export const acos = Math.acos;
export const atan = Math.atan;

/**
 * Whether sub is a strict subclass of super_ (sub.prototype instanceof super_);
 * a class is not a subclass of itself.
 */
export const issubclass = <A, B>(
    sub: abstract new (...args: any[]) => A,
    super_: abstract new (...args: any[]) => B,
): A extends B ? true : B extends A ? false : boolean => {
    return (sub.prototype instanceof super_) as any;
};

const idMap = /* @__PURE__ */ new WeakMap<object, number>();
let idCounter = 0;
/**
 * A stable numeric id for an object identity, assigned incrementally from 0 on
 * first sight; the object is held weakly.
 */
export const id = (obj: object): number => {
    if (!idMap.has(obj)) idMap.set(obj, idCounter++);
    return idMap.get(obj)!;
};

/** Computes (x << shr) | (x >> (32 - shr)) in signed 32-bit arithmetic. */
export const rotate32 = (x: number, shr: number) =>
    (x << shr) | (x >> (32 - shr));
