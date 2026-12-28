import { describe, expect, test } from "bun:test";
import { Degrees } from "../../src/angle";
import { last } from "lib0/array";
import {
    cached_collideToManifold,
    collideToManifold,
    Manifold,
} from "../../src/geometry/narrowphase/manifold";
import { Circle } from "../../src/geometry/shape/Circle";
import { CompoundShape } from "../../src/geometry/shape/CompoundShape";
import { Ellipse } from "../../src/geometry/shape/Ellipse";
import { Line } from "../../src/geometry/shape/Line";
import { Point } from "../../src/geometry/shape/Point";
import { Polygon } from "../../src/geometry/shape/Polygon";
import { Rect } from "../../src/geometry/shape/Rect";
import { Mat23_fromTranslation, Vec2 } from "../../src/linearAlgebra";

const rect = (x: number, y: number, w: number, h: number) =>
    new Rect(new Vec2(x, y), new Vec2(w, h));

describe("collideToManifold", () => {
    test("face-face rects get two points", () => {
        // 10x10 box sunk 2px into a wide platform from above.
        const m = collideToManifold(rect(45, 88, 10, 10), rect(0, 96, 100, 20));
        expect(m).not.toBeNull();
        expect(m!.points.length).toBe(2);
        expect(m!.normal.x).toBeCloseTo(0);
        expect(m!.normal.y).toBeCloseTo(1); // A -> B is downward
        for (const p of m!.points) expect(p.separation).toBeCloseTo(-2);
    });

    test("separated shapes return null", () => {
        expect(
            collideToManifold(rect(0, 0, 10, 10), rect(20, 0, 10, 10)),
        ).toBeNull();
        expect(
            collideToManifold(
                new Circle(new Vec2(0, 0), 5),
                new Circle(new Vec2(20, 0), 5),
            ),
        ).toBeNull();
    });

    test("circle-circle fast path", () => {
        const m = collideToManifold(
            new Circle(new Vec2(0, 0), 10),
            new Circle(new Vec2(15, 0), 10),
        );
        expect(m!.points.length).toBe(1);
        expect(m!.normal).toEqual(new Vec2(1, 0));
        expect(m!.points[0]!.separation).toBeCloseTo(-5);
    });

    test("circle vs rect, both orders agree", () => {
        const circle = new Circle(new Vec2(50, 90), 10);
        const platform = rect(0, 96, 100, 20);
        const m1 = collideToManifold(circle, platform);
        const m2 = collideToManifold(platform, circle);
        expect(m1!.points[0]!.separation).toBeCloseTo(-4);
        expect(m1!.normal.y).toBeCloseTo(1);
        expect(m2!.points[0]!.separation).toBeCloseTo(-4);
        expect(m2!.normal.y).toBeCloseTo(-1);
    });

    test("ellipse vs rect", () => {
        const m = collideToManifold(
            new Ellipse(new Vec2(50, 90), 20, 10),
            rect(0, 96, 100, 20),
        );
        expect(m).not.toBeNull();
        expect(m!.points[0]!.separation).toBeCloseTo(-4, 1);
        expect(m!.normal.y).toBeCloseTo(1, 1);
    });

    test("ellipse vs ellipse", () => {
        const m = collideToManifold(
            new Ellipse(new Vec2(0, 0), 20, 10),
            new Ellipse(new Vec2(30, 0), 20, 10),
        );
        expect(m).not.toBeNull();
        expect(m!.points[0]!.separation).toBeLessThan(0);
        expect(m!.normal.x).toBeGreaterThan(0.9);
    });

    test("concave polygon acts like a compound of triangles", () => {
        // Chevron notch; a small box in the notch touching one arm.
        const chevron = new Polygon([
            new Vec2(0, 0),
            new Vec2(100, 0),
            new Vec2(100, 100),
            new Vec2(50, 40),
            new Vec2(0, 100),
        ]);
        const m = collideToManifold(chevron, rect(45, 30, 10, 10));
        expect(m).not.toBeNull();
        expect(m!.points.length).toBeGreaterThan(0);
        // Box in the empty part of the notch: no contact.
        expect(collideToManifold(chevron, rect(45, 70, 10, 10))).toBeNull();
    });

    test("compound merges part manifolds", () => {
        const compound = new CompoundShape(
            [rect(0, 0, 10, 10), rect(20, 0, 10, 10)],
            Mat23_fromTranslation(new Vec2(0, 90)),
        );
        const m = collideToManifold(compound, rect(0, 96, 100, 20));
        expect(m).not.toBeNull();
        // Both feet touch: at least one point per part.
        expect(m!.points.length).toBeGreaterThanOrEqual(2);
        expect(m!.normal.y).toBeCloseTo(1);
    });

    test("line and point shapes", () => {
        const m = collideToManifold(
            new Line(new Vec2(0, 50), new Vec2(100, 50)),
            new Circle(new Vec2(50, 55), 10),
        );
        expect(m).not.toBeNull();
        expect(m!.points[0]!.separation).toBeCloseTo(-5);
        expect(
            collideToManifold(
                new Point(new Vec2(50, 50)),
                rect(0, 0, 100, 100),
            ),
        ).not.toBeNull();
    });

    test("warm-start cache carries impulse by point id", () => {
        const cache = new Map<number, Manifold>();
        const a = rect(45, 88, 10, 10);
        const b = rect(0, 96, 100, 20);
        const m1 = cached_collideToManifold(cache, 1, a, 2, b);
        expect(m1!.points.length).toBe(2);
        m1!.points[0]!.impulse = 7;
        m1!.points[0]!.tangentImpulse = 3;
        // Same pair, swapped argument order: normal impulse carries as-is,
        // tangent impulse flips sign with the normal.
        const m2 = cached_collideToManifold(cache, 2, b, 1, a);
        expect(m2!.points.some((p) => p.impulse === 7)).toBeTrue();
        expect(m2!.points.some((p) => p.tangentImpulse === -3)).toBeTrue();
        // Swapping back restores the original tangent sign.
        const m3 = cached_collideToManifold(cache, 1, a, 2, b);
        expect(m3!.points.some((p) => p.tangentImpulse === 3)).toBeTrue();
        // Separated: cache entry dropped.
        expect(
            cached_collideToManifold(cache, 1, rect(0, 0, 5, 5), 2, b),
        ).toBeNull();
    });
});

describe("temp-reuse aliasing", () => {
    test("compound part points survive later part transforms", () => {
        const compound = new CompoundShape(
            [rect(0, 0, 10, 10), rect(20, 0, 10, 10)],
            Mat23_fromTranslation(new Vec2(0, 90)),
        );
        const m = collideToManifold(compound, rect(0, 96, 100, 20));
        const xs = m!.points.map((p) => p.point.x).sort((a, b) => a - b);
        // Points from both feet, not both overwritten by the second part.
        expect(xs[0]).toBeLessThan(10);
        expect(last(xs)).toBeGreaterThan(20);
    });
});

describe("speculative margin", () => {
    test("separated rects within margin report gap and normal", () => {
        const m = collideToManifold(
            rect(0, 0, 10, 10),
            rect(20, 0, 10, 10),
            20,
        );
        expect(m).not.toBeNull();
        expect(m!.normal.x).toBeCloseTo(1);
        expect(m!.normal.y).toBeCloseTo(0);
        expect(m!.points[0]!.separation).toBeCloseTo(10);
    });

    test("diagonal rect gap is the true vertex-vertex distance", () => {
        // Corners (10,10) and (13,14): gap is 5, not the SAT face value 3.
        const m = collideToManifold(
            rect(0, 0, 10, 10),
            rect(13, 14, 10, 10),
            20,
        );
        expect(m!.points[0]!.separation).toBeCloseTo(5);
        expect(m!.normal.x).toBeCloseTo(0.6);
        expect(m!.normal.y).toBeCloseTo(0.8);
    });

    test("beyond margin and default behavior are null", () => {
        expect(
            collideToManifold(rect(0, 0, 10, 10), rect(20, 0, 10, 10), 5),
        ).toBeNull();
        expect(
            collideToManifold(rect(0, 0, 10, 10), rect(20, 0, 10, 10)),
        ).toBeNull();
        expect(
            collideToManifold(
                new Circle(new Vec2(0, 0), 5),
                new Circle(new Vec2(20, 0), 5),
                5,
            ),
        ).toBeNull();
    });

    test("separated circles and circle-rect within margin", () => {
        const m = collideToManifold(
            new Circle(new Vec2(0, 0), 5),
            new Circle(new Vec2(20, 0), 5),
            20,
        );
        expect(m!.points[0]!.separation).toBeCloseTo(10);
        expect(m!.normal.x).toBeCloseTo(1);
        const m2 = collideToManifold(
            new Circle(new Vec2(0, 5), 5),
            rect(10, 0, 10, 10),
            20,
        );
        expect(m2!.points[0]!.separation).toBeCloseTo(5);
        expect(m2!.normal.x).toBeCloseTo(1);
    });

    test("ellipse pairs within margin", () => {
        const m = collideToManifold(
            new Ellipse(new Vec2(0, 0), 20, 10, 0 as Degrees),
            new Circle(new Vec2(35, 0), 5),
            20,
        );
        expect(m!.points[0]!.separation).toBeCloseTo(10);
        expect(m!.normal.x).toBeCloseTo(1);
        const m2 = collideToManifold(
            new Ellipse(new Vec2(0, 5), 20, 10, 0 as Degrees),
            rect(30, 0, 10, 10),
            20,
        );
        expect(m2!.points[0]!.separation).toBeCloseTo(10);
    });

    test("compound and concave within margin", () => {
        const compound = new CompoundShape(
            [rect(-5, -5, 10, 10)],
            Mat23_fromTranslation(new Vec2(0, 0)),
        );
        const m = collideToManifold(compound, rect(15, 0, 10, 10), 20);
        expect(m!.points[0]!.separation).toBeCloseTo(10);
        const concave = new Polygon([
            new Vec2(0, 0),
            new Vec2(20, 0),
            new Vec2(20, 20),
            new Vec2(10, 10),
            new Vec2(0, 20),
        ]);
        const m2 = collideToManifold(concave, rect(30, 5, 10, 10), 20);
        expect(m2!.points[0]!.separation).toBeCloseTo(10);
    });
});
