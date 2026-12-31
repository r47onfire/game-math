/**
 * Type-level utilities: fixed-length tuples, union/intersection manipulation,
 * and object merging. These are pure types; nothing here exists at runtime.
 *
 * @module types
 */

/**
 * A tuple of exactly `N` elements of type `T` (or a plain `T[]` when `N` is a
 * general `number`).
 */
export type Tuple<T, N extends number> = N extends N
    ? number extends N
        ? T[]
        : _TupleOf<T, N, []>
    : never;
/**
 * Recursive builder for {@link Tuple}: prepends `T` until `R` has `N` elements.
 * Generally, you should use Tuple directly and not this.
 */
export type _TupleOf<
    T,
    N extends number,
    R extends unknown[],
> = R["length"] extends N ? R : _TupleOf<T, N, [T, ...R]>;

/** A tuple/array type with its first element removed. */
export type DropFirst<T extends any[]> = T extends [any, ...infer Rest]
    ? Rest
    : [];

/** Takes a tuple and replaces all the items of the tuple with E's. */
export type AnyTuple<T extends readonly unknown[], E> = {
    [I in keyof T]: E;
};

/** `T` with all `readonly` modifiers removed. */
export type Writable<T> = { -readonly [P in keyof T]: T[P] };

/**
 * Distributes over a union and wraps each member in a single-element tuple.
 *
 * @example
 *     type A = WrapUnionMembers<"a" | "b">;
 *     // ["a"] | ["b"]
 */
export type WrapUnionMembers<T> = T extends unknown ? [T] : never;

/**
 * Expands a tuple whose elements may be unions into the union of all tuples
 * formed by picking one member from each element (the Cartesian product).
 *
 * @example
 *     type C = CombinationTupleMembers<[1 | 2, "a" | "b"]>;
 *     // [1, "a"] | [1, "b"] | [2, "a"] | [2, "b"]
 */
export type CombinationTupleMembers<T> = T extends []
    ? T
    : T extends [infer F, ...infer R]
      ? [...WrapUnionMembers<F>, ...CombinationTupleMembers<R>]
      : never;

/**
 * Removes every tuple that contains a repeated element. Works on a single tuple
 * or on a union of tuples, since the conditional type distributes.
 *
 * An element counts as a duplicate when it is assignable to any element that
 * follows it, so this check is based on assignability rather than strict
 * equality. For literal types, the two behave the same.
 *
 * @example
 *     type N = NoDuplicateElements<["a", "b"] | ["a", "a"]>;
 *     // ["a", "b"]
 */
export type NoDuplicateElements<T> = T extends []
    ? []
    : T extends [infer F, ...infer R]
      ? F extends R[number]
          ? never
          : [F, ...NoDuplicateElements<R>]
      : never;

/**
 * Produces every ordered arrangement of `L` distinct members of `U`.
 *
 * @example
 *     type P = UnionPermutations<"a" | "b" | "c", 2>;
 *     // ["a", "b"] | ["a", "c"] | ["b", "a"] | ["b", "c"] | ["c", "a"] | ["c", "b"]
 */
export type UnionPermutations<U, L extends number> = NoDuplicateElements<
    CombinationTupleMembers<Tuple<U, L>>
>;

/**
 * `T` with every property whose type is exactly `undefined` removed.
 * Distributes over unions, so each member is cleaned separately. A property
 * typed `X | undefined` (including an optional property) is kept; only a
 * property that can _only_ be `undefined` is dropped. Mainly a building block
 * for {@link MergeObject}.
 */
export type Defined<T> = T extends any
    ? Pick<
          T,
          {
              [K in keyof T]-?: T[K] extends undefined ? never : K;
          }[keyof T]
      >
    : never;

/**
 * `T` with properties `K` marked as optional.
 */
export type PartialBy<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/**
 * The intersection of all members of the union `U`: `UnionToIntersection<{ a: 1
 * } | { b: 2 }>` is `{ a: 1 } & { b: 2 }`. Works by putting `U` in a
 * contravariant position (function parameter), where inference collects the
 * members as an intersection.
 */
export type UnionToIntersection<U> = (
    U extends any ? (k: U) => void : never
) extends (k: infer I) => void
    ? I
    : never;

/**
 * Flattens an intersection (or other composed object type) into a single object
 * type with the same properties: `Expand<{ a: 1 } & { b: 2 }>` is `{ a: 1; b: 2
 * }`. Semantically the identity; it exists so that hovers and error messages
 * show the merged shape instead of the composition.
 */
export type Expand<T> = T extends infer U
    ? {
          [K in keyof U]: U[K];
      }
    : never;

/**
 * Merges a union of object types into one object type with all of their
 * properties: `MergeObject<{ a: 1 } | { b: 2 }>` is `{ a: 1; b: 2 }`.
 * Properties typed exactly `undefined` are dropped from each member first (by
 * using {@link Defined}).
 */
export type MergeObject<T> = Expand<UnionToIntersection<Defined<T>>>;

/**
 * The union of all tuples of length `N` whose elements are distinct members of
 * the string union `T`: `UniqueTuple<"a" | "b", 2>` is `["a", "b"] | ["b",
 * "a"]`. `never` when `N` exceeds the number of members of `T`. The union grows
 * factorially, so keep `T` and `N` small. TS7's default settings give the "too
 * complex" error ar around
 */
export type UniqueTuple<
    T extends string,
    N extends number,
    Acc extends T[] = [],
> = Acc["length"] extends N
    ? Acc
    : {
          [K in Exclude<T, Acc[number]>]: UniqueTuple<T, N, [...Acc, K]>;
      }[Exclude<T, Acc[number]>];

/**
 * A matrix of strings: a readonly array of readonly string arrays, e.g. rows of
 * field names. Mostly useful as a generic constraint.
 */
export type StringMatrix = readonly (readonly string[])[];

/** Strip a prefix from a string type. */
export type StripPrefix<
    P extends string,
    T extends string,
> = T extends `${P}${infer U}` ? U : never;

/** Strip a suffix from a string type. */
export type StripSuffix<
    T extends string,
    S extends string,
> = T extends `${infer U}${S}` ? U : never;
