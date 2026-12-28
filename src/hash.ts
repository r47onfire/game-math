import { imul, sqrt } from "lib0/math";
import { asin, PI, sin } from "./common";
import { Vec2 } from "./linearAlgebra/Vec2";

/**
 * Java string hash (hash = 31 * hash + charCode per character), as a signed
 * 32-bit integer; the empty string hashes to 0.
 */
export const javaHash = (s: string) => {
    let hash = 0;
    for (let i = 0; i < s.length; i++)
        hash = (imul(hash, 31) + s.charCodeAt(i)) | 0;
    return hash;
};

/**
 * Szudzik pairing: maps a pair of non-negative integers (x, y) to a unique
 * non-negative integer. From http://szudzik.com/ElegantPairing.pdf.
 */
export const szudzikPair = (x: number, y: number) => {
    return x >= y ? x * x + x + y : y * y + x;
};

/** Inverse of szudzikPair: unpacks a paired key back into its [x, y] pair. */
export const unszudzik = (key: number): [number, number] => {
    const root = Math.floor(sqrt(key));
    const rest = key - root * root;
    return rest < root ? [rest, root] : [root, rest - root];
};

/**
 * Szudzik pairing for signed integers. From
 * https://www.vertexfragment.com/ramblings/cantor-szudzik-pairing-functions/
 * (variant B).
 */
export const szudzikPairSigned = (x: number, y: number) => {
    const a = x >= 0.0 ? 2.0 * x : -2.0 * x - 1.0;
    const b = y >= 0.0 ? 2.0 * y : -2.0 * y - 1.0;
    const c = szudzikPair(a, b) * 0.5;

    if ((a >= 0.0 && b < 0.0) || (a < 0.0 && b >= 0.0)) {
        return -c - 1;
    }
    return c;
};

const mash = (t: number) => {
    return (0.5 + asin(sin(65432 * t)) / PI) % 1;
};

/**
 * Deterministic pseudo-random point derived from t, with both components in
 * [-1, 1). Returns a new Vec2.
 */
export const mashToPoint = (t: number) => {
    const rand1 = mash(t);
    const rand2 = mash(rand1);
    return new Vec2(rand1 * 2 - 1, rand2 * 2 - 1);
};

/**
 * Deterministic pseudo-random number in [0, 1) derived from the (integer)
 * coordinates of p.
 */
export const mashPoint = (p: Vec2) => {
    return mash(szudzikPairSigned(p.x, p.y));
};
