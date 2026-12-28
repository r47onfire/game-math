# Functions

## graph/navigation

### `breadthFirstSearch`
Find a path from start to goal by exploring neighbors through a queue
frontier.
```ts
breadthFirstSearch(graph: Graph, start: number, goal: number): number[] | null
```
**Parameters:**
- `graph: Graph` — The graph to search.
- `start: number` — The start node.
- `goal: number` — The goal node.
**Returns:** `number[] | null` — The node ids from start to goal inclusive, or null if the goal was
  not reached.

### `dijkstraSearch`
Find the lowest-cost path from start to goal with Dijkstra's algorithm, using
the graph's travelCost for each edge.
```ts
dijkstraSearch(graph: Graph, start: number, goal: number): number[] | null
```
**Parameters:**
- `graph: Graph` — The graph to search.
- `start: number` — The start node.
- `goal: number` — The goal node.
**Returns:** `number[] | null` — The node ids from start to goal inclusive, or null if the goal is
  unreachable.

### `aStarSearch`
Find a path from start to goal with A* search, ordering the frontier by the
accumulated travelCost plus the graph's goalHeuristic estimate.
```ts
aStarSearch(graph: Graph, start: number, goal: number): number[] | null
```
**Parameters:**
- `graph: Graph` — The graph to search.
- `start: number` — The start node.
- `goal: number` — The goal node.
**Returns:** `number[] | null` — The node ids from start to goal inclusive, or null if the goal is
  unreachable.

### `floodFill`
Collect every node reachable from the start node(s) through nodes the
predicate accepts; rejected nodes are neither collected nor traversed
through.
```ts
floodFill(graph: Graph, start: number | number[], predicate: (node: number) => boolean): number[]
```
**Parameters:**
- `graph: Graph` — The graph to fill.
- `start: number | number[]` — The start node, or several start nodes. An array passed here
  is consumed (popped empty) by the fill.
- `predicate: (node: number) => boolean` — default: `...` — Which nodes may be filled; defaults to everything.
**Returns:** `number[]` — The filled node ids, in the order they were first reached.

### `buildConnectivityMap`
Label each node of a graph with the index of its connected component,
numbering components in the order their first node appears in graph.nodes.
```ts
buildConnectivityMap(graph: Graph): Map<number, number>
```
**Parameters:**
- `graph: Graph` — The graph to analyze.
**Returns:** `Map<number, number>` — A map from node id to component index.
