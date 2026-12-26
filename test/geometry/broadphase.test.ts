import { beforeEach, expect, test } from "bun:test";
import {
    BroadphaseAlgorithm,
    BVHTree,
    HashGrid,
    Quadtree,
    ResizingQuadtree,
    SweepAndPrune,
} from "../../src/geometry/broadphase";
import { Rect } from "../../src/geometry/shape";
import { Vec2 } from "../../src/linearAlgebra";

interface Obj {
    id: number;
    rect: Rect;
    version: number;
}

// Deterministic RNG.
let seed: number;
const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
};
beforeEach(() => (seed = 987654321));

const makeObjs = (n: number): Obj[] => {
    const objs: Obj[] = [];
    for (let i = 0; i < n; i++) {
        objs.push({
            id: i,
            rect: new Rect(
                new Vec2(rand() * 900, rand() * 900),
                new Vec2(5 + rand() * 60, 5 + rand() * 60),
            ),
            version: 0,
        });
    }
    return objs;
};

const overlaps = (a: Rect, b: Rect) =>
    a.pos.x < b.pos.x + b.width &&
    b.pos.x < a.pos.x + a.width &&
    a.pos.y < b.pos.y + b.height &&
    b.pos.y < a.pos.y + a.height;

const factories: [string, () => BroadphaseAlgorithm<Obj>][] = [
    ["sap horizontal", () => new SweepAndPrune(false)],
    ["sap vertical", () => new SweepAndPrune(true)],
    ["hashgrid", () => new HashGrid(new Rect(new Vec2(), new Vec2(512)), 64)],
    ["quadtree", () => new Quadtree(new Rect(new Vec2(), new Vec2(1024)))],
    [
        "resizing quadtree",
        () => new ResizingQuadtree(new Rect(new Vec2(), new Vec2(256))),
    ],
    ["bvh", () => new BVHTree()],
];

test.each(factories)(
    `%s: pairs cover all overlaps, no duplicates`,
    (_, make) => {
        const objs = makeObjs(200);
        const bp = make();
        for (const obj of objs) bp.add(obj);
        let dataCalls = 0;
        const dataCB = (obj: Obj) => {
            dataCalls++;
            return obj.rect;
        };
        const versionCB = (obj: Obj) => obj.version;
        bp.update(dataCB, versionCB);

        const checkPairs = () => {
            const seen = new Set<string>();
            bp.iterPairs(
                () => true,
                (a, b) => {
                    const key =
                        a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`;
                    expect(seen.has(key)).toBe(false);
                    seen.add(key);
                },
            );
            for (let i = 0; i < objs.length; i++) {
                for (let j = i + 1; j < objs.length; j++) {
                    if (overlaps(objs[i]!.rect, objs[j]!.rect)) {
                        expect(seen.has(`${i}:${j}`)).toBe(true);
                    }
                }
            }
            return seen.size;
        };
        expect(checkPairs()).toBeGreaterThan(0);

        // Retrieve covers all overlaps with the query rect.
        const query = new Rect(new Vec2(200, 200), new Vec2(150));
        const hits = new Set<number>();
        bp.retrieve(query, (obj) => {
            expect(hits.has(obj.id)).toBe(false);
            hits.add(obj.id);
            return false;
        });
        for (const obj of objs) {
            if (overlaps(obj.rect, query)) {
                expect(hits.has(obj.id)).toBe(true);
            }
        }

        // Version skip: no data calls when nothing changed.
        dataCalls = 0;
        bp.update(dataCB, versionCB);
        expect(dataCalls).toBe(0);

        // Move half the objects, bump versions, re-check.
        for (let i = 0; i < objs.length; i += 2) {
            objs[i]!.rect.pos.x = rand() * 900;
            objs[i]!.rect.pos.y = rand() * 900;
            objs[i]!.version++;
        }
        dataCalls = 0;
        bp.update(dataCB, versionCB);
        expect(dataCalls).toBe(100);
        checkPairs();

        // Remove half, re-check against the rest.
        for (let i = 0; i < objs.length; i += 2) bp.remove(objs[i]!);
        const remaining = objs.filter((o) => o.id % 2 === 1);
        const seen = new Set<string>();
        bp.iterPairs(
            () => true,
            (a, b) =>
                seen.add(a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`),
        );
        for (const key of seen) {
            const [a, b] = key.split(":").map(Number);
            expect(a! % 2).toBe(1);
            expect(b! % 2).toBe(1);
        }
        for (let i = 0; i < remaining.length; i++) {
            for (let j = i + 1; j < remaining.length; j++) {
                if (overlaps(remaining[i]!.rect, remaining[j]!.rect)) {
                    const a = remaining[i]!.id;
                    const b = remaining[j]!.id;
                    expect(seen.has(a < b ? `${a}:${b}` : `${b}:${a}`)).toBe(
                        true,
                    );
                }
            }
        }

        bp.clear();
        bp.iterPairs(
            () => true,
            () => expect.unreachable(),
        );
    },
);

test("bvh: fat AABB absorbs small moves without reinsertion", () => {
    const bp = new BVHTree<Obj>(10);
    const obj: Obj = {
        id: 0,
        rect: new Rect(new Vec2(100, 100), new Vec2(20)),
        version: 0,
    };
    const other: Obj = {
        id: 1,
        rect: new Rect(new Vec2(125, 100), new Vec2(20)),
        version: 0,
    };
    bp.add(obj);
    bp.add(other);
    bp.update((o) => o.rect);
    // Move obj right by 5 (within margin 10): now overlaps other.
    obj.rect.pos.x += 5;
    bp.update((o) => o.rect);
    let pairs = 0;
    bp.iterPairs(
        () => true,
        () => pairs++,
    );
    expect(pairs).toBe(1);
});
