# Functions

## graph/navigation

### `breadthFirstSearch`
```ts
breadthFirstSearch(graph: Graph, start: number, goal: number): number[] | null
```
**Parameters:**
- `graph: Graph`
- `start: number`
- `goal: number`
**Returns:** `number[] | null`

### `dijkstraSearch`
```ts
dijkstraSearch(graph: Graph, start: number, goal: number): number[] | null
```
**Parameters:**
- `graph: Graph`
- `start: number`
- `goal: number`
**Returns:** `number[] | null`

### `aStarSearch`
```ts
aStarSearch(graph: Graph, start: number, goal: number): number[]
```
**Parameters:**
- `graph: Graph`
- `start: number`
- `goal: number`
**Returns:** `number[]`

### `floodFill`
```ts
floodFill(graph: Graph, start: number | number[], predicate: (node: number) => boolean): number[]
```
**Parameters:**
- `graph: Graph`
- `start: number | number[]`
- `predicate: (node: number) => boolean` — default: `...`
**Returns:** `number[]`

### `buildConnectivityMap`
```ts
buildConnectivityMap(graph: Graph): Map<number, number>
```
**Parameters:**
- `graph: Graph`
**Returns:** `Map<number, number>`
