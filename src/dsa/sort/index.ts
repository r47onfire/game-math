/**
 * Sorting algorithms.
 *
 * @module dsa/sort
 */
/**
 * Compares two values: negative if a sorts before b, 0 if they are equal,
 * positive if a sorts after b.
 */
export type Comparator<T> = (a: T, b: T) => number;
/** Comparator ordering numbers ascending (a - b). */
export const compareNumbers: Comparator<number> = (a, b) => a - b;
/**
 * Check whether x is in the half-open range [low, high) under a comparator.
 *
 * @param x - The value to test.
 * @param low - The inclusive lower bound.
 * @param high - The exclusive upper bound.
 * @param comparator - The ordering to compare with.
 * @returns True if low <= x < high.
 */
export const between = <T>(x: T, low: T, high: T, comparator: Comparator<T>) =>
    comparator(x, low) >= 0 && comparator(x, high) < 0;

/**
 * Sort an array in place with insertion sort, ascending under the comparator.
 * Stable, and fast on nearly sorted input.
 *
 * @param a - The array to sort; it is mutated.
 * @param cmp - The ordering to sort by.
 */
export const insertionSort = <T>(a: T[], cmp: Comparator<T>) => {
    for (let i = 1; i < a.length; i++) {
        for (let j = i - 1; j >= 0; j--) {
            if (cmp(a[j]!, a[j + 1]!) <= 0) break;
            swap(a, j, j + 1);
        }
    }
};

/**
 * Swap two elements of an array in place.
 *
 * @param a - The array; it is mutated.
 * @param i - Index of the first element.
 * @param j - Index of the second element.
 */
export const swap = <T>(a: T[], i: number, j: number) => {
    const temp = a[i]!;
    a[i] = a[j]!;
    a[j] = temp;
};
