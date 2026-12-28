# Classes

## graph

### `BinaryHeap`
A binary heap (priority queue). Items come out in the order given by the
compare function: compareFn(a, b) returning true means a leaves before b, so
the default (a &lt; b) is a min-heap.
```ts
constructor<T>(compareFn: (a: T, b: T) => boolean): BinaryHeap<T>
```
**Methods:**
- `insert(item: T): void` — Insert an item into the binary heap
- `remove(): T | null | undefined` — Remove the smallest item from the binary heap in case of a min heap or
the greatest item from the binary heap in case of a max heap
- `clear(): void` — Remove all items
