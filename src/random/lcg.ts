import { RandomSource } from ".";

// basic ANSI C LCG
const A = 1103515245;
const C = 12345;
const M = 2147483648;
/**
 * Create a linear congruential pseudorandom source (the ANSI C constants
 * 1103515245, 12345 and 2^31).
 *
 * @param seed - The initial state.
 */
export const LCG = (seed: number): RandomSource => {
    return () => {
        return (seed = (A * seed + C) % M) / M;
    };
};
