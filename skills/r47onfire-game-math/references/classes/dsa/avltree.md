# Classes

## dsa/avlTree

### `AVLNode`
One node of an AVL tree. The height (1 plus the taller child's height, so a
leaf has height 1) is computed from the children here; keeping the tree
balanced is the job of the AVLTree_ functions, which return new trees that
may share structure with the original (this is fine, as nodes are
immutable).
```ts
constructor<K, V>(key: K, value: V, left: AVLTree<K, V>, right: AVLTree<K, V>): AVLNode<K, V>
```
**Properties:**
- `left: AVLNode<K, V> | null`
- `right: AVLNode<K, V> | null`
- `height: number`
- `key: K`
- `value: V`

### `IntervalNode`
One node of an interval tree: an AVL node keyed by an interval's start, with
the value pairing the stored data with the interval's end (since
AVLNode has no end field). Each node also caches the span of its whole
subtree (leftStart is the smallest start, rightEnd the largest end) so
searches can skip subtrees that lie wholly outside of the query range.
*extends `AVLNode<number, readonly [T, end: number]>`*
```ts
constructor<T>(start: number, dataAndEnd: readonly [T, number], left: IntervalTree<T>, right: IntervalTree<T>): IntervalNode<T>
```
**Properties:**
- `leftStart: number`
- `rightEnd: number`
- `left: IntervalNode<T> | null`
- `right: IntervalNode<T> | null`
- `height: number`
- `key: number`
- `value: readonly [T, number]`
