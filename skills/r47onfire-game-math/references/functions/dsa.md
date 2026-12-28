# Functions

## dsa

### `LinkedList_push`
```ts
LinkedList_push<T>(top: LinkedList<T>, value: T): LinkedListNode<T>
```
**Parameters:**
- `top: LinkedList<T>`
- `value: T`
**Returns:** `LinkedListNode<T>`

### `LinkedList_length`
```ts
LinkedList_length(ll: LinkedList<any>): number
```
**Parameters:**
- `ll: LinkedList<any>`
**Returns:** `number`

### `LinkedList_pop`
```ts
LinkedList_pop<T>(ll: T): [value: T["value"], rest: T | null]
```
**Parameters:**
- `ll: T`
**Returns:** `[value: T["value"], rest: T | null]`

### `LinkedList_popN`
```ts
LinkedList_popN<T>(ll: T | null, popAmount: number): [values: T["value"][], rest: T | null]
```
**Parameters:**
- `ll: T | null`
- `popAmount: number`
**Returns:** `[values: T["value"][], rest: T | null]`

### `LinkedList_pushAll`
```ts
LinkedList_pushAll<T>(ll: LinkedList<T>, moreValues: T[]): LinkedList<T>
```
**Parameters:**
- `ll: LinkedList<T>`
- `moreValues: T[]`
**Returns:** `LinkedList<T>`

### `LinkedList_fromArray`
```ts
LinkedList_fromArray<T>(array: T[]): LinkedList<T>
```
**Parameters:**
- `array: T[]`
**Returns:** `LinkedList<T>`

### `LinkedList_toArray`
```ts
LinkedList_toArray<T>(list: LinkedList<T>): T[]
```
**Parameters:**
- `list: LinkedList<T>`
**Returns:** `T[]`

### `LinkedList_concat`
```ts
LinkedList_concat<T>(first: LinkedList<T>, second: LinkedList<T>): LinkedList<T>
```
**Parameters:**
- `first: LinkedList<T>`
- `second: LinkedList<T>`
**Returns:** `LinkedList<T>`

### `LinkedList_reverse`
```ts
LinkedList_reverse<T>(list: LinkedList<T>): LinkedList<T>
```
**Parameters:**
- `list: LinkedList<T>`
**Returns:** `LinkedList<T>`
