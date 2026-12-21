import { expect, test } from "bun:test";
import {
    layoutTree,
    LayoutAdapter,
    LayoutStyle,
    measureLayout,
} from "../../src/geometry/layout";

interface Node {
    name: string;
    style: LayoutStyle;
    children: Node[];
    w?: number;
    h?: number;
    rect?: [number, number, number, number];
}
const leaf = (
    name: string,
    w: number,
    h: number,
    style: LayoutStyle = {},
): Node => ({
    name,
    style,
    children: [],
    w,
    h,
});
const adapter: LayoutAdapter<Node> = {
    children: (n) => n.children,
    style: (n) => n.style,
    measure: (n) => ({ width: n.w ?? 0, height: n.h ?? 0 }),
    setRect: (n, x, y, w, h) => {
        n.rect = [x, y, w, h];
    },
};

test("flex column with gap, padding, stretch", () => {
    const a = leaf("a", 50, 20);
    const b = leaf("b", 80, 30);
    const root: Node = {
        name: "root",
        style: { padding: 10, gap: 5 },
        children: [a, b],
    };
    layoutTree(adapter, root, 0, 0, 200, 100);
    expect(a.rect).toEqual([10, 10, 180, 20]);
    expect(b.rect).toEqual([10, 35, 180, 30]);
});

test("flex row grow and space-between", () => {
    const a = leaf("a", 50, 20, { flexGrow: 1 });
    const b = leaf("b", 50, 20);
    const root: Node = {
        name: "root",
        style: { direction: "row" },
        children: [a, b],
    };
    layoutTree(adapter, root, 0, 0, 300, 40);
    expect(a.rect![2]).toBe(250);
    expect(b.rect![0]).toBe(250);
});

test("grid fr tracks", () => {
    const cells = [
        leaf("a", 10, 10),
        leaf("b", 10, 10),
        leaf("c", 10, 10),
        leaf("d", 10, 10),
    ];
    const root: Node = {
        name: "root",
        style: { display: "grid", gridColumns: ["1fr", "2fr"], gap: 10 },
        children: cells,
    };
    layoutTree(adapter, root, 0, 0, 310, 210);
    expect(cells[0]!.rect).toEqual([0, 0, 100, 100]);
    expect(cells[1]!.rect).toEqual([110, 0, 200, 100]);
    expect(cells[3]!.rect).toEqual([110, 110, 200, 100]);
});

test("measure shrink-to-fit", () => {
    const root: Node = {
        name: "root",
        style: { direction: "row", gap: 5, padding: 10 },
        children: [leaf("a", 50, 20), leaf("b", 80, 30)],
    };
    expect(measureLayout(adapter, root)).toEqual({ width: 155, height: 50 });
});

test("explicit and clamped sizes win over stretch, cursor stays in sync", () => {
    // Explicit cross size is not stretched away.
    const a = leaf("a", 50, 20, { height: 20 });
    const b = leaf("b", 50, 20);
    layoutTree(
        adapter,
        { name: "root", style: { direction: "row" }, children: [a, b] },
        0,
        0,
        300,
        100,
    );
    expect(a.rect).toEqual([0, 0, 50, 20]);
    expect(b.rect).toEqual([50, 0, 50, 100]);
    // maxWidth clamps the rect and the next sibling follows the clamp,
    // not the raw width.
    const c = leaf("c", 50, 20, { width: 200, maxWidth: 80 });
    const d = leaf("d", 50, 20);
    layoutTree(
        adapter,
        {
            name: "root",
            style: { direction: "row", align: "start" },
            children: [c, d],
        },
        0,
        0,
        300,
        100,
    );
    expect(c.rect).toEqual([0, 0, 80, 20]);
    expect(d.rect![0]).toBe(80);
    // minWidth likewise.
    const e = leaf("e", 50, 20, { width: 10, minWidth: 90 });
    const f = leaf("f", 50, 20);
    layoutTree(
        adapter,
        {
            name: "root",
            style: { direction: "row", align: "start" },
            children: [e, f],
        },
        0,
        0,
        300,
        100,
    );
    expect(e.rect![2]).toBe(90);
    expect(f.rect![0]).toBe(90);
});

test("flexGrow freezes at max and redistributes", () => {
    const a = leaf("a", 50, 20, { flexGrow: 1, maxWidth: 80 });
    const b = leaf("b", 50, 20, { flexGrow: 1 });
    layoutTree(
        adapter,
        {
            name: "root",
            style: { direction: "row", align: "start" },
            children: [a, b],
        },
        0,
        0,
        300,
        100,
    );
    expect(a.rect).toEqual([0, 0, 80, 20]);
    expect(b.rect).toEqual([80, 0, 220, 20]);
});

test("grid degenerate tracks do not produce NaN", () => {
    // Explicit rows shorter than the row count: implicit rows share.
    const cells = [
        leaf("a", 10, 10),
        leaf("b", 10, 10),
        leaf("c", 10, 10),
        leaf("d", 10, 10),
    ];
    layoutTree(
        adapter,
        {
            name: "root",
            style: {
                display: "grid",
                gridColumns: ["1fr", "1fr"],
                gridRows: [50],
            },
            children: cells,
        },
        0,
        0,
        200,
        200,
    );
    expect(cells[2]!.rect).toEqual([0, 50, 100, 150]);
    // 0fr is a zero share, not 1fr.
    const zero = [leaf("a", 10, 10), leaf("b", 10, 10)];
    layoutTree(
        adapter,
        {
            name: "root",
            style: { display: "grid", gridColumns: ["0fr", "1fr"] },
            children: zero,
        },
        0,
        0,
        200,
        100,
    );
    expect(zero[0]!.rect![2]).toBe(0);
    expect(zero[1]!.rect).toEqual([0, 0, 200, 100]);
    // Empty column list falls back to one column instead of crashing.
    const empty = [leaf("a", 10, 10)];
    layoutTree(
        adapter,
        {
            name: "root",
            style: { display: "grid", gridColumns: [] },
            children: empty,
        },
        0,
        0,
        200,
        100,
    );
    expect(empty[0]!.rect).toEqual([0, 0, 200, 100]);
    // Explicit child size wins over filling the cell.
    const sized = [leaf("a", 10, 10, { width: 30, height: 25 })];
    layoutTree(
        adapter,
        {
            name: "root",
            style: { display: "grid", gridColumns: ["1fr"] },
            children: sized,
        },
        0,
        0,
        200,
        100,
    );
    expect(sized[0]!.rect).toEqual([0, 0, 30, 25]);
});

test("grid measure agrees with layout at the measured size", () => {
    // Fixed tracks measure at their px sizes.
    const fixed: Node = {
        name: "root",
        style: { display: "grid", gridColumns: [200, 10] },
        children: [leaf("a", 10, 10), leaf("b", 100, 10)],
    };
    expect(measureLayout(adapter, fixed).width).toBe(210);
    // fr tracks: the unit must fit the largest content per fr, so a
    // 100px child in a 1fr column beside a 2fr column needs 300 total.
    const fr: Node = {
        name: "root",
        style: { display: "grid", gridColumns: ["1fr", "2fr"] },
        children: [leaf("a", 100, 10), leaf("b", 10, 10)],
    };
    expect(measureLayout(adapter, fr).width).toBe(300);
});
