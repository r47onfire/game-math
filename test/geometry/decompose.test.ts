import { expect, test } from "bun:test";
import { decomposeConvex } from "../../src/geometry/decompose";
import { Ellipse } from "../../src/geometry/shape/Ellipse";
import { Shape_contains } from "../../src/geometry/shape/ops/contains";
import { Ellipse_random } from "../../src/geometry/shape/ops/random";
import { isConvex } from "../../src/geometry/utils";
import { Vec2 } from "../../src/linearAlgebra";
import { LCG } from "../../src/random/lcg";

const area2 = (pts: Vec2[], piece: number[]) => {
    let total = 0;
    for (let i = 0; i < piece.length; i++) {
        const a = pts[piece[i]!]!;
        const b = pts[piece[(i + 1) % piece.length]!]!;
        total += a.x * b.y - b.x * a.y;
    }
    return total;
};

test("L-shape decomposes into 2 convex pieces covering the same area", () => {
    const pts = [
        new Vec2(0, 0),
        new Vec2(100, 0),
        new Vec2(100, 50),
        new Vec2(50, 50),
        new Vec2(50, 100),
        new Vec2(0, 100),
    ];
    const pieces = decomposeConvex(pts);
    expect(pieces.length).toBe(2);
    let total = 0;
    for (let i = 0; i < pieces.length; i++) {
        const piecePts = pieces[i]!.map((j) => pts[j]!);
        expect(isConvex(piecePts)).toBe(true);
        total += Math.abs(area2(pts, pieces[i]!));
    }
    expect(total).toBe(Math.abs(area2(pts, [0, 1, 2, 3, 4, 5])));
});

test("convex polygon stays one piece", () => {
    const pts = [
        new Vec2(0, 0),
        new Vec2(100, 0),
        new Vec2(100, 100),
        new Vec2(0, 100),
    ];
    expect(decomposeConvex(pts).length).toBe(1);
});
