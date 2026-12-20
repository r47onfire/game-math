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

export interface BroadphaseAlgorithm<T> {
    add(obj: T): void;
    remove(obj: T): void;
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
     * only; their bounding boxes may not actually overlap.
     *
     * @param checkCB Should return true if the object is a valid collision
     *   object, e.g. not paused or something.
     * @param pairCb Called once for each candidate pair.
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
