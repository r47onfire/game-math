import type {
    BroadphaseAlgorithm,
    BroadphaseDataCallback,
    BroadphaseVersionCallback,
} from ".";
import { Vec2_addC, Vec2_scale_sv, Vec2_subC } from "../../linearAlgebra";
import { Rect } from "../shape";

const enum Quadrant {
    NW = 0,
    NE = 1,
    SE = 2,
    SW = 3,
    NONE = -1,
}

class QuadEntry<T> {
    bbox: Rect | undefined = undefined;
    version = -1;
    constructor(public obj: T) {}
}

/**
 * A quadtree node. Only the root is a BroadphaseAlgorithm; child nodes share
 * the root's entry map, so each object has exactly one entry record no matter
 * how deep it sits.
 */
export class Quadtree<T> implements BroadphaseAlgorithm<T> {
    readonly bounds: Readonly<Rect>;
    readonly maxObjects: number;
    readonly maxLevels: number;
    level: number;
    nodes: Quadtree<T>[] = [];
    #objects: QuadEntry<T>[] = [];
    #entries: Map<T, QuadEntry<T>>;
    #pending: QuadEntry<T>[] = [];
    #orphans: QuadEntry<T>[] = [];
    #ancestors: QuadEntry<T>[] = [];

    constructor(
        bounds: Rect,
        maxObjects: number = 8,
        maxLevels: number = 4,
        level: number = 0,
        entries?: Map<T, QuadEntry<T>>,
    ) {
        this.bounds = bounds;
        this.maxObjects = maxObjects;
        this.maxLevels = maxLevels;
        this.level = level;
        this.#entries = entries ?? new Map();
    }

    /** Shared entry map, for {@link ResizingQuadtree} root replacement. @private */
    get entriesMap() {
        return this.#entries;
    }

    get #isLeaf() {
        return this.nodes.length === 0;
    }

    /** Splits the node, but doesn't redistribute objects */
    subdivide() {
        const level = this.level + 1;
        const sz = Vec2_scale_sv(this.bounds.size, 1 / 2);
        for (let i = 0; i < 4; i++) {
            this.nodes[i] = new Quadtree(
                new Rect(
                    Vec2_addC(
                        this.bounds.pos,
                        i === Quadrant.NE || i === Quadrant.SE ? sz.x : 0,
                        i === Quadrant.SE || i === Quadrant.SW ? sz.y : 0,
                    ),
                    sz,
                ),
                this.maxObjects,
                this.maxLevels,
                level,
                this.#entries,
            );
        }
    }

    /** Collapse child nodes which are no longer overpopulated. */
    #merge() {
        if (this.nodes.length === 0) return;
        let count = this.#objects.length;
        let allLeaves = true;
        for (let i = 0; i < 4; i++) {
            this.nodes[i]!.#merge();
            allLeaves &&= this.nodes[i]!.#isLeaf;
            count += this.nodes[i]!.#objects.length;
        }
        if (allLeaves && count <= this.maxObjects) {
            for (let i = 0; i < 4; i++) {
                const childObjects = this.nodes[i]!.#objects;
                for (let j = 0; j < childObjects.length; j++) {
                    this.#objects.push(childObjects[j]!);
                }
            }
            this.nodes.length = 0;
        }
    }

    /** Quadrant the rect fits completely in, or NONE. */
    #getQuadrant(rect: Rect): Quadrant {
        const centerX = this.bounds.pos.x + this.bounds.width / 2;
        const centerY = this.bounds.pos.y + this.bounds.height / 2;
        const west = rect.pos.x + rect.width < centerX;
        const east = rect.pos.x >= centerX;
        if (!west && !east) return Quadrant.NONE;
        if (rect.pos.y + rect.height < centerY) {
            return west ? Quadrant.NW : Quadrant.NE;
        }
        if (rect.pos.y >= centerY) {
            return west ? Quadrant.SW : Quadrant.SE;
        }
        return Quadrant.NONE;
    }

    /** Bitmask of quadrants the rect intersects. */
    #getQuadrantMask(rect: Rect): number {
        const centerX = this.bounds.pos.x + this.bounds.width / 2;
        const centerY = this.bounds.pos.y + this.bounds.height / 2;
        let mask = 0;
        if (rect.pos.x < centerX) {
            if (rect.pos.y < centerY) mask |= 1 << Quadrant.NW;
            if (rect.pos.y + rect.height > centerY) mask |= 1 << Quadrant.SW;
        }
        if (rect.pos.x + rect.width > centerX) {
            if (rect.pos.y < centerY) mask |= 1 << Quadrant.NE;
            if (rect.pos.y + rect.height > centerY) mask |= 1 << Quadrant.SE;
        }
        return mask;
    }

    #insertEntry(entry: QuadEntry<T>) {
        const bbox = entry.bbox!;
        if (
            this.#objects.length >= this.maxObjects &&
            this.#isLeaf &&
            this.level < this.maxLevels
        ) {
            this.subdivide();
            let j = 0;
            for (let i = 0; i < this.#objects.length; i++) {
                const existing = this.#objects[i]!;
                const index = this.#getQuadrant(existing.bbox!);
                if (index !== Quadrant.NONE) {
                    this.nodes[index]!.#insertEntry(existing);
                } else {
                    this.#objects[j++] = existing;
                }
            }
            this.#objects.length = j;
        }
        if (!this.#isLeaf) {
            const index = this.#getQuadrant(bbox);
            if (index !== Quadrant.NONE) {
                this.nodes[index]!.#insertEntry(entry);
                return;
            }
        }
        this.#objects.push(entry);
    }

    /** Insert an object with a known bbox immediately. */
    insert(obj: T, bbox: Rect, version = -1): void {
        let entry = this.#entries.get(obj);
        if (!entry) {
            entry = new QuadEntry(obj);
            this.#entries.set(obj, entry);
        }
        entry.bbox = bbox;
        entry.version = version;
        this.#insertEntry(entry);
    }

    add(obj: T) {
        if (this.#entries.has(obj)) return;
        const entry = new QuadEntry(obj);
        this.#entries.set(obj, entry);
        this.#pending.push(entry);
    }

    retrieve(rect: Rect, retrieveCb: (obj: T) => boolean): void {
        for (let i = 0; i < this.#objects.length; i++) {
            if (retrieveCb(this.#objects[i]!.obj)) return;
        }
        if (!this.#isLeaf) {
            const mask = this.#getQuadrantMask(rect);
            for (let i = 0; i < 4; i++) {
                if (mask & (1 << i)) {
                    let stopped = false;
                    this.nodes[i]!.retrieve(
                        rect,
                        (obj) => (stopped = retrieveCb(obj)),
                    );
                    if (stopped) return;
                }
            }
        }
    }

    remove(obj: T, fast = false): boolean {
        const entry = this.#entries.get(obj);
        if (!entry) return false;
        if (this.level === 0) {
            this.#entries.delete(obj);
            const pendingIndex = this.#pending.indexOf(entry);
            if (pendingIndex >= 0) {
                this.#pending[pendingIndex] =
                    this.#pending[this.#pending.length - 1]!;
                this.#pending.length--;
                return true;
            }
        }
        const removed = this.#removeEntry(entry);
        if (removed && !fast) this.#merge();
        return removed;
    }

    #removeEntry(entry: QuadEntry<T>): boolean {
        const index = this.#objects.indexOf(entry);
        if (index > -1) {
            this.#objects[index] = this.#objects[this.#objects.length - 1]!;
            this.#objects.length--;
            return true;
        }
        for (let i = 0; i < this.nodes.length; i++) {
            if (this.nodes[i]!.#removeEntry(entry)) return true;
        }
        return false;
    }

    #isInside(bbox: Rect) {
        return (
            bbox.pos.x >= this.bounds.pos.x &&
            bbox.pos.y >= this.bounds.pos.y &&
            bbox.pos.x + bbox.width <= this.bounds.pos.x + this.bounds.width &&
            bbox.pos.y + bbox.height <= this.bounds.pos.y + this.bounds.height
        );
    }

    /**
     * Refresh entries in this subtree. Entries that no longer fit their node
     * are collected into orphans for reinsertion from the root.
     */
    #updateNode(
        orphans: QuadEntry<T>[],
        dataCB: BroadphaseDataCallback<T>,
        versionCB?: BroadphaseVersionCallback<T>,
    ) {
        let i = 0;
        while (i < this.#objects.length) {
            const entry = this.#objects[i]!;
            if (versionCB && entry.bbox) {
                const version = versionCB(entry.obj);
                if (version === entry.version) {
                    i++;
                    continue;
                }
                entry.version = version;
            }
            const newBbox = dataCB(entry.obj, entry.bbox);
            if (!newBbox) {
                i++;
                continue;
            }
            entry.bbox = newBbox;
            if (!this.#isInside(newBbox)) {
                orphans.push(entry);
                this.#objects[i] = this.#objects[this.#objects.length - 1]!;
                this.#objects.length--;
                continue;
            }
            if (!this.#isLeaf) {
                const index = this.#getQuadrant(newBbox);
                if (index !== Quadrant.NONE) {
                    this.nodes[index]!.#insertEntry(entry);
                    this.#objects[i] = this.#objects[this.#objects.length - 1]!;
                    this.#objects.length--;
                    continue;
                }
            }
            i++;
        }
        for (let j = 0; j < this.nodes.length; j++) {
            this.nodes[j]!.#updateNode(orphans, dataCB, versionCB);
        }
    }

    update(
        dataCB: BroadphaseDataCallback<T>,
        versionCB?: BroadphaseVersionCallback<T>,
    ) {
        const orphans = this.#orphans;
        orphans.length = 0;
        this.#updateNode(orphans, dataCB, versionCB);
        for (let i = 0; i < orphans.length; i++) {
            this.#insertEntry(orphans[i]!);
        }
        orphans.length = 0;
        for (let i = 0; i < this.#pending.length; i++) {
            const entry = this.#pending[i]!;
            const bbox = dataCB(entry.obj, undefined);
            if (!bbox) continue;
            entry.bbox = bbox;
            if (versionCB) entry.version = versionCB(entry.obj);
            this.#insertEntry(entry);
            this.#pending[i] = this.#pending[this.#pending.length - 1]!;
            this.#pending.length--;
            i--;
        }
    }

    clear() {
        this.#objects.length = 0;
        this.nodes.length = 0;
        if (this.level === 0) {
            this.#entries.clear();
            this.#pending.length = 0;
        }
    }

    #gatherPairs(
        checkCB: (obj: T) => boolean,
        pairCb: (obj1: T, obj2: T) => void,
        ancestors: QuadEntry<T>[],
    ) {
        const objects = this.#objects;
        for (let i = 0; i < objects.length; i++) {
            const a = objects[i]!;
            if (!checkCB(a.obj)) continue;
            for (let j = i + 1; j < objects.length; j++) {
                const b = objects[j]!;
                if (checkCB(b.obj)) pairCb(a.obj, b.obj);
            }
            for (let j = 0; j < ancestors.length; j++) {
                const b = ancestors[j]!;
                if (checkCB(b.obj)) pairCb(a.obj, b.obj);
            }
        }
        if (!this.#isLeaf) {
            const base = ancestors.length;
            for (let i = 0; i < objects.length; i++) {
                ancestors.push(objects[i]!);
            }
            for (let i = 0; i < 4; i++) {
                this.nodes[i]!.#gatherPairs(checkCB, pairCb, ancestors);
            }
            ancestors.length = base;
        }
    }

    iterPairs(
        checkCB: (obj: T) => boolean,
        pairCb: (obj1: T, obj2: T) => void,
    ) {
        this.#ancestors.length = 0;
        this.#gatherPairs(checkCB, pairCb, this.#ancestors);
    }
}

/**
 * A wrapper for {@link Quadtree} that grows it to fit: when an object's bbox
 * escapes the root bounds, the root doubles toward that side (the old root
 * becomes the opposite quadrant) until the object fits, so bounds are a
 * starting size, not a limit. `bounds` and `nodes` expose the current root's,
 * for inspection.
 *
 * @param bounds - Initial root bounds; stored as given, not cloned.
 * @param maxObjects - Objects per node before it subdivides. Default 8.
 * @param maxLevels - Deepest subdivision level. Default 4.
 */
export class ResizingQuadtree<T> implements BroadphaseAlgorithm<T> {
    #root: Quadtree<T>;
    #pending: T[] = [];
    constructor(bounds: Rect, maxObjects: number = 8, maxLevels: number = 4) {
        this.#root = new Quadtree(bounds, maxObjects, maxLevels, 0);
    }

    add(obj: T) {
        this.#pending.push(obj);
    }

    #addAndMaybeResize(obj: T, bbox: Rect, version = -1): void {
        const rootbounds = this.#root.bounds;
        const isLeft = bbox.pos.x < rootbounds.pos.x;
        const isRight =
            !isLeft &&
            bbox.pos.x + bbox.width > rootbounds.pos.x + rootbounds.width;
        const isTop = bbox.pos.y < rootbounds.pos.y;
        const isBottom =
            !isTop &&
            bbox.pos.y + bbox.height > rootbounds.pos.y + rootbounds.height;
        if (!isLeft && !isRight && !isTop && !isBottom) {
            this.#root.insert(obj, bbox, version);
            return;
        }
        // Grow by doubling toward the side the bbox escapes on; the old root
        // becomes the opposite quadrant of the new root.
        const newBounds = Vec2_scale_sv(rootbounds.size, 2);
        const newPos = Vec2_subC(
            rootbounds.pos,
            isLeft ? newBounds.x : 0,
            isTop ? newBounds.y : 0,
        );
        const node = new Quadtree<T>(
            new Rect(newPos, newBounds),
            this.#root.maxObjects,
            this.#root.maxLevels,
            0,
            this.#root.entriesMap,
        );
        node.subdivide();
        // Old root occupies the quadrant opposite the growth direction.
        const oldQuadrant = isLeft
            ? isTop
                ? Quadrant.SE
                : Quadrant.NE
            : isTop
              ? Quadrant.SW
              : Quadrant.NW;
        const increaseLevel = (n: Quadtree<T>) => {
            n.level++;
            for (let i = 0; i < n.nodes.length; i++) {
                increaseLevel(n.nodes[i]!);
            }
        };
        increaseLevel(this.#root);
        node.nodes[oldQuadrant] = this.#root;
        this.#root = node;
        this.#addAndMaybeResize(obj, bbox, version);
    }

    remove(obj: T): void {
        this.#root.remove(obj);
        const index = this.#pending.indexOf(obj);
        if (index >= 0) {
            this.#pending[index] = this.#pending[this.#pending.length - 1]!;
            this.#pending.length--;
        }
    }

    clear(): void {
        this.#root.clear();
        this.#pending.length = 0;
    }

    update(
        dataCB: BroadphaseDataCallback<T>,
        versionCB?: BroadphaseVersionCallback<T>,
    ): void {
        // Root update handles existing entries; orphans that escape the root
        // bounds get reinserted by the root (they sit in the root node).
        this.#root.update(dataCB, versionCB);
        for (let i = 0; i < this.#pending.length; i++) {
            const obj = this.#pending[i]!;
            const bbox = dataCB(obj, undefined);
            if (!bbox) continue;
            this.#addAndMaybeResize(obj, bbox, versionCB ? versionCB(obj) : -1);
            this.#pending[i] = this.#pending[this.#pending.length - 1]!;
            this.#pending.length--;
            i--;
        }
    }

    iterPairs(
        checkCB: (obj: T) => boolean,
        pairCb: (obj1: T, obj2: T) => void,
    ): void {
        this.#root.iterPairs(checkCB, pairCb);
    }

    get bounds() {
        return this.#root.bounds;
    }

    get nodes() {
        return this.#root.nodes;
    }

    retrieve(rect: Rect, retrieveCb: (obj: T) => boolean) {
        this.#root.retrieve(rect, retrieveCb);
    }
}
