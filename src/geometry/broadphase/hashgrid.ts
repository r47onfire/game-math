import { ceil, floor, max, min } from "lib0/math";
import {
    BroadphaseAlgorithm,
    BroadphaseDataCallback,
    BroadphaseVersionCallback,
} from ".";
import { Rect, Rect_clone } from "../shape";

class HashEntry<T> {
    hashes: number[] = [];
    bbox: Rect | undefined = undefined;
    version = -1;
    mark = 0;
    pairMark = 0;
    constructor(public obj: T) {}
}

/**
 * Spatial hash grid: each object is registered in every grid cell its bounding
 * box covers, and candidates are objects sharing a cell. The grid auto-expands
 * (rehashing everything) when an object's bbox escapes the current bounds, so
 * bounds are a starting size, not a limit.
 */
export class HashGrid<T> implements BroadphaseAlgorithm<T> {
    #bounds: Rect;
    #cellSize: number;
    #columns: number;
    #grid: (HashEntry<T>[] | undefined)[] = [];
    #entries = new Map<T, HashEntry<T>>();
    #pending: HashEntry<T>[] = [];
    #hashScratch: number[] = [];
    #stamp = 0;

    /**
     * @param bounds - Initial world bounds; cloned, and snapped to whole cells.
     *   Later expansion only grows it.
     * @param gridSize - Cell size in world units, square cells. Default 64.
     *   Smaller cells mean fewer false candidates but more cells per object.
     */
    constructor(bounds: Rect, gridSize = 64) {
        this.#bounds = Rect_clone(bounds);
        this.#cellSize = gridSize;
        this.#clampBoundsToCellSize();
        this.#columns = floor(this.#bounds.width / this.#cellSize);
    }

    add(obj: T) {
        if (this.#entries.has(obj)) return;
        const entry = new HashEntry(obj);
        this.#entries.set(obj, entry);
        this.#pending.push(entry);
    }

    remove(obj: T) {
        const entry = this.#entries.get(obj);
        if (!entry) return;
        this.#entries.delete(obj);
        for (let i = 0; i < entry.hashes.length; i++) {
            this.#removeFromCell(entry, entry.hashes[i]!);
        }
        const pendingIndex = this.#pending.indexOf(entry);
        if (pendingIndex >= 0) {
            this.#pending[pendingIndex] =
                this.#pending[this.#pending.length - 1]!;
            this.#pending.length--;
        }
    }

    clear() {
        this.#grid.length = 0;
        this.#pending.length = 0;
        this.#entries.clear();
    }

    update(
        dataCB: BroadphaseDataCallback<T>,
        versionCB?: BroadphaseVersionCallback<T>,
    ) {
        for (const entry of this.#entries.values()) {
            if (!entry.bbox) continue; // still pending, handled below
            if (versionCB) {
                const version = versionCB(entry.obj);
                if (version === entry.version) continue;
                entry.version = version;
            }
            const newBbox = dataCB(entry.obj, entry.bbox);
            if (!newBbox) continue;
            entry.bbox = newBbox;
            if (!this.#isInside(newBbox)) this.#resizeToFit(newBbox);
            // Diff old vs new cell sets via stamps on a scratch hash list.
            const newHashes = this.#hashRect(newBbox, this.#hashScratch);
            const oldHashes = entry.hashes;
            // Remove from cells no longer occupied.
            for (let i = 0; i < oldHashes.length; i++) {
                if (!newHashes.includes(oldHashes[i]!)) {
                    this.#removeFromCell(entry, oldHashes[i]!);
                }
            }
            // Add to newly occupied cells.
            for (let i = 0; i < newHashes.length; i++) {
                if (!oldHashes.includes(newHashes[i]!)) {
                    this.#addToCell(entry, newHashes[i]!);
                }
            }
            oldHashes.length = 0;
            for (let i = 0; i < newHashes.length; i++) {
                oldHashes.push(newHashes[i]!);
            }
        }
        // Insert pending entries.
        for (let i = 0; i < this.#pending.length; i++) {
            const entry = this.#pending[i]!;
            const bbox = dataCB(entry.obj, undefined);
            if (!bbox) continue;
            entry.bbox = bbox;
            if (versionCB) entry.version = versionCB(entry.obj);
            if (!this.#isInside(bbox)) this.#resizeToFit(bbox);
            const hashes = this.#hashRect(bbox, entry.hashes);
            for (let j = 0; j < hashes.length; j++) {
                this.#addToCell(entry, hashes[j]!);
            }
            this.#pending[i] = this.#pending[this.#pending.length - 1]!;
            this.#pending.length--;
            i--;
        }
    }

    /** Next dedupe stamp; resets all marks before the counter can overflow. */
    #nextStamp(): number {
        if (this.#stamp >= 0x40000000) {
            this.#stamp = 0;
            for (const entry of this.#entries.values()) {
                entry.mark = 0;
                entry.pairMark = 0;
            }
        }
        return ++this.#stamp;
    }

    iterPairs(
        checkCB: (obj: T) => boolean,
        pairCb: (obj1: T, obj2: T) => void,
    ) {
        const stamp = this.#nextStamp();
        for (const entry of this.#entries.values()) {
            if (!entry.bbox || !checkCB(entry.obj)) continue;
            entry.mark = stamp;
            const pairStamp = ++this.#stamp;
            for (let i = 0; i < entry.hashes.length; i++) {
                const cell = this.#grid[entry.hashes[i]!];
                if (!cell) continue;
                for (let j = 0; j < cell.length; j++) {
                    const other = cell[j]!;
                    if (
                        other.mark !== stamp &&
                        other.pairMark !== pairStamp &&
                        checkCB(other.obj)
                    ) {
                        other.pairMark = pairStamp;
                        pairCb(entry.obj, other.obj);
                    }
                }
            }
        }
    }

    retrieve(rect: Rect, retrieveCb: (obj: T) => boolean) {
        const hashes = this.#hashRect(rect, this.#hashScratch);
        const stamp = this.#nextStamp();
        for (let i = 0; i < hashes.length; i++) {
            const cell = this.#grid[hashes[i]!];
            if (!cell) continue;
            for (let j = 0; j < cell.length; j++) {
                const entry = cell[j]!;
                if (entry.mark !== stamp) {
                    entry.mark = stamp;
                    if (retrieveCb(entry.obj)) return;
                }
            }
        }
    }

    /** Cell hashes covered by rect, clamped to bounds, written into out. */
    #hashRect(rect: Rect, out: number[]): number[] {
        out.length = 0;
        const bounds = this.#bounds;
        const x0 = max(rect.pos.x, bounds.pos.x);
        const y0 = max(rect.pos.y, bounds.pos.y);
        const x1 = min(rect.pos.x + rect.width, bounds.pos.x + bounds.width);
        const y1 = min(rect.pos.y + rect.height, bounds.pos.y + bounds.height);
        if (x1 < x0 || y1 < y0) return out;
        const cx0 = floor((x0 - bounds.pos.x) / this.#cellSize);
        const cy0 = floor((y0 - bounds.pos.y) / this.#cellSize);
        const cx1 = floor((x1 - bounds.pos.x) / this.#cellSize);
        const cy1 = floor((y1 - bounds.pos.y) / this.#cellSize);
        for (let cy = cy0; cy <= cy1; cy++) {
            const row = cy * this.#columns;
            for (let cx = cx0; cx <= cx1; cx++) {
                out.push(row + cx);
            }
        }
        return out;
    }

    #addToCell(entry: HashEntry<T>, hash: number) {
        const cell = (this.#grid[hash] ??= []);
        cell.push(entry);
    }

    #removeFromCell(entry: HashEntry<T>, hash: number) {
        const cell = this.#grid[hash];
        if (!cell) return;
        const index = cell.indexOf(entry);
        if (index >= 0) {
            cell[index] = cell[cell.length - 1]!;
            cell.length--;
        }
    }

    #isInside(bbox: Rect) {
        const bounds = this.#bounds;
        return (
            bbox.pos.x >= bounds.pos.x &&
            bbox.pos.y >= bounds.pos.y &&
            bbox.pos.x + bbox.width <= bounds.pos.x + bounds.width &&
            bbox.pos.y + bbox.height <= bounds.pos.y + bounds.height
        );
    }

    #resizeToFit(bbox: Rect) {
        const bounds = this.#bounds;
        bounds.width =
            max(bounds.pos.x + bounds.width, bbox.pos.x + bbox.width) -
            (bounds.pos.x = min(bounds.pos.x, bbox.pos.x));
        bounds.height =
            max(bounds.pos.y + bounds.height, bbox.pos.y + bbox.height) -
            (bounds.pos.y = min(bounds.pos.y, bbox.pos.y));
        this.#clampBoundsToCellSize();
        this.#columns = floor(bounds.width / this.#cellSize);
        // Hashes are invalid under the new bounds: rehash everything.
        this.#grid.length = 0;
        for (const entry of this.#entries.values()) {
            if (!entry.bbox) continue;
            const hashes = this.#hashRect(entry.bbox, entry.hashes);
            for (let i = 0; i < hashes.length; i++) {
                this.#addToCell(entry, hashes[i]!);
            }
        }
    }

    #clampBoundsToCellSize() {
        const bounds = this.#bounds;
        bounds.pos.x = floor(bounds.pos.x / this.#cellSize) * this.#cellSize;
        bounds.pos.y = floor(bounds.pos.y / this.#cellSize) * this.#cellSize;
        bounds.width = ceil(bounds.width / this.#cellSize) * this.#cellSize;
        bounds.height = ceil(bounds.height / this.#cellSize) * this.#cellSize;
    }
}
