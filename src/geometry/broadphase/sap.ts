import {
    BroadphaseAlgorithm,
    BroadphaseDataCallback,
    BroadphaseVersionCallback,
} from ".";
import { Rect } from "../shape";

/** One object in the sweep: its two edges plus bookkeeping. */
class SapEntry<T> {
    /** Left/top edge position. */
    lo = 0;
    /** Right/bottom edge position. */
    hi = 0;
    bbox: Rect | undefined = undefined;
    version = -1;
    /** Stamp for iterPairs/retrieve dedupe without allocating a Set. */
    mark = 0;
    constructor(public obj: T) {}
}

/** An edge references its entry; isLeft distinguishes lo from hi. */
class SapEdge<T> {
    constructor(
        public entry: SapEntry<T>,
        public isLeft: boolean,
    ) {}
    get x() {
        return this.isLeft ? this.entry.lo : this.entry.hi;
    }
}

/**
 * A simple sweep and prune along one axis: objects are candidates when their
 * bounding-box intervals overlap on that axis (the other axis is not checked,
 * so expect more false candidates than a 2D structure, in exchange for a
 * nearly-sorted insertion sort per update).
 *
 * This is an ideal broadphase for games that are very long in one direction
 * such as a running game like Sonic or Super Mario (vertical=false) or like
 * Star Force or Doodle Jump (vertical=true).
 */
export class SweepAndPrune<T> implements BroadphaseAlgorithm<T> {
    #edges: SapEdge<T>[] = [];
    #entries = new Map<T, SapEntry<T>>();
    #touching: SapEntry<T>[] = [];
    #stamp = 0;

    #isVertical: boolean;
    /**
     * @param vertical - Sweep along y (top/bottom edges) instead of the default
     *   x (left/right edges).
     */
    constructor(vertical = false) {
        this.#isVertical = vertical;
    }

    add(obj: T) {
        if (this.#entries.has(obj)) return;
        const entry = new SapEntry(obj);
        this.#entries.set(obj, entry);
        this.#edges.push(new SapEdge(entry, true), new SapEdge(entry, false));
    }

    remove(obj: T) {
        const entry = this.#entries.get(obj);
        if (!entry) return;
        this.#entries.delete(obj);
        // Splice to keep sorted order (less work to do on next update).
        for (let i = this.#edges.length - 1; i >= 0; i--) {
            if (this.#edges[i]!.entry === entry) {
                this.#edges.splice(i, 1);
            }
        }
    }

    clear() {
        this.#edges.length = 0;
        this.#entries.clear();
    }

    update(
        dataCB: BroadphaseDataCallback<T>,
        versionCB?: BroadphaseVersionCallback<T>,
    ) {
        for (const entry of this.#entries.values()) {
            if (versionCB) {
                const version = versionCB(entry.obj);
                if (entry.bbox && version === entry.version) continue;
                entry.version = version;
            }
            const newBbox = dataCB(entry.obj, entry.bbox);
            if (!newBbox) continue;
            entry.bbox = newBbox;
            entry.lo = this.#isVertical ? newBbox.pos.y : newBbox.pos.x;
            entry.hi =
                entry.lo + (this.#isVertical ? newBbox.height : newBbox.width);
        }
        // Insertion sort is ~O(n) for nearly-sorted lists, which this will be
        // on all but the first iteration. Inlined for extra speed.
        const edges = this.#edges;
        for (let i = 1; i < edges.length; i++) {
            const edge = edges[i]!;
            const x = edge.x;
            let j = i - 1;
            while (j >= 0 && edges[j]!.x > x) {
                edges[j + 1] = edges[j]!;
                j--;
            }
            edges[j + 1] = edge;
        }
    }

    iterPairs(
        checkCB: (obj: T) => boolean,
        pairCb: (obj1: T, obj2: T) => void,
    ) {
        const touching = this.#touching;
        touching.length = 0;
        const edges = this.#edges;
        for (let i = 0; i < edges.length; i++) {
            const edge = edges[i]!;
            const entry = edge.entry;
            if (edge.isLeft) {
                if (checkCB(entry.obj)) {
                    for (let j = 0; j < touching.length; j++) {
                        const other = touching[j]!;
                        if (checkCB(other.obj)) pairCb(other.obj, entry.obj);
                    }
                }
                touching.push(entry);
            } else {
                const index = touching.indexOf(entry);
                if (index >= 0) {
                    touching[index] = touching[touching.length - 1]!;
                    touching.length--;
                }
            }
        }
    }

    /** Next dedupe stamp; resets all marks before the counter can overflow. */
    #nextStamp(): number {
        if (this.#stamp >= 0x40000000) {
            this.#stamp = 0;
            for (const entry of this.#entries.values()) entry.mark = 0;
        }
        return ++this.#stamp;
    }

    retrieve(rect: Rect, retrieveCb: (obj: T) => boolean) {
        const lo = this.#isVertical ? rect.pos.y : rect.pos.x;
        const hi = lo + (this.#isVertical ? rect.height : rect.width);
        const stamp = this.#nextStamp();
        const edges = this.#edges;
        // Candidate = lo edge before hi, and hi edge after lo.
        for (let i = 0; i < edges.length; i++) {
            const edge = edges[i]!;
            if (edge.x >= hi) break;
            if (edge.isLeft && edge.entry.hi > lo) {
                edge.entry.mark = stamp;
            }
        }
        for (const entry of this.#entries.values()) {
            if (entry.mark === stamp && retrieveCb(entry.obj)) return;
        }
    }
}
