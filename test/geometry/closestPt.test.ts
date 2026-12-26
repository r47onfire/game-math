import { describe, expect, test } from "bun:test";
import { CompoundShape } from "../../src/geometry/shape/CompoundShape";
import { Polygon } from "../../src/geometry/shape/Polygon";
import { Rect } from "../../src/geometry/shape/Rect";
import { Shape_closestPoint } from "../../src/geometry/shape/ops/closestPt";
import { Vec2 } from "../../src/linearAlgebra";

describe("Shape_closestPoint", () => {
    test("polygon returns the closest edge's point, not the last edge's", () => {
        const square = new Polygon([
            new Vec2(0, 0),
            new Vec2(100, 0),
            new Vec2(100, 100),
            new Vec2(0, 100),
        ]);
        // Above the top edge; the last edge checked is the left one.
        const closest = Shape_closestPoint(square, new Vec2(50, -10));
        expect(closest.x).toBeCloseTo(50);
        expect(closest.y).toBeCloseTo(0);
    });

    test("compound best point survives the next part's transform", () => {
        // Two rects, so the temp shape is reused: the first rect's corner
        // is closest, and must not move when the second part transforms.
        const compound = new CompoundShape([
            new Rect(new Vec2(0), new Vec2(10)),
            new Rect(new Vec2(500), new Vec2(10)),
        ]);
        const closest = Shape_closestPoint(compound, new Vec2(-5, -5));
        expect(closest.x).toBeCloseTo(0);
        expect(closest.y).toBeCloseTo(0);
    });
});
