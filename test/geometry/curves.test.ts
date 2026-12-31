import { expect, test, describe } from "bun:test";
import {
    bezier_m,
    bezierDerivative_m,
    catmullRom_m,
    catmullRomDerivative_m,
    CurveLength_fromCurve,
    CurveLength_lengthAt,
    CurveLength_tAtLength,
    hermite,
    hermiteDerivative,
    PiecewiseCatmullRom_angleAt,
    PiecewiseCatmullRom_eval_m,
    PiecewiseCatmullRom_fromPoints,
    PiecewiseCatmullRom_tangent_m,
} from "../../src/geometry/curves";
import { Vec2 } from "../../src/linearAlgebra";

const v = (x: number, y: number) => new Vec2(x, y);

test("hermite endpoints and derivative vs finite difference", () => {
    expect(hermite(2, 3, -1, 5, 0)).toBe(2);
    expect(hermite(2, 3, -1, 5, 1)).toBe(5);
    for (const t of [0, 0.25, 0.5, 0.9, 1]) {
        const fd =
            (hermite(2, 3, -1, 5, t + 1e-6) - hermite(2, 3, -1, 5, t - 1e-6)) /
            2e-6;
        expect(hermiteDerivative(2, 3, -1, 5, t)).toBeCloseTo(fd, 4);
    }
    // Endpoint derivatives are the tangents.
    expect(hermiteDerivative(2, 3, -1, 5, 0)).toBe(3);
    expect(hermiteDerivative(2, 3, -1, 5, 1)).toBe(-1);
});

test("catmullRom passes through pt2/pt3, derivative vs finite difference", () => {
    const pts = [v(-10, 5), v(0, 0), v(10, 10), v(25, 0)];
    const out = new Vec2();
    catmullRom_m(pts[0]!, pts[1]!, pts[2]!, pts[3]!, 0, out);
    expect([out.x, out.y]).toEqual([0, 0]);
    catmullRom_m(pts[0]!, pts[1]!, pts[2]!, pts[3]!, 1, out);
    expect([out.x, out.y]).toEqual([10, 10]);
    const d = new Vec2();
    const a = new Vec2();
    const b = new Vec2();
    for (const t of [0.1, 0.5, 0.9]) {
        catmullRomDerivative_m(pts[0]!, pts[1]!, pts[2]!, pts[3]!, t, d);
        catmullRom_m(pts[0]!, pts[1]!, pts[2]!, pts[3]!, t + 1e-6, a);
        catmullRom_m(pts[0]!, pts[1]!, pts[2]!, pts[3]!, t - 1e-6, b);
        expect(d.x).toBeCloseTo((a.x - b.x) / 2e-6, 3);
        expect(d.y).toBeCloseTo((a.y - b.y) / 2e-6, 3);
    }
});

test("bezier endpoints, derivative vs finite difference", () => {
    const pts = [v(0, 0), v(0, 10), v(10, 10), v(10, 0)];
    const out = new Vec2();
    bezier_m(pts[0]!, pts[1]!, pts[2]!, pts[3]!, 0, out);
    expect([out.x, out.y]).toEqual([0, 0]);
    bezier_m(pts[0]!, pts[1]!, pts[2]!, pts[3]!, 1, out);
    expect([out.x, out.y]).toEqual([10, 0]);
    const d = new Vec2();
    bezierDerivative_m(pts[0]!, pts[1]!, pts[2]!, pts[3]!, 0, d);
    // 3 * (pt2 - pt1)
    expect([d.x, d.y]).toEqual([0, 30]);
});

test("CurveLength_fromCurve: straight line length and inverse", () => {
    const cl = CurveLength_fromCurve((t) => new Vec2(t * 30, t * 40));
    expect(cl.length).toBeCloseTo(50, 6);
    expect(CurveLength_lengthAt(cl, 0.5)).toBeCloseTo(25, 4);
    expect(CurveLength_tAtLength(cl, 25)).toBeCloseTo(0.5, 4);
    expect(CurveLength_tAtLength(cl, 0)).toBe(0);
    expect(CurveLength_tAtLength(cl, 999)).toBe(1);
});

test("PiecewiseCatmullRom_fromPoints arc-length param and followMotion angle", () => {
    // Straight horizontal line: uniform speed, angle 0.
    const line = PiecewiseCatmullRom_fromPoints([v(0, 0), v(50, 0), v(100, 0)]);
    expect(line.length).toBeCloseTo(100, 4);
    const out = new Vec2();
    PiecewiseCatmullRom_eval_m(line, 0.5, out);
    expect(out.x).toBeCloseTo(50, 3);
    expect(out.y).toBeCloseTo(0, 6);
    expect(PiecewiseCatmullRom_angleAt(line, 0.5)).toBeCloseTo(0, 4);
    // Vertical line: angle 90 degrees (y down).
    const vert = PiecewiseCatmullRom_fromPoints([v(0, 0), v(0, 100)]);
    expect(PiecewiseCatmullRom_angleAt(vert, 0.5)).toBeCloseTo(90, 4);
    PiecewiseCatmullRom_eval_m(vert, 1, out);
    expect([out.x, out.y]).toEqual([0, 100]);
    // Curved: arc-length midpoint is halfway along the path, not t=0.5 of
    // the first segment; endpoints exact.
    const curve = PiecewiseCatmullRom_fromPoints([
        v(0, 0),
        v(100, 0),
        v(100, 100),
    ]);
    PiecewiseCatmullRom_eval_m(curve, 0, out);
    expect([out.x, out.y]).toEqual([0, 0]);
    PiecewiseCatmullRom_eval_m(curve, 1, out);
    expect([out.x, out.y]).toEqual([100, 100]);
    PiecewiseCatmullRom_tangent_m(line, 0.5, out);
    expect(out.x).toBeGreaterThan(0);
    expect(out.y).toBeCloseTo(0, 6);
    expect(curve.length).toBeGreaterThan(140);
    expect(curve.length).toBeLessThan(220);
});

describe("adaptive curve length", () => {
    test("straight uniform curve stays sparse, exact", () => {
        const cl = CurveLength_fromCurve((t) => new Vec2(t * 30, t * 40));
        // minDepth 2 -> at most 5 entries, no subdivision beyond that.
        expect(cl.ts.length).toBeLessThanOrEqual(5);
        expect(cl.length).toBeCloseTo(50, 9);
        expect(cl.ts[0]).toBe(0);
        expect(cl.ts[cl.ts.length - 1]).toBe(1);
        for (let i = 1; i < cl.ts.length; i++)
            expect(cl.ts[i]!).toBeGreaterThan(cl.ts[i - 1]!);
    });

    test("circle accurate with fewer points than uniform", () => {
        const circle = (t: number) => {
            const a = t * Math.PI * 2;
            return new Vec2(Math.cos(a) * 100, Math.sin(a) * 100);
        };
        const exact = 2 * Math.PI * 100;
        const cl = CurveLength_fromCurve(circle);
        expect(Math.abs(cl.length - exact) / exact).toBeLessThan(1e-4);
        // Uniform sampling needs far more entries for the same length error:
        // chord error ~ (2pi/N)^2/24 relative, so 1e-4 needs N >~ 128.
        expect(cl.ts.length).toBeLessThan(200);
        // Tighter tolerance -> more points, better accuracy.
        const fine = CurveLength_fromCurve(circle, { tolerance: 1e-7 });
        expect(fine.ts.length).toBeGreaterThan(cl.ts.length);
        expect(Math.abs(fine.length - exact)).toBeLessThan(
            Math.abs(cl.length - exact),
        );
    });

    test("points cluster where curve bends", () => {
        // Mostly straight, sharp bend near t=0.5: density there exceeds ends.
        const cl = CurveLength_fromCurve(
            (t) => new Vec2(t * 100, Math.exp(-((t - 0.5) ** 2) / 0.001) * 20),
        );
        const near = [...cl.ts].filter((t) => t > 0.4 && t < 0.6).length;
        const far = [...cl.ts].filter((t) => t < 0.2).length;
        expect(near).toBeGreaterThan(far * 2);
        // lengthAt/tAtLength inverse consistency across the table.
        for (const t of [0.1, 0.45, 0.5, 0.55, 0.9]) {
            const l = CurveLength_lengthAt(cl, t);
            expect(CurveLength_tAtLength(cl, l)).toBeCloseTo(t, 3);
        }
        for (let i = 1; i < cl.lengths.length; i++)
            expect(cl.lengths[i]!).toBeGreaterThanOrEqual(cl.lengths[i - 1]!);
    });

    test("non-uniform speed on a straight line", () => {
        // x = t^3: geometrically straight, but lengthAt must still invert.
        const cl = CurveLength_fromCurve((t) => new Vec2(t ** 3 * 100, 0));
        expect(cl.length).toBeCloseTo(100, 6);
        expect(CurveLength_lengthAt(cl, 0.5)).toBeCloseTo(12.5, 2);
        expect(CurveLength_tAtLength(cl, 12.5)).toBeCloseTo(0.5, 3);
        expect(cl.ts.length).toBeGreaterThan(5);
    });

    test("invalid options throw, no NaN table", () => {
        const line = (t: number) => new Vec2(t, 0);
        expect(() => CurveLength_fromCurve(line, { tolerance: 0 })).toThrow();
        expect(() => CurveLength_fromCurve(line, { tolerance: NaN })).toThrow();
        expect(() => CurveLength_fromCurve(line, { minDepth: -1 })).toThrow();
        expect(() =>
            CurveLength_fromCurve(line, { minDepth: 3, maxDepth: 2 }),
        ).toThrow();
        const cl = CurveLength_fromCurve(line, { minDepth: 0, maxDepth: 0 });
        expect([...cl.ts]).toEqual([0, 1]);
        expect(cl.length).toBe(1);
    });
});
