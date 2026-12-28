import { isArray } from "lib0/array";
import { add, floor } from "lib0/math";
import { RandomSource } from ".";
import { Color } from "../color";
import { Vec2, Vec2_lerp } from "../linearAlgebra";
import { lerpNumber } from "../misc";
import { swap } from "../dsa/sort";

/**
 * Generate a random number between two values.
 *
 * @example
 *     ```js
 *     const rng = ...;
 *     const value = Random_floatBetween(rng, 10, 20) // Returns number between 10-20
 *     ```;
 *
 * @param a - The minimum value.
 * @param b - The maximum value.
 * @returns A number between a and b.
 */

export const Random_floatBetween = (
    random: RandomSource,
    a: number,
    b: number,
): number => {
    return lerpNumber(a, b, random());
};

/**
 * Generate a random integer between two values: the floor of a random float
 * between them, so integer bounds a < b give a result in [a, b).
 *
 * @param random - The random source.
 * @param a - The minimum value.
 * @param b - The maximum value (exclusive for integer bounds).
 * @returns The floored random value.
 */
export const Random_intBetween = (
    random: RandomSource,
    a: number,
    b: number,
): number => {
    return floor(Random_floatBetween(random, a, b));
};

/**
 * Generate a random float below a bound.
 *
 * @param random - The random source.
 * @param a - The bound.
 * @returns A number in [0, a) for a positive a.
 */
export const Random_floatBelow = (random: RandomSource, a: number): number => {
    return random() * a;
};

/**
 * Generate a random integer below a bound.
 *
 * @param random - The random source.
 * @param a - The bound (exclusive).
 * @returns An integer in [0, a) for a positive integer a.
 */
export const Random_intBelow = (random: RandomSource, a: number): number => {
    return Random_intBetween(random, 0, a);
};
/**
 * Generate a random 2D vector between two vectors.
 *
 * @example
 *     const rng = ...;
 *     const vec = Random_vec2(rng, new Vec2(0, 0), new Vec2(100, 100));
 *
 * @param a - The minimum vector.
 * @param b - The maximum vector.
 * @returns A vector between vectors a and b.
 */

export const Random_vec2 = (random: RandomSource, a: Vec2, b: Vec2): Vec2 => {
    return Vec2_lerp(a, b, random());
};
/**
 * Generate a random color between two colors.
 *
 * @example
 *     const rng = ...;
 *     const color = Random_color(rng, new Color(0,0,0), new Color(255,255,255))
 *
 * @param a - The first color.
 * @param b - The second color.
 * @returns A color between colors a and b.
 */

export const Random_color = (
    random: RandomSource,
    a: Color,
    b: Color,
): Color => {
    return new Color(
        Random_floatBetween(random, a.r, b.r),
        Random_floatBetween(random, a.g, b.g),
        Random_floatBetween(random, a.b, b.b),
    );
};

/**
 * Roll against a probability.
 *
 * @param random - The random source.
 * @param p - The probability of success, 0-1.
 * @returns True with probability p (the roll succeeds on random() <= p).
 */
export const Random_chance = (random: RandomSource, p: number): boolean => {
    return random() <= p;
};

/**
 * Shuffle a list in place (Fisher-Yates).
 *
 * @param random - The random source.
 * @param list - The list to shuffle; it is mutated.
 * @returns The same list, shuffled.
 */
export const Random_shuffle_inPlace = <T>(
    random: RandomSource,
    list: T[],
): T[] => {
    for (let i = list.length - 1; i > 0; i--) {
        swap(list, i, Random_intBelow(random, i + 1));
    }
    return list;
};

/**
 * Pick a random subset of a list, without modifying the list. If count is at
 * least the list length, a copy of the whole list is returned unshuffled.
 *
 * @param random - The random source.
 * @param list - The list to sample from.
 * @param count - How many items to pick.
 * @returns Up to count items from the list, in random order.
 */
export const Random_sample = <T>(
    random: RandomSource,
    list: T[],
    count: number,
): T[] => {
    return list.length <= count
        ? list.slice()
        : Random_shuffle_inPlace(random, list.slice()).slice(0, count);
};

/**
 * Pick a random item from a list.
 *
 * @param random - The random source.
 * @param list - The list to pick from; must not be empty.
 * @returns One item of the list, chosen uniformly.
 */
export const Random_choice = <T>(random: RandomSource, list: T[]): T => {
    return list[Random_intBelow(random, list.length)]!;
};

// Originally called "roulette" by MF
/**
 * Pick an index with probability proportional to its weight.
 *
 * @param random - The random source.
 * @param probabilities - The weight of each index; must not be empty.
 * @returns An index into probabilities.
 */
export const Random_indexWeighted = (
    random: RandomSource,
    probabilities: number[],
): number => {
    const sum = probabilities.reduce(add, 0);
    // Make a random number
    const value = Random_floatBelow(random, sum);
    // Search for the first index for which the cumulative probability is greater
    let index = 0;
    let probabilitySum = probabilities[0]!;
    while (value > probabilitySum) {
        probabilitySum += probabilities[++index]!;
    }
    return index;
};

// Originally called "gacha" by MF
/**
 * Pick an item with probability proportional to its weight.
 *
 * @param random - The random source.
 * @param items - The items and their weights, as [item, weight] pairs, a Map
 *   from item to weight, or a record from item name to weight.
 * @returns One of the items.
 */
export const Random_chooseWeighted = <T>(
    random: RandomSource,
    items: [T, number][] | Map<T, number> | Record<string, number>,
): T => {
    if (items instanceof Map) {
        items = [...items.entries()];
    } else if (!isArray(items)) {
        items = Object.entries(items) as [T, number][];
    }
    const list = items.map((i) => i[0]);
    const probabilities = items.map((i) => i[1]);
    return list[Random_indexWeighted(random, probabilities)]!;
};
