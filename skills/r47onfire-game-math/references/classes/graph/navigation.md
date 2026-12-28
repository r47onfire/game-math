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

### `NavEdge`
```ts
constructor(a: Vec2, b: Vec2, polygon: NavPolygon): NavEdge
```
**Properties:**
- `polygon: WeakRef<NavPolygon>`
- `a: Vec2`
- `b: Vec2`

### `NavPolygon`
```ts
constructor(id: number): NavPolygon
```
**Methods:**
- `contains(p: Vec2): boolean`

### `NavMesh`
A navigation mesh: a graph whose nodes are polygons, numbered in the order
they were added. Two polygons are neighbors when one has an edge that is the
exact reverse of an edge of the other, so shared borders must use identical
endpoint coordinates. Edge travel cost is a flat 1; the goal heuristic is the
distance between polygon centroids.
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
