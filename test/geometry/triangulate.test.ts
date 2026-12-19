import { expect, test } from "bun:test";
import { triangulate } from "../../src/geometry/triangulate";
import { Vec2 } from "../../src/linearAlgebra";

const area = (pts: Vec2[], indices: number[]) => {
    let total = 0;
    for (let i = 0; i < indices.length; i += 3) {
        const a = pts[indices[i]!]!;
        const b = pts[indices[i + 1]!]!;
        const c = pts[indices[i + 2]!]!;
        total += Math.abs(
            ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2,
        );
    }
    return total;
};

test("concave vertex exactly on an ear diagonal", () => {
    // Chevron: 100x100 square minus a triangular notch of area 2500.
    // The notch apex (50, 50) lies exactly on both corner-to-corner
    // diagonals, so an ear test that ignores boundary points clips a
    // corner ear and produces overlapping triangles (area 12500).
    const chevron = [
        new Vec2(0, 0),
        new Vec2(100, 0),
        new Vec2(100, 100),
        new Vec2(50, 50),
        new Vec2(0, 100),
    ];
    for (const pts of [chevron, [...chevron].reverse()]) {
        const indices = triangulate(pts);
        expect(indices.length).toBe(9);
        expect(area(pts, indices)).toBe(7500);
    }
});

test("notch apex anywhere on the anti-diagonal", () => {
    for (let t = 10; t <= 90; t += 10) {
        const pts = [
            new Vec2(0, 0),
            new Vec2(100, 0),
            new Vec2(100, 100),
            new Vec2(t, 100 - t),
            new Vec2(0, 100),
        ];
        const indices = triangulate(pts);
        expect(indices.length).toBe(9);
        expect(area(pts, indices)).toBe(10000 - 50 * t);
    }
});

test("L shape with collinear edge midpoints", () => {
    const pts = [
        new Vec2(0, 0),
        new Vec2(50, 0),
        new Vec2(100, 0),
        new Vec2(100, 25),
        new Vec2(100, 50),
        new Vec2(75, 50),
        new Vec2(50, 50),
        new Vec2(50, 75),
        new Vec2(50, 100),
        new Vec2(25, 100),
        new Vec2(0, 100),
        new Vec2(0, 50),
    ];
    const indices = triangulate(pts);
    expect(indices.length).toBe(3 * (pts.length - 2));
    expect(area(pts, indices)).toBe(7500);
});

test("out array is reused and cleared", () => {
    const out = [99, 99, 99, 99];
    const square = [
        new Vec2(0, 0),
        new Vec2(10, 0),
        new Vec2(10, 10),
        new Vec2(0, 10),
    ];
    const result = triangulate(square, out);
    expect(result).toBe(out);
    expect(out.length).toBe(6);
    const again = triangulate([new Vec2(0, 0)], out);
    expect(again).toBe(out);
    expect(out.length).toBe(0);
});
