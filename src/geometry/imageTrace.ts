import { last } from "lib0/array";
import { abs, sqrt } from "lib0/math";
import {
    V2_BOTTOM,
    V2_BOTTOM_LEFT,
    V2_BOTTOM_RIGHT,
    V2_LEFT,
    V2_RIGHT,
    V2_TOP,
    V2_TOP_LEFT,
    V2_TOP_RIGHT,
    Vec2,
    Vec2_clone,
    Vec2_distance_squared,
    Vec2_equals,
    Vec2_set,
} from "../linearAlgebra";

/**
 * Trace the boundary of one connected region of a pixel grid by
 * Moore-neighborhood walking (8-connected, so diagonal contact connects).
 *
 * @param width - Grid width in pixels; x ranges over [0, width).
 * @param height - Grid height in pixels; y ranges over [0, height), y-down.
 * @param isInRegion - Membership test for pixel (x, y). Only called with
 *   in-bounds coordinates.
 * @returns The boundary pixels of the region containing the first in-region
 *   pixel in row-major scan order, as new Vec2s of integer pixel coordinates in
 *   walk order; other disconnected regions are ignored. The start pixel is not
 *   repeated at the end (an isolated single pixel is returned twice). Empty if
 *   no pixel is in the region. The result is a pixel staircase, not a smoothed
 *   outline; see simplifyClosed.
 */
export const traceRegion = (
    width: number,
    height: number,
    isInRegion: (x: number, y: number) => boolean,
): Vec2[] => {
    // Directions for clockwise boundary tracing (Moore-neighborhood)
    const directions = [
        V2_RIGHT,
        V2_BOTTOM_RIGHT,
        V2_BOTTOM,
        V2_BOTTOM_LEFT,
        V2_LEFT,
        V2_TOP_LEFT,
        V2_TOP,
        V2_TOP_RIGHT,
    ];

    // Find a starting pixel in the region
    let start: Vec2 | null = null;
    for (let y = 0; y < height && !start; y++) {
        for (let x = 0; x < width && !start; x++) {
            if (isInRegion(x, y)) {
                start = new Vec2(x, y);
                break;
            }
        }
    }
    if (!start) return [];

    const outline: Vec2[] = [];
    const current = Vec2_clone(start);
    let prevDir = 0;

    do {
        outline.push(Vec2_clone(current));
        // Search neighbors clockwise from previous direction - 2
        const dir = (prevDir + 6) % 8;
        for (let i = 0; i < 8; i++) {
            const d = directions[(dir + i) % 8]!;
            const nx = current.x + d.x;
            const ny = current.y + d.y;
            if (
                nx >= 0 &&
                nx < width &&
                ny >= 0 &&
                ny < height &&
                isInRegion(nx, ny)
            ) {
                Vec2_set(current, nx, ny);
                prevDir = (dir + i) % 8;
                break;
            }
        }
    } while (
        current.x !== start.x ||
        current.y !== start.y ||
        outline.length === 1
    );

    return outline;
};

/**
 * Simplify a closed polygon outline with the Ramer-Douglas-Peucker algorithm:
 * points whose perpendicular distance from the simplified outline stays within
 * `epsilon` are dropped.
 *
 * @param points - Outline vertices, with or without a repeated closing point (a
 *   last point within 1e-3 of the first is treated as the closing duplicate and
 *   stripped). Not mutated.
 * @param epsilon - Maximum allowed deviation, in the same units as the points.
 * @returns A new array reusing the input Vec2 objects (not clones), always
 *   closed by appending the first point again at the end (the same Vec2
 *   object). Expects a non-empty outline.
 */
export const simplifyClosed = (points: Vec2[], epsilon: number): Vec2[] => {
    const open = points.slice();
    if (open.length > 1 && Vec2_distance_squared(open[0]!, last(open)) < 1e-6) {
        open.pop();
    }
    const simplified = RDP(open, epsilon);

    simplified.push(simplified[0]!);
    return simplified;
};

// Calculates the perpendicular distance between c and the line formed by a, b
const perpDistance = (c: Vec2, a: Vec2, b: Vec2): number => {
    const A = b.y - a.y;
    const B = a.x - b.x;
    const C = b.x * a.y - a.x * b.y;

    return abs(A * c.x + B * c.y + C) / sqrt(A * A + B * B);
};

// Ramer–Douglas–Peucker algorithm used to simplify the polygons
// TODO: make this in-place?
const RDP = (points: Vec2[], epsilon: number): Vec2[] => {
    if (points.length < 3) return points;

    const start_indx = 0;
    const end_indx = points.length - 1;
    let max_dist = 0;
    let max_indx = 0;

    for (let i = start_indx + 1; i < end_indx; i++) {
        const d = perpDistance(
            points[i]!,
            points[start_indx]!,
            points[end_indx]!,
        );
        if (d > max_dist) {
            max_dist = d;
            max_indx = i;
        }
    }

    if (Vec2_equals(points[0]!, last(points))) {
        points = points.slice(0, -1);
    }

    if (max_dist > epsilon) {
        const l = RDP(points.slice(start_indx, max_indx + 1), epsilon);
        const r = RDP(points.slice(max_indx, end_indx + 1), epsilon);

        return [...l.slice(0, -1), ...r];
    } else {
        return [points[start_indx]!, points[end_indx]!];
    }
};
