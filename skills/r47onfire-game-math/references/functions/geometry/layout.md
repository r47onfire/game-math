# Functions

## geometry/layout

### `measureLayout`
Intrinsic size of a subtree, from children + style.
```ts
measureLayout<T>(adapter: LayoutAdapter<T>, node: T, availableWidth: number, availableHeight: number): { width: number; height: number }
```
**Parameters:**
- `adapter: LayoutAdapter<T>`
- `node: T`
- `availableWidth: number` — default: `Infinity`
- `availableHeight: number` — default: `Infinity`
**Returns:** `{ width: number; height: number }`

### `layoutTree`
Lay out the tree rooted at node inside the given rect.
```ts
layoutTree<T>(adapter: LayoutAdapter<T>, node: T, x: number, y: number, width: number, height: number): void
```
**Parameters:**
- `adapter: LayoutAdapter<T>`
- `node: T`
- `x: number`
- `y: number`
- `width: number`
- `height: number`
