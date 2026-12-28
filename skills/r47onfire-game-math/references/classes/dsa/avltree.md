# Classes

## dsa/avlTree

### `AVLNode`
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
