import { max, min } from "lib0/math";
import {
    BroadphaseAlgorithm,
    BroadphaseDataCallback,
    BroadphaseVersionCallback,
} from ".";
import { Rect } from "../shape";

const NULL_NODE = -1;

class TreeEntry<T> {
    bbox: Rect | undefined = undefined;
    version = -1;
    /** Leaf node index, or NULL_NODE while pending. */
    node = NULL_NODE;
    mark = 0;
    constructor(public obj: T) {}
}

/**
 * Box2D-style dynamic AABB tree (BVH broadphase).
 *
 * Leaves hold fattened bounding boxes: an object only needs reinsertion when
 * its tight bbox escapes the fattened one, so small movements do not cause
 * unpredictable rebalancing.
 *
 * Nodes live in a pool of parallel arrays (struct-of-arrays); freed nodes go on
 * a free list. No allocation in update/iterPairs/retrieve after warmup.
 */
export class BVHTree<T> implements BroadphaseAlgorithm<T> {
    // Node pool, struct-of-arrays. Leaf nodes have child1 === NULL_NODE and
    // entryIndex >= 0; internal nodes have entryIndex === -1.
    #minX: number[] = [];
    #minY: number[] = [];
    #maxX: number[] = [];
    #maxY: number[] = [];
    #parent: number[] = [];
    #child1: number[] = [];
    #child2: number[] = [];
    #height: number[] = [];
    #entryOfNode: (TreeEntry<T> | undefined)[] = [];
    #freeList: number[] = [];
    #root = NULL_NODE;

    #entries = new Map<T, TreeEntry<T>>();
    #pending: TreeEntry<T>[] = [];
    #stack: number[] = [];
    /** How much leaves are fattened on each side. */
    #margin: number;

    /** @param margin - Default 4 */
    constructor(margin = 4) {
        this.#margin = margin;
    }

    add(obj: T) {
        if (this.#entries.has(obj)) return;
        const entry = new TreeEntry(obj);
        this.#entries.set(obj, entry);
        this.#pending.push(entry);
    }

    remove(obj: T) {
        const entry = this.#entries.get(obj);
        if (!entry) return;
        this.#entries.delete(obj);
        if (entry.node !== NULL_NODE) {
            this.#removeLeaf(entry.node);
            this.#freeNode(entry.node);
            entry.node = NULL_NODE;
        } else {
            const index = this.#pending.indexOf(entry);
            if (index >= 0) {
                this.#pending[index] = this.#pending[this.#pending.length - 1]!;
                this.#pending.length--;
            }
        }
    }

    clear() {
        this.#entries.clear();
        this.#pending.length = 0;
        this.#root = NULL_NODE;
        this.#freeList.length = 0;
        for (let i = 0; i < this.#parent.length; i++) {
            this.#freeList.push(i);
            this.#entryOfNode[i] = undefined;
        }
    }

    update(
        dataCB: BroadphaseDataCallback<T>,
        versionCB?: BroadphaseVersionCallback<T>,
    ) {
        for (const entry of this.#entries.values()) {
            if (entry.node === NULL_NODE) continue;
            if (versionCB) {
                const version = versionCB(entry.obj);
                if (version === entry.version) continue;
                entry.version = version;
            }
            const newBbox = dataCB(entry.obj, entry.bbox);
            if (!newBbox) continue;
            entry.bbox = newBbox;
            // Still inside the fattened leaf? Then nothing to do.
            const node = entry.node;
            if (
                newBbox.pos.x >= this.#minX[node]! &&
                newBbox.pos.y >= this.#minY[node]! &&
                newBbox.pos.x + newBbox.width <= this.#maxX[node]! &&
                newBbox.pos.y + newBbox.height <= this.#maxY[node]!
            ) {
                continue;
            }
            this.#removeLeaf(node);
            this.#setLeafAabb(node, newBbox);
            this.#insertLeaf(node);
        }
        for (let i = 0; i < this.#pending.length; i++) {
            const entry = this.#pending[i]!;
            const bbox = dataCB(entry.obj, undefined);
            if (!bbox) continue;
            entry.bbox = bbox;
            if (versionCB) entry.version = versionCB(entry.obj);
            const node = this.#allocNode();
            entry.node = node;
            this.#entryOfNode[node] = entry;
            this.#setLeafAabb(node, bbox);
            this.#insertLeaf(node);
            this.#pending[i--] = this.#pending[this.#pending.length - 1]!;
            this.#pending.length--;
        }
    }

    retrieve(rect: Rect, retrieveCb: (obj: T) => boolean) {
        if (this.#root === NULL_NODE) return;
        const minX = rect.pos.x;
        const minY = rect.pos.y;
        const maxX = minX + rect.width;
        const maxY = minY + rect.height;
        const stack = this.#stack;
        stack.length = 0;
        stack.push(this.#root);
        while (stack.length > 0) {
            const node = stack.pop()!;
            if (
                this.#maxX[node]! < minX ||
                this.#minX[node]! > maxX ||
                this.#maxY[node]! < minY ||
                this.#minY[node]! > maxY
            ) {
                continue;
            }
            if (this.#child1[node] === NULL_NODE) {
                if (retrieveCb(this.#entryOfNode[node]!.obj)) return;
            } else {
                stack.push(this.#child1[node]!, this.#child2[node]!);
            }
        }
    }

    /** Next dedupe stamp; resets all marks before the counter can overflow. */
    #nextStamp(): number {
        if (this.#pairStamp >= 0x40000000) {
            this.#pairStamp = 0;
            for (const entry of this.#entries.values()) {
                entry.mark = 0;
            }
        }
        return ++this.#pairStamp;
    }

    iterPairs(
        checkCB: (obj: T) => boolean,
        pairCb: (obj1: T, obj2: T) => void,
    ) {
        // Query each leaf's fat AABB; stamp visited entries so each
        // pair is reported once.
        const stamp = this.#nextStamp();
        for (const entry of this.#entries.values()) {
            if (entry.node === NULL_NODE || !checkCB(entry.obj)) continue;
            entry.mark = stamp;
            const node = entry.node;
            this.#query(
                this.#minX[node]!,
                this.#minY[node]!,
                this.#maxX[node]!,
                this.#maxY[node]!,
                (other) => {
                    if (other.mark !== stamp && checkCB(other.obj)) {
                        pairCb(entry.obj, other.obj);
                    }
                    return false;
                },
            );
        }
    }

    #pairStamp = 0;

    #query(
        minX: number,
        minY: number,
        maxX: number,
        maxY: number,
        cb: (entry: TreeEntry<T>) => boolean,
    ) {
        if (this.#root === NULL_NODE) return;
        const stack = this.#stack;
        stack.length = 0;
        stack.push(this.#root);
        while (stack.length > 0) {
            const node = stack.pop()!;
            if (
                this.#maxX[node]! < minX ||
                this.#minX[node]! > maxX ||
                this.#maxY[node]! < minY ||
                this.#minY[node]! > maxY
            ) {
                continue;
            }
            if (this.#child1[node] === NULL_NODE) {
                if (cb(this.#entryOfNode[node]!)) return;
            } else {
                stack.push(this.#child1[node]!, this.#child2[node]!);
            }
        }
    }

    #setLeafAabb(node: number, bbox: Rect) {
        const margin = this.#margin;
        this.#minX[node] = bbox.pos.x - margin;
        this.#minY[node] = bbox.pos.y - margin;
        this.#maxX[node] = bbox.pos.x + bbox.width + margin;
        this.#maxY[node] = bbox.pos.y + bbox.height + margin;
    }

    #allocNode(): number {
        const node = this.#freeList.pop();
        if (node !== undefined) {
            this.#parent[node] = NULL_NODE;
            this.#child1[node] = NULL_NODE;
            this.#child2[node] = NULL_NODE;
            this.#height[node] = 0;
            this.#entryOfNode[node] = undefined;
            return node;
        }
        this.#minX.push(0);
        this.#minY.push(0);
        this.#maxX.push(0);
        this.#maxY.push(0);
        this.#parent.push(NULL_NODE);
        this.#child1.push(NULL_NODE);
        this.#child2.push(NULL_NODE);
        this.#height.push(0);
        this.#entryOfNode.push(undefined);
        return this.#parent.length - 1;
    }

    #freeNode(node: number) {
        this.#entryOfNode[node] = undefined;
        this.#parent[node] = NULL_NODE;
        this.#child1[node] = NULL_NODE;
        this.#child2[node] = NULL_NODE;
        this.#freeList.push(node);
    }

    #perimeter(node: number): number {
        return (
            2 *
            (this.#maxX[node]! -
                this.#minX[node]! +
                (this.#maxY[node]! - this.#minY[node]!))
        );
    }

    /** Perimeter of the union of node's AABB with the given AABB. */
    #unionPerimeter(
        node: number,
        minX: number,
        minY: number,
        maxX: number,
        maxY: number,
    ): number {
        return (
            2 *
            (max(this.#maxX[node]!, maxX) -
                min(this.#minX[node]!, minX) +
                (max(this.#maxY[node]!, maxY) - min(this.#minY[node]!, minY)))
        );
    }

    #insertLeaf(leaf: number) {
        if (this.#root === NULL_NODE) {
            this.#root = leaf;
            this.#parent[leaf] = NULL_NODE;
            return;
        }
        const leafMinX = this.#minX[leaf]!;
        const leafMinY = this.#minY[leaf]!;
        const leafMaxX = this.#maxX[leaf]!;
        const leafMaxY = this.#maxY[leaf]!;

        // Find the best sibling by surface-area heuristic (Box2D).
        let sibling = this.#root;
        while (this.#child1[sibling] !== NULL_NODE) {
            const child1 = this.#child1[sibling]!;
            const child2 = this.#child2[sibling]!;
            const perimeter = this.#perimeter(sibling);
            const combinedPerimeter = this.#unionPerimeter(
                sibling,
                leafMinX,
                leafMinY,
                leafMaxX,
                leafMaxY,
            );
            const cost = 2 * combinedPerimeter;
            const inheritanceCost = 2 * (combinedPerimeter - perimeter);

            let cost1: number;
            if (this.#child1[child1] === NULL_NODE) {
                cost1 =
                    this.#unionPerimeter(
                        child1,
                        leafMinX,
                        leafMinY,
                        leafMaxX,
                        leafMaxY,
                    ) + inheritanceCost;
            } else {
                const oldPerimeter = this.#perimeter(child1);
                const newPerimeter = this.#unionPerimeter(
                    child1,
                    leafMinX,
                    leafMinY,
                    leafMaxX,
                    leafMaxY,
                );
                cost1 = newPerimeter - oldPerimeter + inheritanceCost;
            }
            let cost2: number;
            if (this.#child1[child2] === NULL_NODE) {
                cost2 =
                    this.#unionPerimeter(
                        child2,
                        leafMinX,
                        leafMinY,
                        leafMaxX,
                        leafMaxY,
                    ) + inheritanceCost;
            } else {
                const oldPerimeter = this.#perimeter(child2);
                const newPerimeter = this.#unionPerimeter(
                    child2,
                    leafMinX,
                    leafMinY,
                    leafMaxX,
                    leafMaxY,
                );
                cost2 = newPerimeter - oldPerimeter + inheritanceCost;
            }

            if (cost < cost1 && cost < cost2) break;
            sibling = cost1 < cost2 ? child1 : child2;
        }

        const oldParent = this.#parent[sibling]!;
        const newParent = this.#allocNode();
        this.#parent[newParent] = oldParent;
        this.#minX[newParent] = min(leafMinX, this.#minX[sibling]!);
        this.#minY[newParent] = min(leafMinY, this.#minY[sibling]!);
        this.#maxX[newParent] = max(leafMaxX, this.#maxX[sibling]!);
        this.#maxY[newParent] = max(leafMaxY, this.#maxY[sibling]!);
        this.#height[newParent] = this.#height[sibling]! + 1;
        this.#child1[newParent] = sibling;
        this.#child2[newParent] = leaf;
        this.#parent[sibling] = newParent;
        this.#parent[leaf] = newParent;

        if (oldParent !== NULL_NODE) {
            if (this.#child1[oldParent] === sibling) {
                this.#child1[oldParent] = newParent;
            } else {
                this.#child2[oldParent] = newParent;
            }
        } else {
            this.#root = newParent;
        }

        // Walk back up refitting AABBs and balancing.
        let node = this.#parent[leaf]!;
        while (node !== NULL_NODE) {
            node = this.#balance(node);
            const child1 = this.#child1[node]!;
            const child2 = this.#child2[node]!;
            this.#height[node] =
                1 + max(this.#height[child1]!, this.#height[child2]!);
            this.#minX[node] = min(this.#minX[child1]!, this.#minX[child2]!);
            this.#minY[node] = min(this.#minY[child1]!, this.#minY[child2]!);
            this.#maxX[node] = max(this.#maxX[child1]!, this.#maxX[child2]!);
            this.#maxY[node] = max(this.#maxY[child1]!, this.#maxY[child2]!);
            node = this.#parent[node]!;
        }
    }

    #removeLeaf(leaf: number) {
        if (leaf === this.#root) {
            this.#root = NULL_NODE;
            return;
        }
        const parent = this.#parent[leaf]!;
        const grandParent = this.#parent[parent]!;
        const sibling =
            this.#child1[parent] === leaf
                ? this.#child2[parent]!
                : this.#child1[parent]!;
        if (grandParent !== NULL_NODE) {
            if (this.#child1[grandParent] === parent) {
                this.#child1[grandParent] = sibling;
            } else {
                this.#child2[grandParent] = sibling;
            }
            this.#parent[sibling] = grandParent;
            this.#freeNode(parent);
            let node = grandParent;
            while (node !== NULL_NODE) {
                node = this.#balance(node);
                const child1 = this.#child1[node]!;
                const child2 = this.#child2[node]!;
                this.#minX[node] = min(
                    this.#minX[child1]!,
                    this.#minX[child2]!,
                );
                this.#minY[node] = min(
                    this.#minY[child1]!,
                    this.#minY[child2]!,
                );
                this.#maxX[node] = max(
                    this.#maxX[child1]!,
                    this.#maxX[child2]!,
                );
                this.#maxY[node] = max(
                    this.#maxY[child1]!,
                    this.#maxY[child2]!,
                );
                this.#height[node] =
                    1 + max(this.#height[child1]!, this.#height[child2]!);
                node = this.#parent[node]!;
            }
        } else {
            this.#root = sibling;
            this.#parent[sibling] = NULL_NODE;
            this.#freeNode(parent);
        }
        this.#parent[leaf] = NULL_NODE;
    }

    /** Rotate node if unbalanced; returns the new subtree root. */
    #balance(node: number): number {
        if (this.#child1[node] === NULL_NODE || this.#height[node]! < 2) {
            return node;
        }
        const child1 = this.#child1[node]!;
        const child2 = this.#child2[node]!;
        const balance = this.#height[child2]! - this.#height[child1]!;

        if (balance > 1) return this.#rotate(node, child2, child1, true);
        if (balance < -1) return this.#rotate(node, child1, child2, false);
        return node;
    }

    /**
     * Promote `promoted` (child of node) above node, choosing which of
     * promoted's children stays with it by perimeter cost. `promotedIsChild2`
     * says which side promoted was on.
     */
    #rotate(
        node: number,
        promoted: number,
        other: number,
        promotedIsChild2: boolean,
    ): number {
        const grandChild1 = this.#child1[promoted]!;
        const grandChild2 = this.#child2[promoted]!;

        // Swap node and promoted in the tree.
        this.#child1[promoted] = node;
        this.#parent[promoted] = this.#parent[node]!;
        this.#parent[node] = promoted;
        if (this.#parent[promoted] !== NULL_NODE) {
            if (this.#child1[this.#parent[promoted]!] === node) {
                this.#child1[this.#parent[promoted]!] = promoted;
            } else {
                this.#child2[this.#parent[promoted]!] = promoted;
            }
        } else {
            this.#root = promoted;
        }

        // Decide which grandchild pairs with `other` under node: the one
        // whose union with other has the smaller perimeter stays promoted's
        // other child... Box2D compares the two resulting perimeters.
        const cost1 = this.#unionPerimeter(
            other,
            this.#minX[grandChild1]!,
            this.#minY[grandChild1]!,
            this.#maxX[grandChild1]!,
            this.#maxY[grandChild1]!,
        );
        const cost2 = this.#unionPerimeter(
            other,
            this.#minX[grandChild2]!,
            this.#minY[grandChild2]!,
            this.#maxX[grandChild2]!,
            this.#maxY[grandChild2]!,
        );

        let stayWithPromoted: number;
        let moveToNode: number;
        if (cost1 < cost2) {
            stayWithPromoted = grandChild1;
            moveToNode = grandChild2;
        } else {
            stayWithPromoted = grandChild2;
            moveToNode = grandChild1;
        }
        this.#child2[promoted] = stayWithPromoted;
        if (promotedIsChild2) {
            this.#child2[node] = moveToNode;
        } else {
            this.#child1[node] = moveToNode;
        }
        this.#parent[moveToNode] = node;

        // Refit node, then promoted.
        const nodeChild1 = this.#child1[node]!;
        const nodeChild2 = this.#child2[node]!;
        this.#minX[node] = min(
            this.#minX[nodeChild1]!,
            this.#minX[nodeChild2]!,
        );
        this.#minY[node] = min(
            this.#minY[nodeChild1]!,
            this.#minY[nodeChild2]!,
        );
        this.#maxX[node] = max(
            this.#maxX[nodeChild1]!,
            this.#maxX[nodeChild2]!,
        );
        this.#maxY[node] = max(
            this.#maxY[nodeChild1]!,
            this.#maxY[nodeChild2]!,
        );
        this.#height[node] =
            1 + max(this.#height[nodeChild1]!, this.#height[nodeChild2]!);

        this.#minX[promoted] = min(
            this.#minX[node]!,
            this.#minX[stayWithPromoted]!,
        );
        this.#minY[promoted] = min(
            this.#minY[node]!,
            this.#minY[stayWithPromoted]!,
        );
        this.#maxX[promoted] = max(
            this.#maxX[node]!,
            this.#maxX[stayWithPromoted]!,
        );
        this.#maxY[promoted] = max(
            this.#maxY[node]!,
            this.#maxY[stayWithPromoted]!,
        );
        this.#height[promoted] =
            1 + max(this.#height[node]!, this.#height[stayWithPromoted]!);

        return promoted;
    }
}
