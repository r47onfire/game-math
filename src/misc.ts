import { isArray } from "lib0/array";
import { stringify } from "lib0/json";
import { max, min } from "lib0/math";
import { Degrees } from "./angle";
import { cos } from "./common";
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
export const clampAngle = (degrees: Degrees): Degrees => {
    let wrapped = degrees % 360;
    if (wrapped < -180) {
        wrapped += 360;
    } else if (wrapped > 180) {
        wrapped -= 360;
    }
    return wrapped as Degrees;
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
export const lerpAngle = (a: Degrees, b: Degrees, t: number): Degrees => {
    return clampAngle((a + clampAngle((b - a) as Degrees) * t) as Degrees);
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

/**
 * True if the objects are deeply equal. Ignores prototypes (only checks own
 * properties).
 */
export const deepEqual = <T>(a: T, b: T): boolean => {
    if (a === b) return true;
    if (
        typeof a !== "object" ||
        typeof b !== "object" ||
        a === null ||
        b === null
    )
        return false;
    if (isArray(a) && isArray(b))
        return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
    if (isArray(a) !== isArray(b)) return false;

    const keysA = Reflect.ownKeys(a);
    const keysB = Reflect.ownKeys(b);
    if (keysA.length !== keysB.length) return false;

    for (const key of keysA) {
        if (!keysB.includes(key)) return false;
        if (!deepEqual((<any>a)[key], (<any>b)[key])) return false;
    }
    return true;
};

/**
 * Topological sort of a graph of items and their dependencies. Returns a list
 * of the objects sorted so that all of the dependencies of an object come
 * before it, or throws an error if there are circular dependencies.
 */
export const tsort = <T, U>(
    objects: T[],
    getID: (obj: T) => U,
    getDepended: (obj: T) => U[],
): T[] => {
    const nameMap = new Map(objects.map((c) => [getID(c), c]));
    const sorted: T[] = [];
    const visited = new Set<T>();
    const visiting = new Set<T>();
    const visit = (obj: T) => {
        if (visited.has(obj)) return;
        if (visiting.has(obj)) {
            throw new Error(
                `Circular dependency detected with ${stringify(getID(obj))}`,
            );
        }
        visiting.add(obj);
        for (const requiredId of getDepended(obj)) {
            const required = nameMap.get(requiredId);
            if (required) {
                visit(required);
            }
        }
        visiting.delete(obj);
        visited.add(obj);
        sorted.push(obj);
    };
    objects.forEach((c) => visit(c));
    return sorted;
};
