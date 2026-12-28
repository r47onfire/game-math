# Classes

## dsa

### `LinkedListNode`
An immutable singly linked list. Operations return new lists that share the
untouched tail with the original.
```ts
constructor<T>(value: T, next: LinkedList<T>): LinkedListNode<T>
```
**Properties:**
- `length: number` — The current length of the list, starting from this node.
- `next: LinkedListNode<T> | null` — The rest of the list.
- `value: T` — The value stored at this index.
