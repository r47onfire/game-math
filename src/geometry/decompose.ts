import { Vec2 } from "../linearAlgebra";
import { triangulate } from "./triangulate";
import { isConvex } from "./utils";

/**
 * Decompose a (possibly concave) polygon into convex pieces, as arrays of
 * vertex indices into `pts`. Hertel-Mehlhorn: triangulate, then greedily merge
 * adjacent pieces across a diagonal whenever the union stays convex. Produces
 * far fewer, larger pieces than the raw triangulation, which is what collision
 * wants (drawing wants the triangles). Not optimal, but within 4x of optimal
 * piece count.
 */
export const decomposeConvex = (pts: Vec2[]): number[][] => {
    if (pts.length < 3 || isConvex(pts)) {
        const all: number[] = [];
        for (let i = 0; i < pts.length; i++) all.push(i);
        return [all];
    }
    const indices = triangulate(pts);
    const pieces: number[][] = [];
    for (let i = 0; i < indices.length; i += 3) {
        pieces.push([indices[i]!, indices[i + 1]!, indices[i + 2]!]);
    }
    let merged = true;
    while (merged) {
        merged = false;
        outer: for (let i = 0; i < pieces.length; i++) {
            for (let j = i + 1; j < pieces.length; j++) {
                const union = tryMerge(pts, pieces[i]!, pieces[j]!);
                if (union) {
                    pieces[i] = union;
                    pieces.splice(j, 1);
                    merged = true;
                    break outer;
                }
            }
        }
    }
    return pieces;
};

/**
 * If pieces a and b share a diagonal (an edge present in both, in opposite
 * directions) and their union is convex, return the union's vertex loop.
 */
const tryMerge = (
    pts: Vec2[],
    a: number[],
    b: number[],
): number[] | undefined => {
    for (let i = 0; i < a.length; i++) {
        const u = a[i]!;
        const v = a[(i + 1) % a.length]!;
        // Find edge v->u in b.
        for (let j = 0; j < b.length; j++) {
            if (b[j] !== v || b[(j + 1) % b.length] !== u) continue;
            // Union loop: a from v around to u, then b from u around to v,
            // dropping the shared diagonal's endpoints once each.
            const union: number[] = [];
            for (let k = 0; k < a.length; k++) {
                union.push(a[(i + 1 + k) % a.length]!);
            }
            for (let k = 1; k < b.length - 1; k++) {
                union.push(b[(j + 1 + k) % b.length]!);
            }
            const unionPts: Vec2[] = [];
            for (let k = 0; k < union.length; k++) {
                unionPts.push(pts[union[k]!]!);
            }
            return isConvex(unionPts) ? union : undefined;
        }
    }
    return undefined;
};
