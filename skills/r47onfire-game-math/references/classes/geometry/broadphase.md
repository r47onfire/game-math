# Classes

## geometry/broadphase

### `BVHTree`
Box2D-style dynamic AABB tree (BVH broadphase).

Leaves hold fattened bounding boxes: an object only needs reinsertion when
its tight bbox escapes the fattened one, so small movements do not cause
unpredictable rebalancing.

Nodes live in a pool of parallel arrays (struct-of-arrays); freed nodes go on
a free list. No allocation in update/iterPairs/retrieve after warmup.
*implements `BroadphaseAlgorithm<T>`*
```ts
constructor<T>(margin: number): BVHTree<T>
```
**Methods:**
- `add(obj: T): void`
- `remove(obj: T): void`
- `clear(): void`
- `update(dataCB: BroadphaseDataCallback<T>, versionCB?: BroadphaseVersionCallback<T>): void` — Refresh bounding boxes. With a version callback, unchanged objects are
skipped without calling the data callback.
- `retrieve(rect: Rect, retrieveCb: (obj: T) => boolean): void` — Retrieves all objects which potentially collide with the rectangle.
- `iterPairs(checkCB: (obj: T) => boolean, pairCb: (obj1: T, obj2: T) => void): void` — Iterates all object pairs which potentially collide. Pairs are candidates
only; their bounding boxes may not actually overlap.

### `HashGrid`
*implements `BroadphaseAlgorithm<T>`*
```ts
constructor<T>(bounds: Rect, gridSize: number): HashGrid<T>
```
**Methods:**
- `add(obj: T): void`
- `remove(obj: T): void`
- `clear(): void`
- `update(dataCB: BroadphaseDataCallback<T>, versionCB?: BroadphaseVersionCallback<T>): void` — Refresh bounding boxes. With a version callback, unchanged objects are
skipped without calling the data callback.
- `iterPairs(checkCB: (obj: T) => boolean, pairCb: (obj1: T, obj2: T) => void): void` — Iterates all object pairs which potentially collide. Pairs are candidates
only; their bounding boxes may not actually overlap.
- `retrieve(rect: Rect, retrieveCb: (obj: T) => boolean): void` — Retrieves all objects which potentially collide with the rectangle.

### `Quadtree`
A quadtree node. Only the root is a BroadphaseAlgorithm; child nodes share
the root's entry map, so each object has exactly one entry record no matter
how deep it sits.
*implements `BroadphaseAlgorithm<T>`*
```ts
constructor<T>(bounds: Rect, maxObjects: number, maxLevels: number, level: number, entries?: Map<T, QuadEntry<T>>): Quadtree<T>
```
**Properties:**
- `bounds: Readonly<Rect>`
- `maxObjects: number`
- `maxLevels: number`
- `level: number`
- `nodes: Quadtree<T>[]`
**Methods:**
- `subdivide(): void` — Splits the node, but doesn't redistribute objects
- `insert(obj: T, bbox: Rect, version: number): void` — Insert an object with a known bbox immediately.
- `add(obj: T): void`
- `retrieve(rect: Rect, retrieveCb: (obj: T) => boolean): void` — Retrieves all objects which potentially collide with the rectangle.
- `remove(obj: T, fast: boolean): boolean`
- `update(dataCB: BroadphaseDataCallback<T>, versionCB?: BroadphaseVersionCallback<T>): void` — Refresh bounding boxes. With a version callback, unchanged objects are
skipped without calling the data callback.
- `clear(): void`
- `iterPairs(checkCB: (obj: T) => boolean, pairCb: (obj1: T, obj2: T) => void): void` — Iterates all object pairs which potentially collide. Pairs are candidates
only; their bounding boxes may not actually overlap.

### `ResizingQuadtree`
*implements `BroadphaseAlgorithm<T>`*
```ts
constructor<T>(bounds: Rect, maxObjects: number, maxLevels: number): ResizingQuadtree<T>
```
**Methods:**
- `add(obj: T): void`
- `remove(obj: T): void`
- `clear(): void`
- `update(dataCB: BroadphaseDataCallback<T>, versionCB?: BroadphaseVersionCallback<T>): void` — Refresh bounding boxes. With a version callback, unchanged objects are
skipped without calling the data callback.
- `iterPairs(checkCB: (obj: T) => boolean, pairCb: (obj1: T, obj2: T) => void): void` — Iterates all object pairs which potentially collide. Pairs are candidates
only; their bounding boxes may not actually overlap.
- `retrieve(rect: Rect, retrieveCb: (obj: T) => boolean): void` — Retrieves all objects which potentially collide with the rectangle.

### `SweepAndPrune`
*implements `BroadphaseAlgorithm<T>`*
```ts
constructor<T>(vertical: boolean): SweepAndPrune<T>
```
**Methods:**
- `add(obj: T): void`
- `remove(obj: T): void`
- `clear(): void`
- `update(dataCB: BroadphaseDataCallback<T>, versionCB?: BroadphaseVersionCallback<T>): void` — Refresh bounding boxes. With a version callback, unchanged objects are
skipped without calling the data callback.
- `iterPairs(checkCB: (obj: T) => boolean, pairCb: (obj1: T, obj2: T) => void): void` — Iterates all object pairs which potentially collide. Pairs are candidates
only; their bounding boxes may not actually overlap.
- `retrieve(rect: Rect, retrieveCb: (obj: T) => boolean): void` — Retrieves all objects which potentially collide with the rectangle.
