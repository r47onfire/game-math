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
