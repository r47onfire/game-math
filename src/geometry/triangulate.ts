import { last } from "lib0/array";
import { Vec2 } from "../linearAlgebra";
import { orient } from "./utils";
import { swap } from "../dsa/sort";

/** True if the angle is oriented counter clockwise */
const isOrientedCcw = (a: Vec2, b: Vec2, c: Vec2) => orient(a, b, c) > 0;

/** True if the polygon is oriented counter clockwise */
const isOrientedCcwPolygon = (polygon: Vec2[]) => {
    let total = 0;
    let prev = last(polygon);
    for (let i = 0; i < polygon.length; i++) {
        const p = polygon[i]!;
        total += (p.x - prev.x) * (p.y + prev.y);
        prev = p;
    }
    return total < 0;
};

/** True if a and b are on the same side of the line c->d */
const onSameSide = (a: Vec2, b: Vec2, c: Vec2, d: Vec2) => {
    const px = d.x - c.x,
        py = d.y - c.y;
    // return det(p, a-c) * det(p, b-c) >= 0
    const l = px * (a.y - c.y) - py * (a.x - c.x);
    const m = px * (b.y - c.y) - py * (b.x - c.x);
    return l * m >= 0;
};

/** True if p is contained in the triangle abc */
const pointInTriangle = (p: Vec2, a: Vec2, b: Vec2, c: Vec2) => {
    return (
        onSameSide(p, a, b, c) &&
        onSameSide(p, b, a, c) &&
        onSameSide(p, c, a, b)
    );
};

/** True if any vertex in the list `vertices' is in the triangle abc. */
const someInTriangle = (
    vertices: Vec2[],
    concaveIndices: Set<number>,
    a: Vec2,
    b: Vec2,
    c: Vec2,
) => {
    for (const i of concaveIndices) {
        const p = vertices[i]!;
        if (p !== a && p !== b && p !== c && pointInTriangle(p, a, b, c)) {
            return true;
        }
    }

    return false;
};

const isEar = (
    a: Vec2,
    b: Vec2,
    c: Vec2,
    vertices: Vec2[],
    concaveIndices: Set<number>,
) => {
    return (
        isOrientedCcw(a, b, c) &&
        !someInTriangle(vertices, concaveIndices, a, b, c)
    );
};

// Scratch work arrays, reused across calls (triangulate does not recurse).
const scratchNextIdx: number[] = [];
const scratchPrevIdx: number[] = [];
const scratchConcave = new Set<number>();

/**
 * Returns the indices of the polygon decomposition into triangles. result is
 * always a multiple of 3 length. triangles many not necessarily be the same
 * winding. Pass `out` to reuse an array instead of allocating a new one (it is
 * cleared first); the returned array is `out` when given.
 */
export const triangulate = (pts: Vec2[], out: number[] = []): number[] => {
    const len = pts.length;
    out.length = 0;

    if (len < 3) return out;
    if (len === 3) {
        out.push(0, 1, 2);
        return out;
    }

    let nextIdx = scratchNextIdx;
    let prevIdx = scratchPrevIdx;
    nextIdx.length = len;
    prevIdx.length = len;
    for (let i = 0; i < len; i++) {
        nextIdx[i] = i + 1;
        prevIdx[i] = i - 1;
    }
    nextIdx[(prevIdx[0] = len - 1)] = 0;

    if (!isOrientedCcwPolygon(pts)) {
        const temp = prevIdx;
        prevIdx = nextIdx;
        nextIdx = temp;
    }

    const triangles = out;
    const concaveIndices = scratchConcave;
    concaveIndices.clear();
    const updateVertexConvexity = (i: number) => {
        const prev = prevIdx[i]!;
        const next = nextIdx[i]!;
        if (!isOrientedCcw(pts[prev]!, pts[i]!, pts[next]!))
            concaveIndices.add(i);
        else concaveIndices.delete(i);
    };
    for (let i = 0; i < pts.length; i++) updateVertexConvexity(i);

    let nVertices = pts.length,
        current = 0,
        skipped = 0,
        next,
        prev;
    while (nVertices > 3) {
        next = nextIdx[current]!;
        prev = prevIdx[current]!;
        const a = pts[prev]!;
        const b = pts[current]!;
        const c = pts[next]!;
        if (isEar(a, b, c, pts, concaveIndices)) {
            triangles.push(prev, current, next);
            nextIdx[prev] = next;
            prevIdx[next] = prev;
            concaveIndices.delete(current);
            updateVertexConvexity(prev);
            updateVertexConvexity(next);
            nVertices--;
            skipped = 0;
        } else if (++skipped > nVertices) {
            // give up
            triangles.length = 0;
            return triangles;
        }
        current = next;
    }
    next = nextIdx[current]!;
    prev = prevIdx[current]!;
    triangles.push(prev, current, next);

    return triangles;
};

/**
 * Fix triangle winding in place: `indices` is a flat triangle list (three
 * indices into `pts` per triangle, as triangulate returns), and for each
 * triangle that is not counterclockwise in math orientation (orient > 0, which
 * appears clockwise on a y-down screen) the second and third indices are
 * swapped. `pts` is only read; `indices` is mutated and nothing is returned. A
 * trailing partial triple is not handled.
 */
export const ensureCounterclockwiseWindingIndicesInplace = (
    pts: Vec2[],
    indices: number[],
) => {
    for (let i = 0; i < indices.length; i += 3) {
        if (
            !isOrientedCcw(
                pts[indices[i]!]!,
                pts[indices[i + 1]!]!,
                pts[indices[i + 2]!]!,
            )
        ) {
            swap(indices, i + 1, i + 2);
        }
    }
};
