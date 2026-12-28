import { abs, add, sqrt } from "lib0/math";
import { Degrees } from "../../../angle";
import {
    Vec2,
    Vec2_addScaled_m,
    Vec2_clone,
    Vec2_fromAngle,
    Vec2_lerp,
} from "../../../linearAlgebra";
import { RandomSource } from "../../../random";
import {
    Random_floatBelow,
    Random_indexWeighted,
    Random_intBelow,
} from "../../../random/ops";
import { triangulate } from "../../triangulate";
import { Point } from "../Point";
import { Shape, ShapeClassForType, ShapeType } from "../Shape";
import { Shape_area } from "./area";
import { Shape_transform } from "./transform";

type RandomDispatchTable = {
    [T in ShapeType]: (shape: ShapeClassForType<T>, rng: RandomSource) => Vec2;
};

/**
 * Uniformly distributed random point in the filled `circle`, as a new Vec2.
 * `rng` must return values in [0, 1).
 */
export const Circle_random: RandomDispatchTable[ShapeType.CIRCLE] = (
    circle,
    rng,
) => {
    return Vec2_addScaled_m(
        circle.center,
        Vec2_fromAngle(Random_floatBelow(rng, 360) as Degrees),
        sqrt(rng()) * circle.radius,
        new Vec2(),
    );
};

/**
 * Uniformly distributed random point in the filled (possibly rotated)
 * `ellipse`, as a new Vec2. `rng` must return values in [0, 1).
 */
export const Ellipse_random: RandomDispatchTable[ShapeType.ELLIPSE] = (
    ellipse,
    rng,
) => {
    // Uniform point in the unit disk (sqrt for area uniformity), scaled by
    // the radii and rotated by the ellipse angle.
    const r = sqrt(rng());
    const unit = Vec2_fromAngle(Random_floatBelow(rng, 360) as Degrees);
    const lx = unit.x * r * ellipse.radiusX;
    const ly = unit.y * r * ellipse.radiusY;
    const rot = Vec2_fromAngle(ellipse.angle);
    return new Vec2(
        ellipse.center.x + lx * rot.x - ly * rot.y,
        ellipse.center.y + lx * rot.y + ly * rot.x,
    );
};

/**
 * Uniformly distributed random point on segment `line`, as a new Vec2. `rng`
 * must return values in [0, 1); it is drawn twice (direction choice, then
 * position).
 */
export const Line_random: RandomDispatchTable[ShapeType.LINE] = (line, rng) =>
    rng() < 0.5
        ? Vec2_lerp(line.p1, line.p2, rng())
        : Vec2_lerp(line.p2, line.p1, rng());

/**
 * A clone of `p.pt`. Takes no rng: the result is always the point itself, as a
 * new Vec2.
 */
export const Point_random = (p: Point) => Vec2_clone(p.pt);

const triangle_area = (p1: Vec2, p2: Vec2, p3: Vec2) => {
    const ax = p2.x - p1.x,
        ay = p2.y - p1.y;
    const bx = p3.x - p1.x,
        by = p3.y - p1.y;
    return abs(ax * by - ay * bx) / 2;
};
const triangle_random = (
    p1: Vec2,
    p2: Vec2,
    p3: Vec2,
    r1: number,
    r2: number,
) => {
    // https://math.stackexchange.com/q/18686
    const w1 = 1 - sqrt(r1);
    const w2 = sqrt(r1) * (1 - r2);
    const w3 = r2 * sqrt(r1);
    return new Vec2(
        p1.x * w1 + p2.x * w2 + p3.x * w3,
        p1.y * w1 + p2.y * w2 + p3.y * w3,
    );
};
/**
 * Random point in `polygon`, as a new Vec2: the polygon is triangulated, a
 * triangle is picked with probability proportional to its area, and a uniform
 * point is sampled in it, so the result is uniform over the covered area. `rng`
 * must return values in [0, 1).
 */
export const Polygon_random: RandomDispatchTable[ShapeType.POLYGON] = (
    polygon,
    rng,
) => {
    const pts = polygon.pts;
    const tri = triangulate(pts);
    const weights: number[] = [];
    for (let i = 0; i < tri.length; i += 3) {
        weights.push(
            triangle_area(pts[tri[i]!]!, pts[tri[i + 1]!]!, pts[tri[i + 2]!]!),
        );
    }
    const t = 3 * Random_indexWeighted(rng, weights);
    return triangle_random(
        pts[tri[t]!]!,
        pts[tri[t + 1]!]!,
        pts[tri[t + 2]!]!,
        rng(),
        rng(),
    );
};

/**
 * Uniformly distributed random point in `rect`, as a new Vec2: x in [pos.x,
 * pos.x + width), y in [pos.y, pos.y + height) for an rng returning values in
 * [0, 1).
 */
export const Rect_random: RandomDispatchTable[ShapeType.RECTANGLE] = (
    rect,
    rng,
) =>
    new Vec2(
        rect.pos.x + Random_floatBelow(rng, rect.width),
        rect.pos.y + Random_floatBelow(rng, rect.height),
    );

/**
 * Random point in `compound` in world space (its transform applied), as a new
 * Vec2: a part is picked with probability proportional to its transformed area
 * (uniformly if every part has zero area), then sampled with that part's rule.
 * Overlapping parts are sampled per-part, so overlap regions are denser. An
 * empty compound returns the transform origin. `rng` must return values in [0,
 * 1).
 */
export const Compound_random: RandomDispatchTable[ShapeType.COMPOUND] = (
    compound,
    rng,
) => {
    if (compound.parts.length === 0)
        return new Vec2(compound.transform.e, compound.transform.f);
    const worldParts = compound.parts.map((part) =>
        Shape_transform(part, compound.transform),
    );
    const weights = worldParts.map(Shape_area);
    // All-zero areas (lines/points): pick uniformly.
    const total = weights.reduce(add, 0);
    const index =
        total > 0
            ? Random_indexWeighted(rng, weights)
            : Random_intBelow(rng, worldParts.length);
    return Shape_random(worldParts[index]!, rng);
};

const randomDispatchTable: RandomDispatchTable = {
    [ShapeType.CIRCLE]: Circle_random,
    [ShapeType.ELLIPSE]: Ellipse_random,
    [ShapeType.LINE]: Line_random,
    [ShapeType.POINT]: Point_random,
    [ShapeType.POLYGON]: Polygon_random,
    [ShapeType.RECTANGLE]: Rect_random,
    [ShapeType.COMPOUND]: Compound_random,
};

/**
 * Random point in any shape, dispatched on shape.type, as a new Vec2. `rng`
 * must return values in [0, 1).
 */
export const Shape_random = (shape: Shape, rng: RandomSource) => {
    return randomDispatchTable[shape.type](shape as any, rng);
};
