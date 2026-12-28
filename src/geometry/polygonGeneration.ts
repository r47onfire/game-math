import { Vec2 } from "../linearAlgebra";
import { cos, sin, TAU } from "../common";
import { Degrees, deg2rad } from "../angle";

/**
 * Vertices of a regular polygon centered on the origin, in order around it.
 *
 * @param radius - Distance from the origin to each vertex.
 * @param sides - Number of vertices.
 * @param startAngle - Angle of the first vertex, in degrees, measured from the
 *   +x axis toward +y (clockwise on a y-down screen). Default 0.
 * @returns `sides` new Vec2s; the closing edge back to the first vertex is
 *   implicit.
 */
export const createRegularPolygon = (
    radius: number,
    sides: number,
    startAngle: Degrees = 0 as Degrees,
): Vec2[] => {
    const start = deg2rad(startAngle);
    let x = radius * cos(start);
    let y = radius * sin(start);
    const angle = TAU / sides;
    const c = cos(angle);
    const s = sin(angle);
    const poly: Vec2[] = [];
    for (let i = 0; i < sides; i++) {
        poly.push(new Vec2(x, y));
        [x, y] = [x * c - y * s, x * s + y * c];
    }
    return poly;
};

/**
 * Star outline points centered on the origin: the origin first, then `sides +
 * 1` points stepping by 360 / sides degrees, alternating between `radius1`
 * (even steps) and `radius2` (odd steps).
 *
 * @param startAngle - Angle of the first stepped point, in degrees, measured
 *   from the +x axis toward +y (clockwise on a y-down screen). Default 0.
 * @returns New Vec2s, starting with a fresh Vec2 at the origin.
 */
export const createStarPolygon = (
    radius1: number,
    radius2: number,
    sides: number,
    startAngle: Degrees = 0 as Degrees,
): Vec2[] => {
    const start = deg2rad(startAngle);
    let x = cos(start);
    let y = sin(start);
    const angle = TAU / sides;
    const c = cos(angle);
    const s = sin(angle);
    const poly: Vec2[] = [new Vec2(0)];
    for (let i = 0; i < sides + 1; i++) {
        const radius = i & 1 ? radius2 : radius1;
        poly.push(new Vec2(x * radius, y * radius));
        [x, y] = [x * c - y * s, x * s + y * c];
    }
    return poly;
};

/**
 * Cog/gear outline points centered on the origin: the origin first, then `sides +
 * 1` points stepping by 360 / sides degrees, with the radius switching between
 * `radius1` and `radius2` every two steps. The start is offset by -1/3 step so
 * a tooth is centered on the +x axis when `startAngle` is 0.
 *
 * @param startAngle - Rotation of the whole cog, in degrees, measured from the
 *   +x axis toward +y (clockwise on a y-down screen). Default 0.
 * @returns New Vec2s, starting with a fresh Vec2 at the origin.
 */
export const createCogPolygon = (
    radius1: number,
    radius2: number,
    sides: number,
    startAngle: Degrees = 0 as Degrees,
): Vec2[] => {
    const angle = TAU / sides;
    // Align startAngle so the cog is horizontal when startAngle is 0
    const start = deg2rad(startAngle) - angle / 3;
    let x = cos(start);
    let y = sin(start);
    const c = cos(angle);
    const s = sin(angle);
    const poly: Vec2[] = [new Vec2(0)];
    for (let i = 0; i < sides + 1; i++) {
        const radius = i & 2 ? radius2 : radius1;
        poly.push(new Vec2(x * radius, y * radius));
        [x, y] = [x * c - y * s, x * s + y * c];
    }
    return poly;
};
