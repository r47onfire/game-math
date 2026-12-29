import type {
    Defined,
    Expand,
    MergeObject,
    Tuple,
    UnionToIntersection,
    UniqueTuple,
} from "../src/types";

/** Exact type equality (distinguishes e.g. `1` from `number`, unlike extends). */
type Equal<A, B> =
    (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
        ? true
        : false;
type AssertAll<T extends true[]> = T;

// If any of these stop holding, this file stops compiling under tsc.
type _typeTests = AssertAll<
    [
        // Tuple
        Equal<Tuple<string, 3>, [string, string, string]>,
        Equal<Tuple<string, 1>, [string]>,
        Equal<Tuple<string, 0>, []>,
        Equal<Tuple<string, number>, string[]>,
        // Defined
        Equal<Defined<{ a: string; b: undefined }>, { a: string }>,
        // X | undefined and optional properties are kept, not dropped

        Equal<
            Defined<{ a: string; b: string | undefined; c?: number }>,
            { a: string; b: string | undefined; c?: number }
        >,
        // distributes over unions

        Equal<Defined<{ a: 1 } | { b: undefined; c: 2 }>, { a: 1 } | { c: 2 }>,
        // UnionToIntersection / Expand

        Equal<UnionToIntersection<{ a: 1 } | { b: 2 }>, { a: 1 } & { b: 2 }>,
        Equal<Expand<{ a: 1 } & { b: 2 }>, { a: 1; b: 2 }>,
        // MergeObject
        Equal<MergeObject<{ a: 1 } | { b: 2 }>, { a: 1; b: 2 }>,
        // an undefined-typed property must not poison the merge to never

        Equal<
            MergeObject<{ a: string; b: undefined } | { b: number }>,
            { a: string; b: number }
        >,
        // UniqueTuple
        Equal<UniqueTuple<"a" | "b", 2>, ["a", "b"] | ["b", "a"]>,
        Equal<UniqueTuple<"a" | "b", 1>, ["a"] | ["b"]>,
        Equal<UniqueTuple<"a" | "b", 0>, []>,
        Equal<UniqueTuple<"a" | "b", 3>, never>,
    ]
>;

// Negative checks: these assignments must stay errors.
const _negatives = () => {
    // @ts-expect-error Tuple<string, 2> has exactly two elements
    const tooShort: Tuple<string, 2> = ["a"];
    // @ts-expect-error UniqueTuple elements must be distinct
    const dup: UniqueTuple<"a" | "b", 2> = ["a", "a"];
    // @ts-expect-error MergeObject result has both properties, b is number
    const merged: MergeObject<{ a: string } | { b: number }> = { a: "x" };
};
