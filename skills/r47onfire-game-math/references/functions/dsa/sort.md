# Functions

## dsa/sort

### `between`
Check whether x is in the half-open range [low, high) under a comparator.
```ts
between<T>(x: T, low: T, high: T, comparator: Comparator<T>): boolean
```
**Parameters:**
- `x: T` — The value to test.
- `low: T` — The inclusive lower bound.
- `high: T` — The exclusive upper bound.
- `comparator: Comparator<T>` — The ordering to compare with.
**Returns:** `boolean` — True if low &lt;= x &lt; high.

### `insertionSort`
Sort an array in place with insertion sort, ascending under the comparator.
Stable, and fast on nearly sorted input.
```ts
insertionSort<T>(a: T[], cmp: Comparator<T>): void
```
**Parameters:**
- `a: T[]` — The array to sort; it is mutated.
- `cmp: Comparator<T>` — The ordering to sort by.

### `swap`
Swap two elements of an array in place.
```ts
swap<T>(a: T[], i: number, j: number): void
```
**Parameters:**
- `a: T[]` — The array; it is mutated.
- `i: number` — Index of the first element.
- `j: number` — Index of the second element.
