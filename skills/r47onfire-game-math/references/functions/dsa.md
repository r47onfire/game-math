# Functions

## dsa

### `LinkedList_push`
Prepend a value to a list.
```ts
LinkedList_push<T>(top: LinkedList<T>, value: T): LinkedListNode<T>
```
**Parameters:**
- `top: LinkedList<T>` — The existing list.
- `value: T` — The value to put at the head.
**Returns:** `LinkedListNode<T>` — The new list, with top as its tail.

### `LinkedList_length`
Get the number of values in a list, accounting for null (empty list).
```ts
LinkedList_length(ll: LinkedList<any>): number
```
**Parameters:**
- `ll: LinkedList<any>` — The list.
**Returns:** `number` — Its LinkedListNode.length|length; or 0 for the empty list.

### `LinkedList_pop`
Split a non-empty list into its head value and the rest.
```ts
LinkedList_pop<T>(ll: T): [value: T["value"], rest: T | null]
```
**Parameters:**
- `ll: T` — The list; must not be empty.
**Returns:** `[value: T["value"], rest: T | null]` — A [value, rest] pair.

### `LinkedList_popN`
Take up to popAmount values off the head of a list.
```ts
LinkedList_popN<T>(ll: T | null, popAmount: number): [values: T["value"][], rest: T | null]
```
**Parameters:**
- `ll: T | null` — The list.
- `popAmount: number` — How many values to take at most.
**Returns:** `[values: T["value"][], rest: T | null]` — A [values, rest] pair: the taken values in list order, and the
  remaining list (null if everything was taken).

### `LinkedList_pushAll`
Prepend several values to a list, keeping their order: moreValues[0] becomes
the new head, followed by the rest and then ll.
```ts
LinkedList_pushAll<T>(ll: LinkedList<T>, moreValues: T[]): LinkedList<T>
```
**Parameters:**
- `ll: LinkedList<T>` — The existing list.
- `moreValues: T[]` — The values to prepend.
**Returns:** `LinkedList<T>` — The new list.

### `LinkedList_fromArray`
Build a list from an array, keeping the array order.
```ts
LinkedList_fromArray<T>(array: T[]): LinkedList<T>
```
**Parameters:**
- `array: T[]` — The values.
**Returns:** `LinkedList<T>` — The list, or null for an empty array.

### `LinkedList_toArray`
Collect a list's values into an array, in list order.
```ts
LinkedList_toArray<T>(list: LinkedList<T>): T[]
```
**Parameters:**
- `list: LinkedList<T>` — The list.
**Returns:** `T[]` — The values as an array.

### `LinkedList_concat`
Concatenate two lists: the values of first followed by the values of second.
The second list is shared, not copied (this is fine as LinkedListNode
is immutable).
```ts
LinkedList_concat<T>(first: LinkedList<T>, second: LinkedList<T>): LinkedList<T>
```
**Parameters:**
- `first: LinkedList<T>` — The list whose values come first.
- `second: LinkedList<T>` — The list whose values come after.
**Returns:** `LinkedList<T>` — The concatenated list.

### `LinkedList_reverse`
Reverse a list.
```ts
LinkedList_reverse<T>(list: LinkedList<T>): LinkedList<T>
```
**Parameters:**
- `list: LinkedList<T>` — The list to reverse.
**Returns:** `LinkedList<T>` — A new list with the values in reverse order.
