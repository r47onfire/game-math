import { describe, expect, test } from "bun:test";
import { Color, Color_toHex } from "../../src/color";
import { gjkIntersects } from "../../src/geometry/narrowphase/gjk";
import { sat } from "../../src/geometry/narrowphase/sat";
import { Circle } from "../../src/geometry/shape/Circle";
import { Ellipse } from "../../src/geometry/shape/Ellipse";
import { Shape_raycast } from "../../src/geometry/shape/ops/raycast";
import { Polygon } from "../../src/geometry/shape/Polygon";
import { Rect, Rect_points } from "../../src/geometry/shape/Rect";
import { Vec2 } from "../../src/linearAlgebra";

const rectPoly = (x: number, y: number, w: number, h: number) =>
    new Polygon(Rect_points(new Rect(new Vec2(x, y), new Vec2(w, h))));

function displacement(p1: Polygon, p2: Polygon) {
    const r = sat(p1, p2);
    expect(r).not.toBeNull();
    return {
        x: r!.normal.x * r!.distance + 0,
        y: r!.normal.y * r!.distance + 0,
        distance: r!.distance,
    };
}

// kaplay #1223: separation distance, not overlap length, picks the axis.
describe("sat", () => {
    test("separated shapes", () => {
        expect(sat(rectPoly(0, 0, 10, 10), rectPoly(20, 0, 10, 10))).toBeNull();
    });
    test("smallest penetration axis", () => {
        expect(
            displacement(rectPoly(6, 0, 10, 10), rectPoly(0, 0, 10, 10)),
        ).toEqual({ x: 4, y: 0, distance: 4 });
    });
    test("small box sunk into wide platform is pushed up", () => {
        expect(
            displacement(rectPoly(72, 104, 16, 16), rectPoly(0, 100, 160, 32)),
        ).toEqual({ x: 0, y: -20, distance: 20 });
    });
    test("contained box exits the nearest side", () => {
        expect(
            displacement(rectPoly(40, 12, 10, 10), rectPoly(0, 0, 100, 30)),
        ).toEqual({ x: 0, y: 18, distance: 18 });
    });
});

// kaplay 58d0c13b: concentric shapes have no center-to-center direction.
describe("gjk", () => {
    test("concentric circles intersect", () => {
        expect(
            gjkIntersects(
                new Circle(new Vec2(5, 5), 10),
                new Circle(new Vec2(5, 5), 3),
            ),
        ).toBeTrue();
    });
});

// kaplay #1122: origin inside a shape reports the exit face, normal
// facing against the ray.
describe("raycast from inside", () => {
    test("circle", () => {
        const hit = Shape_raycast(
            new Circle(new Vec2(0, 0), 10),
            new Vec2(0, 0),
            new Vec2(20, 0),
        );
        expect(hit?.point.x).toBeCloseTo(10);
        expect(hit?.normal.x).toBeCloseTo(-1);
        expect(hit?.fraction).toBeCloseTo(0.5);
    });
    test("ellipse", () => {
        const hit = Shape_raycast(
            new Ellipse(new Vec2(0, 0), 20, 10),
            new Vec2(0, 0),
            new Vec2(40, 0),
        );
        expect(hit?.point.x).toBeCloseTo(20);
        expect(hit?.normal.x).toBeCloseTo(-1);
    });
    test("rect", () => {
        const hit = Shape_raycast(
            new Rect(new Vec2(0, 0), new Vec2(100)),
            new Vec2(50, 50),
            new Vec2(100, 0),
        );
        expect(hit?.point.x).toBeCloseTo(100);
        expect(hit?.normal).toEqual(new Vec2(-1, 0));
        expect(hit?.fraction).toBeCloseTo(0.5);
    });
    test("rect axis-parallel ray outside the slab misses", () => {
        expect(
            Shape_raycast(
                new Rect(new Vec2(0, 0), new Vec2(100)),
                new Vec2(50, 150),
                new Vec2(100, 0),
            ),
        ).toBeNull();
    });
    test("rect from outside still hits the entry face", () => {
        const hit = Shape_raycast(
            new Rect(new Vec2(0, 0), new Vec2(100)),
            new Vec2(-50, 50),
            new Vec2(100, 0),
        );
        expect(hit?.point.x).toBeCloseTo(0);
        expect(hit?.normal).toEqual(new Vec2(-1, 0));
    });
});

// kaplay #1201: fractional blue channel must not leak into the hex.
describe("Color_toHex", () => {
    test("fractional channels", () => {
        expect(Color_toHex(new Color(255, 128, 12.7))).toBe("#ff800c");
    });
});
