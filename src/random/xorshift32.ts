import { RandomSource } from ".";

/**
 * Create a xorshift32 pseudorandom source.
 *
 * @param seed - The initial 32-bit state; 0 is replaced by 1.
 */
export const xorshift32 = (seed: number): RandomSource => {
    seed ||= 1;
    return () => {
        seed ^= seed << 13;
        seed ^= seed >> 17;
        seed ^= seed << 5;
        return (seed >>> 0) / 0x100000000;
    };
};
