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
- `add(obj: T): void` — Register `obj`. It takes part in queries only after the next update()
supplies its bounding box. Adding the same object twice is a no-op in
most implementations.
- `remove(obj: T): void` — Unregister `obj`; unknown objects are ignored.
- `clear(): void` — Unregister every object. (Usually implemented in a way that is much
faster than removing every object individually.)
- `update(dataCB: BroadphaseDataCallback<T>, versionCB?: BroadphaseVersionCallback<T>): void` — Refresh bounding boxes. With a version callback, unchanged objects are
skipped without calling the data callback.
- `retrieve(rect: Rect, retrieveCb: (obj: T) => boolean): void` — Retrieves all objects which potentially collide with the rectangle.
- `iterPairs(checkCB: (obj: T) => boolean, pairCb: (obj1: T, obj2: T) => void): void` — Iterates all object pairs which potentially collide. Pairs are candidates
only; their bounding boxes may not even overlap.

### `HashGrid`
Spatial hash grid: each object is registered in every grid cell its bounding
box covers, and candidates are objects sharing a cell. The grid auto-expands
(rehashing everything) when an object's bbox escapes the current bounds, so
bounds are a starting size, not a limit.
*implements `BroadphaseAlgorithm<T>`*
```ts
constructor<T>(bounds: Rect, gridSize: number): HashGrid<T>
```
**Methods:**
- `add(obj: T): void` — Register `obj`. It takes part in queries only after the next update()
supplies its bounding box. Adding the same object twice is a no-op in
most implementations.
- `remove(obj: T): void` — Unregister `obj`; unknown objects are ignored.
- `clear(): void` — Unregister every object. (Usually implemented in a way that is much
faster than removing every object individually.)
- `update(dataCB: BroadphaseDataCallback<T>, versionCB?: BroadphaseVersionCallback<T>): void` — Refresh bounding boxes. With a version callback, unchanged objects are
skipped without calling the data callback.
- `iterPairs(checkCB: (obj: T) => boolean, pairCb: (obj1: T, obj2: T) => void): void` — Iterates all object pairs which potentially collide. Pairs are candidates
only; their bounding boxes may not even overlap.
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
- `add(obj: T): void` — Register `obj`. It takes part in queries only after the next update()
supplies its bounding box. Adding the same object twice is a no-op in
most implementations.
- `retrieve(rect: Rect, retrieveCb: (obj: T) => boolean): void` — Retrieves all objects which potentially collide with the rectangle.
- `remove(obj: T, fast: boolean): boolean` — Unregister `obj`; unknown objects are ignored.
- `update(dataCB: BroadphaseDataCallback<T>, versionCB?: BroadphaseVersionCallback<T>): void` — Refresh bounding boxes. With a version callback, unchanged objects are
skipped without calling the data callback.
- `clear(): void` — Unregister every object. (Usually implemented in a way that is much
faster than removing every object individually.)
- `iterPairs(checkCB: (obj: T) => boolean, pairCb: (obj1: T, obj2: T) => void): void` — Iterates all object pairs which potentially collide. Pairs are candidates
only; their bounding boxes may not even overlap.

### `ResizingQuadtree`
A wrapper for Quadtree that grows it to fit: when an object's bbox
escapes the root bounds, the root doubles toward that side (the old root
becomes the opposite quadrant) until the object fits, so bounds are a
starting size, not a limit. `bounds` and `nodes` expose the current root's,
for inspection.
*implements `BroadphaseAlgorithm<T>`*
```ts
constructor<T>(bounds: Rect, maxObjects: number, maxLevels: number): ResizingQuadtree<T>
```
**Methods:**
- `add(obj: T): void` — Register `obj`. It takes part in queries only after the next update()
supplies its bounding box. Adding the same object twice is a no-op in
most implementations.
- `remove(obj: T): void` — Unregister `obj`; unknown objects are ignored.
- `clear(): void` — Unregister every object. (Usually implemented in a way that is much
faster than removing every object individually.)
- `update(dataCB: BroadphaseDataCallback<T>, versionCB?: BroadphaseVersionCallback<T>): void` — Refresh bounding boxes. With a version callback, unchanged objects are
skipped without calling the data callback.
- `iterPairs(checkCB: (obj: T) => boolean, pairCb: (obj1: T, obj2: T) => void): void` — Iterates all object pairs which potentially collide. Pairs are candidates
only; their bounding boxes may not even overlap.
- `retrieve(rect: Rect, retrieveCb: (obj: T) => boolean): void` — Retrieves all objects which potentially collide with the rectangle.

### `SweepAndPrune`
A simple sweep and prune along one axis: objects are candidates when their
bounding-box intervals overlap on that axis (the other axis is not checked,
so expect more false candidates than a 2D structure, in exchange for a
nearly-sorted insertion sort per update).

This is an ideal broadphase for games that are very long in one direction
such as a running game like Sonic or Super Mario (vertical=false) or like
Star Force or Doodle Jump (vertical=true).
*implements `BroadphaseAlgorithm<T>`*
```ts
constructor<T>(vertical: boolean): SweepAndPrune<T>
```
**Methods:**
- `add(obj: T): void` — Register `obj`. It takes part in queries only after the next update()
supplies its bounding box. Adding the same object twice is a no-op in
most implementations.
- `remove(obj: T): void` — Unregister `obj`; unknown objects are ignored.
- `clear(): void` — Unregister every object. (Usually implemented in a way that is much
faster than removing every object individually.)
- `update(dataCB: BroadphaseDataCallback<T>, versionCB?: BroadphaseVersionCallback<T>): void` — Refresh bounding boxes. With a version callback, unchanged objects are
skipped without calling the data callback.
- `iterPairs(checkCB: (obj: T) => boolean, pairCb: (obj1: T, obj2: T) => void): void` — Iterates all object pairs which potentially collide. Pairs are candidates
only; their bounding boxes may not even overlap.
- `retrieve(rect: Rect, retrieveCb: (obj: T) => boolean): void` — Retrieves all objects which potentially collide with the rectangle.
