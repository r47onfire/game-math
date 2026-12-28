import { from as Array_from } from "lib0/array";
import { min } from "lib0/math";

/**
 * An immutable singly linked list. Operations return new lists that share the
 * untouched tail with the original.
 */
export class LinkedListNode<T> {
    /** The current length of the list, starting from this node. */
    readonly length: number;
    /** The rest of the list. */
    readonly next: this | null;
    constructor(
        /** The value stored at this index. */
        public readonly value: T,
        next: LinkedList<T>,
    ) {
        this.next = next as this;
        this.length = LinkedList_length(next) + 1;
    }
}

/**
 * Either a node holding a value and the rest of the list, or null for the empty
 * list.
 */
export type LinkedList<T> = LinkedListNode<T> | null;
/**
 * Prepend a value to a list.
 *
 * @param top - The existing list.
 * @param value - The value to put at the head.
 * @returns The new list, with top as its tail.
 */
export const LinkedList_push = <T>(
    top: LinkedList<T>,
    value: T,
): LinkedListNode<T> => {
    return new LinkedListNode(value, top);
};
/**
 * Get the number of values in a list, accounting for null (empty list).
 *
 * @param ll - The list.
 * @returns Its {@link LinkedListNode.length length}; or 0 for the empty list.
 */
export const LinkedList_length = (ll: LinkedList<any>): number => {
    return ll ? ll.length : 0;
};
/**
 * Split a non-empty list into its head value and the rest.
 *
 * @param ll - The list; must not be empty.
 * @returns A [value, rest] pair.
 */
export const LinkedList_pop = <T extends LinkedListNode<any>>(
    ll: T,
): [value: T["value"], rest: T | null] => {
    return [ll.value, ll.next];
};
/**
 * Take up to popAmount values off the head of a list.
 *
 * @param ll - The list.
 * @param popAmount - How many values to take at most.
 * @returns A [values, rest] pair: the taken values in list order, and the
 *   remaining list (null if everything was taken).
 */
export const LinkedList_popN = <T extends LinkedListNode<any>>(
    ll: T | null,
    popAmount: number,
): [values: T["value"][], rest: T | null] => {
    const out: T["value"][] = Array_from({
        length: min(popAmount, LinkedList_length(ll)),
    });
    let i = 0;
    for (; popAmount > 0 && ll; popAmount--, ll = ll.next) {
        out[i++] = ll.value;
    }
    return [out, ll];
};
/**
 * Prepend several values to a list, keeping their order: moreValues[0] becomes
 * the new head, followed by the rest and then ll.
 *
 * @param ll - The existing list.
 * @param moreValues - The values to prepend.
 * @returns The new list.
 */
export const LinkedList_pushAll = <T>(
    ll: LinkedList<T>,
    moreValues: T[],
): LinkedList<T> => {
    for (let i = moreValues.length - 1; i >= 0; i--)
        ll = LinkedList_push(ll, moreValues[i]!);
    return ll;
};
/**
 * Build a list from an array, keeping the array order.
 *
 * @param array - The values.
 * @returns The list, or null for an empty array.
 */
export const LinkedList_fromArray = <T>(array: T[]): LinkedList<T> =>
    LinkedList_pushAll(null, array);
/**
 * Collect a list's values into an array, in list order.
 *
 * @param list - The list.
 * @returns The values as an array.
 */
export const LinkedList_toArray = <T>(list: LinkedList<T>): T[] =>
    LinkedList_popN(list, Infinity)[0];
/**
 * Concatenate two lists: the values of first followed by the values of second.
 * The second list is shared, not copied (this is fine as {@link LinkedListNode}
 * is immutable).
 *
 * @param first - The list whose values come first.
 * @param second - The list whose values come after.
 * @returns The concatenated list.
 */
export const LinkedList_concat = <T>(
    first: LinkedList<T>,
    second: LinkedList<T>,
): LinkedList<T> => {
    return LinkedList_pushAll(second, LinkedList_toArray(first));
};
/**
 * Reverse a list.
 *
 * @param list - The list to reverse.
 * @returns A new list with the values in reverse order.
 */
export const LinkedList_reverse = <T>(list: LinkedList<T>): LinkedList<T> => {
    let result: LinkedList<T> = null;
    for (; list; list = list.next) {
        result = LinkedList_push(result, list.value);
    }
    return result;
};
