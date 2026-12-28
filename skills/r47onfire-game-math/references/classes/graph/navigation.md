# Classes

## graph/navigation

### `NavGrid`
A navigation grid is a graph consisting of connected grid cells.

The cells are numbered in row-major order.
*implements `Graph`*
```ts
constructor(width: number, height: number, isConnected: (a: number, b: number) => boolean, diagonals: boolean, tileWidth: number, tileHeight: number): NavGrid
```
**Methods:**
- `getNeighbors(tile: number): number[]`
- `travelCost(a: number, b: number): number`
- `goalHeuristic(a: number, b: number): number`
- `getPath(start: number, goal: number): number[]`
- `getWaypointPath(start: Vec2, goal: Vec2): Vec2[]`

### `NavMesh`
*implements `Graph`*
```ts
constructor(): NavMesh
```
**Methods:**
- `addPolygon(vertices: Vec2[]): NavPolygon`
- `addRect(topleft: Vec2, size: Vec2): NavPolygon`
- `getNeighbors(index: number): number[]`
- `travelCost(): number`
- `goalHeuristic(indexA: number, indexB: number): number`
- `getPath(start: number, goal: number): number[]`
- `getWaypointPath(start: Vec2, goal: Vec2, edges: boolean): Vec2[]`
