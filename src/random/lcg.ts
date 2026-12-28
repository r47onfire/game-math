import { imul } from "lib0/math";
import { RandomSource } from ".";

// basic ANSI C LCG
const A = 1103515245;
const C = 12345;
const M = 0x80000000;
/**
 * Create a linear congruential pseudorandom source (the ANSI C constants
 * 1103515245, 12345 and 0x80000000).
 *
 * @param seed - The initial state.
 */
export const LCG = (seed: number): RandomSource => {
    return () => {
        return (seed = (imul(A, seed) + C) & (M - 1)) / M;
    };
};
