# Functions

## dsa/avlTree

### `AVLTree_updateByMapping`
Update a tree to change the node at the particular time through the function
```ts
AVLTree_updateByMapping<N, K, V>(root: N | null, key: K, mapper: (x: V) => V, make: NodeMaker<K, V, N>, comparator: Comparator<K>): N | null
```
**Parameters:**
- `root: N | null` — The tree to update
- `key: K` — The time stamp to be updated
- `mapper: (x: V) => V` — The function to transform the old value into the new value
- `make: NodeMaker<K, V, N>`
- `comparator: Comparator<K>`
**Returns:** `N | null` — The updated tree

### `AVLTree_height`
Get the height of a tree.
```ts
AVLTree_height(tree: AVLTree<any, any>): number
```
**Parameters:**
- `tree: AVLTree<any, any>` — The tree.
**Returns:** `number` — Its height; 0 for the empty tree, 1 for a single node, etc.

### `AVLTree_newLeaf`
Create a single-node tree.
```ts
AVLTree_newLeaf<N, V, K>(key: K, value: V, make: NodeMaker<K, V, N>): N
```
**Parameters:**
- `key: K` — The node's key.
- `value: V` — The node's value.
- `make: NodeMaker<K, V, N>` — Constructor for the node type.
**Returns:** `N` — The new leaf node.

### `AVLTree_set`
Insert or update data into an existing tree
```ts
AVLTree_set<N, K, V>(root: N | null, key: K, value: V, make: NodeMaker<K, V, N>, comparator: Comparator<K>): N
```
**Parameters:**
- `root: N | null` — The existing tree
- `key: K` — The key to insert at
- `value: V` — The data to insert
- `make: NodeMaker<K, V, N>` — Function to create new nodes
- `comparator: Comparator<K>` — Comparator function
**Returns:** `N` — The updated tree

### `AVLTree_leftmostLeaf`
Find the leftmost node of a subtree, which holds its smallest key.
```ts
AVLTree_leftmostLeaf<N>(n: N): N
```
**Parameters:**
- `n: N` — The subtree root; must not be null.
**Returns:** `N` — The leftmost node.

### `AVLTree_inOrderSuccessor`
Find the in-order successor of a node within its own subtree: the leftmost
node of its right child. Ancestors are not considered, so this is null when
the node has no right child even if a successor exists higher in the tree.
```ts
AVLTree_inOrderSuccessor<N>(n: N): N | null
```
**Parameters:**
- `n: N` — The node.
**Returns:** `N | null` — The successor node, or null if n has no right subtree.

### `AVLTree_rightmostLeaf`
Find the rightmost node of a subtree, which holds its largest key.
```ts
AVLTree_rightmostLeaf<N>(n: N): N
```
**Parameters:**
- `n: N` — The subtree root; must not be null.
**Returns:** `N` — The rightmost node.

### `AVLTree_inOrderPredecessor`
Find the in-order predecessor of a node within its own subtree: the rightmost
node of its left child. Ancestors are not considered, so this is null when
the node has no left child even if a predecessor exists higher in the tree.
```ts
AVLTree_inOrderPredecessor<N>(n: N): N | null
```
**Parameters:**
- `n: N` — The node.
**Returns:** `N | null` — The predecessor node, or null if n has no left subtree.

### `AVLTree_delete`
Remove the data stored at a particular key
```ts
AVLTree_delete<N, K, V>(root: N | null, key: K, make: NodeMaker<K, V, N>, comparator: Comparator<K>): N | null
```
**Parameters:**
- `root: N | null` — The tree to be modified
- `key: K` — The key to remove the data of
- `make: NodeMaker<K, V, N>`
- `comparator: Comparator<K>`
**Returns:** `N | null` — The updated tree

### `AVLTree_get`
Search a tree for a particular key
```ts
AVLTree_get<T, V, K>(root: T | null, key: K, comparator: Comparator<K>): T | null
```
**Parameters:**
- `root: T | null` — The tree to search
- `key: K` — The key to look for
- `comparator: Comparator<K>` — Comparator function
**Returns:** `T | null` — The node or null if the key is not found

### `AVLTree_walk`
Traversal of the tree
```ts
AVLTree_walk<T>(root: T | null, fn: (data: T) => void, order: AVLTreeWalkOrder): void
```
**Parameters:**
- `root: T | null` — The tree to iterate over
- `fn: (data: T) => void` — The callback for each iteration
- `order: AVLTreeWalkOrder` — default: `AVLTreeWalkOrder.IN_ORDER` — The order to walk the tree in - default is in-order (sorted
  order)

### `AVLTree_getAllInRange`
Calls the callback once for all nodes within the range specified
```ts
AVLTree_getAllInRange<T, K>(root: T | null, start: K, end: K, fn: (node: T) => void, comparator: Comparator<K>): void
```
**Parameters:**
- `root: T | null` — The tree to search
- `start: K` — The start of the range (inclusive)
- `end: K` — The end of the range (exclusive)
- `fn: (node: T) => void` — A callback for each value
- `comparator: Comparator<K>`

### `AVLTree_getBookends`
Get the two points immediately to the left and right of the key value
```ts
AVLTree_getBookends<T, K>(tree: T | null, key: K, comparator: Comparator<K>): [before: T | null, after: T | null]
```
**Parameters:**
- `tree: T | null` — The tree to search
- `key: K` — The key at which to look
- `comparator: Comparator<K>` — Comparator function to determine whether to go left or
  right
**Returns:** `[before: T | null, after: T | null]` — [left, right] - the nodes on either side - will be null if off the
  end of the tree

### `AVLTree_fromMap`
Build a tree from a Map's entries, inserted in iteration order.
```ts
AVLTree_fromMap<K, V>(map: Map<K, V>, comparator: Comparator<K>): AVLTree<K, V>
```
**Parameters:**
- `map: Map<K, V>` — The key/value pairs to insert.
- `comparator: Comparator<K>` — The key ordering.
**Returns:** `AVLTree<K, V>` — The tree (null if the map is empty).

### `AVLTree_fromObject`
Build a tree from a record's own enumerable string-keyed entries.
```ts
AVLTree_fromObject<K, V>(map: Record<K, V>, comparator: Comparator<K>): AVLTree<K, V>
```
**Parameters:**
- `map: Record<K, V>` — The key/value pairs to insert.
- `comparator: Comparator<K>` — The key ordering.
**Returns:** `AVLTree<K, V>` — The tree, or null for an empty record.

### `IntervalTree_get`
Find all of the data that intersects with the range
```ts
IntervalTree_get<T>(root: IntervalNode<T> | null, start: number, end: number): T[]
```
**Parameters:**
- `root: IntervalNode<T> | null` — The tree to search
- `start: number` — The start of the interval (inclusive)
- `end: number` — The end of the interval (inclusive)
**Returns:** `T[]` — The list with results
