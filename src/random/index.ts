/**
 * Seedable pseudorandom number generators and random utilities.
 *
 * @module random
 */
/** Should return a number in the range [0, 1) */
export type RandomSource = () => number;

export * from "./alea";
export * from "./lcg";
export * from "./ops";
export * from "./xorshift32";
