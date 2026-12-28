/**
 * Broadphase collision candidate generation: BVH, sweep-and-prune, hash grid
 * and quadtrees.
 *
 * @module geometry/broadphase
 */
import { Rect } from "../shape";

/**
 * Passed the object's previous bounding box (undefined if newly added) and
 * should return its current bounding box, or undefined if it hasn't changed.
 * May in-place modify and return the passed rect.
 */
export type BroadphaseDataCallback<T> = (
    obj: T,
    rect: Rect | undefined,
) => Rect | undefined;

/**
 * Returns a version number for the object. If it matches the version seen on
 * the last update, the object's bounding box is assumed unchanged and the data
 * callback is not called at all. Bump the version whenever anything that
 * affects the bounding box changes (transform, area, ...).
 */
export type BroadphaseVersionCallback<T> = (obj: T) => number;

/**
 * Common interface for broadphase candidate generation over objects of type T,
 * keyed by object identity. The cycle is: add() objects, call update() with a
 * callback supplying each object's current bounding box, then query candidate
 * pairs with iterPairs() or candidates near a rect with retrieve(). Candidates
 * are conservative: pairs/objects whose bounding boxes definitely cannot
 * overlap are excluded, but reported ones may not actually overlap, so a
 * narrowphase test is still necessary for exact answers. Bounding boxes are in
 * y-down pixel space (Rect pos is the top-left corner).
 */
export interface BroadphaseAlgorithm<T> {
    /**
     * Register `obj`. It takes part in queries only after the next update()
     * supplies its bounding box. Adding the same object twice is a no-op in
     * most implementations.
     */
    add(obj: T): void;
    /** Unregister `obj`; unknown objects are ignored. */
    remove(obj: T): void;
    /**
     * Unregister every object. (Usually implemented in a way that is much
     * faster than removing every object individually.)
     */
    clear(): void;
    /**
     * Refresh bounding boxes. With a version callback, unchanged objects are
     * skipped without calling the data callback.
     */
    update(
        dataCB: BroadphaseDataCallback<T>,
        versionCB?: BroadphaseVersionCallback<T>,
    ): void;
    /**
     * Iterates all object pairs which potentially collide. Pairs are candidates
     * only; their bounding boxes may not even overlap.
     *
     * @param checkCB Should return true if the object is a valid collision
     *   object, e.g. not paused or something.
     * @param pairCb Called once for each candidate pair, after filtering by
     *   checkCB.
     */
    iterPairs(
        checkCB: (obj: T) => boolean,
        pairCb: (obj1: T, obj2: T) => void,
    ): void;
    /**
     * Retrieves all objects which potentially collide with the rectangle.
     *
     * @param retrieveCb Called for each. Return true to stop iterating.
     */
    retrieve(rect: Rect, retrieveCb: (obj: T) => boolean): void;
}

export * from "./bvh";
export * from "./hashgrid";
export * from "./quadtree";
export * from "./sap";
