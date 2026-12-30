import { abs, ceil, floor, max } from "lib0/math";
import type { Fluid } from "./Fluid";

/**
 * Marching-squares surface over a metaball field (Blinn 1982), after fluidfun's
 * fluid_surface.c (giorgosg/fluidfun, MIT): each particle is a soft blob with a
 * finite-support kernel, liquid is where the summed field exceeds a threshold,
 * cells are cut with marching squares (Lorensen & Cline 1987).
 *
 * Simplification vs fluidfun: one liquid type at a time, no shared exact
 * boundary between liquids (overlapping types each draw their own surface), and
 * the whole particle bounding box is gridded instead of strips/blocks. Buffers
 * are reused across builds; counts say how much is live.
 *
 * Vertices carry attribute values (dye channels): the same kernel weights that
 * build the field also accumulate each particle's attributes, and a vertex gets
 * the field-weighted average at its position (crossings interpolate the corner
 * values), so GPU interpolation across a triangle gives the color/opacity
 * gradient a per-particle mesh would.
 */
export class FluidSurface {
    /** Triangle vertices, 6 numbers per triangle (x,y pairs). */
    triangles = new Float64Array(0);
    /** Live triangles in the triangles buffer from the last build. */
    triangleCount = 0;
    /**
     * Per-vertex attribute values, attributeChannels per vertex, in the same
     * vertex order as {@link triangles} (3 vertices per triangle).
     */
    triangleAttributes = new Float64Array(0);
    /** Channels per vertex in the attribute buffers (fluid attributeCount). */
    attributeChannels = 0;
    /** Outline loop points, x,y pairs, loops back to back. */
    outlinePoints = new Float64Array(0);
    /** Per-point attribute values, attributeChannels per outline point. */
    outlineAttributes = new Float64Array(0);
    /** Live points in {@link outlinePoints} (loops duplicate closing point). */
    outlinePointCount = 0;
    /** Start point-index of each outline loop; loop is closed implicitly. */
    outlineLoopStarts = new Uint32Array(0);
    /** Live outline loops in the outline buffers from the last build. */
    outlineLoopCount = 0;
    #field = new Float64Array(0);
    // Kernel-weighted attribute sums per grid corner, channels interleaved.
    #attrField = new Float64Array(0);
    // Outline segments as endpoint coordinate quads, stitched into loops,
    // with endpoint attributes in #segmentAttributes (2 endpoints x channels).
    #segments = new Float64Array(0);
    #segmentAttributes = new Float64Array(0);
    #segmentCount = 0;

    /**
     * Rebuild triangles/outline for one fluid type, using that type's
     * metaballRadius as the blob radius (default fluid.radius, the
     * collision/separation radius -- the two are independent). cellSize is grid
     * pitch in pixels (default metaball radius / 2); threshold is the field
     * level counted as liquid (default 0.5). Returns this.
     */
    build<T>(
        fluid: Fluid<T>,
        type = 0,
        cellSize = (fluid.types[type]?.metaballRadius ?? fluid.radius) / 2,
        threshold = 0.5,
    ): this {
        this.triangleCount = 0;
        this.outlineLoopCount = 0;
        this.outlinePointCount = 0;
        this.#segmentCount = 0;
        const channels = fluid.attributes.length;
        this.attributeChannels = channels;
        const R = fluid.types[type]?.metaballRadius ?? fluid.radius;
        if (!(R > 0) || !(cellSize > 0)) return this;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < fluid.count; i++) {
            if (fluid.typeId[i] !== type) continue;
            const x = fluid.posX[i]!;
            const y = fluid.posY[i]!;
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
        }
        if (minX === Infinity) return this;
        const x0 = floor((minX - R) / cellSize) * cellSize;
        const y0 = floor((minY - R) / cellSize) * cellSize;
        const cols = ceil((maxX + R - x0) / cellSize) + 1;
        const rows = ceil((maxY + R - y0) / cellSize) + 1;
        if (this.#field.length < cols * rows) {
            this.#field = new Float64Array(cols * rows);
        }
        const field = this.#field;
        field.fill(0, 0, cols * rows);
        if (this.#attrField.length < cols * rows * channels) {
            this.#attrField = new Float64Array(cols * rows * channels);
        }
        const attrField = this.#attrField;
        attrField.fill(0, 0, cols * rows * channels);
        // Splat each particle's kernel onto nearby corners.
        const reach = ceil(R / cellSize);
        const invR2 = 1 / R / R;
        for (let i = 0; i < fluid.count; i++) {
            if (fluid.typeId[i] !== type) continue;
            const px = fluid.posX[i]!;
            const py = fluid.posY[i]!;
            const cx = floor((px - x0) / cellSize);
            const cy = floor((py - y0) / cellSize);
            for (let gy = cy - reach; gy <= cy + reach; gy++) {
                if (gy < 0 || gy >= rows) continue;
                const dy = y0 + gy * cellSize - py;
                for (let gx = cx - reach; gx <= cx + reach; gx++) {
                    if (gx < 0 || gx >= cols) continue;
                    const dx = x0 + gx * cellSize - px;
                    const d2 = (dx * dx + dy * dy) * invR2;
                    if (d2 < 1) {
                        const k = 1 - d2;
                        const w = k * k;
                        const corner = gy * cols + gx;
                        field[corner]! += w;
                        for (let c = 0; c < channels; c++) {
                            attrField[corner * channels + c]! +=
                                w * fluid.attributes[c]![i]!;
                        }
                    }
                }
            }
        }
        // Marching squares. Corner order: 0=TL 1=TR 2=BR 3=BL (y down).
        // For each cell, walk the boundary collecting inside corners and
        // edge crossings in order; that polygon is the liquid part of the
        // cell (saddle cells get one polygon, a fine approximation), fan-
        // triangulated. Crossings in boundary order also pair up into
        // outline segments.
        const polyX = new Float64Array(8);
        const polyY = new Float64Array(8);
        const crossX = new Float64Array(4);
        const crossY = new Float64Array(4);
        const cornerX = new Float64Array(4);
        const cornerY = new Float64Array(4);
        const cornerF = new Float64Array(4);
        const cornerIn = new Uint8Array(4);
        // Attribute values for polygon vertices / crossings, channels each.
        const polyAttr = new Float64Array(8 * max(1, channels));
        const crossAttr = new Float64Array(4 * max(1, channels));
        const cornerAttr = new Float64Array(4 * max(1, channels));
        // Field-weighted average attribute at a grid corner.
        const cornerAttribute = (
            gx: number,
            gy: number,
            out: Float64Array,
            outOffset: number,
        ) => {
            const corner = gy * cols + gx;
            const f = field[corner]!;
            for (let c = 0; c < channels; c++) {
                out[outOffset + c] =
                    f > 0 ? attrField[corner * channels + c]! / f : 0;
            }
        };
        for (let gy = 0; gy + 1 < rows; gy++) {
            for (let gx = 0; gx + 1 < cols; gx++) {
                const f0 = field[gy * cols + gx]!;
                const f1 = field[gy * cols + gx + 1]!;
                const f2 = field[(gy + 1) * cols + gx + 1]!;
                const f3 = field[(gy + 1) * cols + gx]!;
                const in0 = f0 > threshold;
                const in1 = f1 > threshold;
                const in2 = f2 > threshold;
                const in3 = f3 > threshold;
                if (in0 === in1 && in1 === in2 && in2 === in3) {
                    if (!in0) continue;
                    const x = x0 + gx * cellSize;
                    const y = y0 + gy * cellSize;
                    cornerAttribute(gx, gy, cornerAttr, 0);
                    cornerAttribute(gx + 1, gy, cornerAttr, channels);
                    cornerAttribute(gx + 1, gy + 1, cornerAttr, 2 * channels);
                    cornerAttribute(gx, gy + 1, cornerAttr, 3 * channels);
                    this.#pushTriangle(
                        x,
                        y,
                        x + cellSize,
                        y,
                        x + cellSize,
                        y + cellSize,
                        cornerAttr,
                        0,
                        channels,
                        2 * channels,
                        channels,
                    );
                    this.#pushTriangle(
                        x,
                        y,
                        x + cellSize,
                        y + cellSize,
                        x,
                        y + cellSize,
                        cornerAttr,
                        0,
                        2 * channels,
                        3 * channels,
                        channels,
                    );
                    continue;
                }
                const x = x0 + gx * cellSize;
                const y = y0 + gy * cellSize;
                const c = cellSize;
                // Edge crossings: top(0-1), right(1-2), bottom(3-2), left(0-3)
                let nCross = 0;
                let nPoly = 0;
                cornerX[0] = x;
                cornerX[1] = x + c;
                cornerX[2] = x + c;
                cornerX[3] = x;
                cornerY[0] = y;
                cornerY[1] = y;
                cornerY[2] = y + c;
                cornerY[3] = y + c;
                cornerF[0] = f0;
                cornerF[1] = f1;
                cornerF[2] = f2;
                cornerF[3] = f3;
                cornerIn[0] = in0 ? 1 : 0;
                cornerIn[1] = in1 ? 1 : 0;
                cornerIn[2] = in2 ? 1 : 0;
                cornerIn[3] = in3 ? 1 : 0;
                cornerAttribute(gx, gy, cornerAttr, 0);
                cornerAttribute(gx + 1, gy, cornerAttr, channels);
                cornerAttribute(gx + 1, gy + 1, cornerAttr, 2 * channels);
                cornerAttribute(gx, gy + 1, cornerAttr, 3 * channels);
                for (let e = 0; e < 4; e++) {
                    const a = e;
                    const b = (e + 1) % 4;
                    if (cornerIn[a]) {
                        polyX[nPoly] = cornerX[a]!;
                        polyY[nPoly] = cornerY[a]!;
                        for (let c = 0; c < channels; c++) {
                            polyAttr[nPoly * channels + c] =
                                cornerAttr[a * channels + c]!;
                        }
                        nPoly++;
                    }
                    if (cornerIn[a] !== cornerIn[b]) {
                        const t =
                            (threshold - cornerF[a]!) /
                            (cornerF[b]! - cornerF[a]!);
                        const px =
                            cornerX[a]! + (cornerX[b]! - cornerX[a]!) * t;
                        const py =
                            cornerY[a]! + (cornerY[b]! - cornerY[a]!) * t;
                        polyX[nPoly] = px;
                        polyY[nPoly] = py;
                        for (let c = 0; c < channels; c++) {
                            const value =
                                cornerAttr[a * channels + c]! +
                                (cornerAttr[b * channels + c]! -
                                    cornerAttr[a * channels + c]!) *
                                    t;
                            polyAttr[nPoly * channels + c] = value;
                            crossAttr[nCross * channels + c] = value;
                        }
                        nPoly++;
                        crossX[nCross] = px;
                        crossY[nCross] = py;
                        nCross++;
                    }
                }
                for (let k = 1; k + 1 < nPoly; k++) {
                    this.#pushTriangle(
                        polyX[0]!,
                        polyY[0]!,
                        polyX[k]!,
                        polyY[k]!,
                        polyX[k + 1]!,
                        polyY[k + 1]!,
                        polyAttr,
                        0,
                        k * channels,
                        (k + 1) * channels,
                        channels,
                    );
                }
                for (let k = 0; k + 1 < nCross; k += 2) {
                    this.#pushSegment(
                        crossX[k]!,
                        crossY[k]!,
                        crossX[k + 1]!,
                        crossY[k + 1]!,
                        crossAttr,
                        k * channels,
                        (k + 1) * channels,
                        channels,
                    );
                }
            }
        }
        this.#stitchOutlines(cellSize);
        return this;
    }

    #pushTriangle(
        ax: number,
        ay: number,
        bx: number,
        by: number,
        cx: number,
        cy: number,
        attr: Float64Array,
        attrA: number,
        attrB: number,
        attrC: number,
        channels: number,
    ) {
        const need = (this.triangleCount + 1) * 6;
        if (this.triangles.length < need) {
            const grown = new Float64Array(
                max(1024, this.triangles.length * 2),
            );
            grown.set(this.triangles);
            this.triangles = grown;
        }
        const needAttr = (this.triangleCount + 1) * 3 * channels;
        if (this.triangleAttributes.length < needAttr) {
            const grown = new Float64Array(
                max(1024, this.triangleAttributes.length * 2),
            );
            grown.set(this.triangleAttributes);
            this.triangleAttributes = grown;
        }
        const o = this.triangleCount * 6;
        this.triangles[o] = ax;
        this.triangles[o + 1] = ay;
        this.triangles[o + 2] = bx;
        this.triangles[o + 3] = by;
        this.triangles[o + 4] = cx;
        this.triangles[o + 5] = cy;
        const ao = this.triangleCount * 3 * channels;
        for (let c = 0; c < channels; c++) {
            this.triangleAttributes[ao + c] = attr[attrA + c]!;
            this.triangleAttributes[ao + channels + c] = attr[attrB + c]!;
            this.triangleAttributes[ao + 2 * channels + c] = attr[attrC + c]!;
        }
        this.triangleCount++;
    }

    #pushSegment(
        ax: number,
        ay: number,
        bx: number,
        by: number,
        attr: Float64Array,
        attrA: number,
        attrB: number,
        channels: number,
    ) {
        const need = (this.#segmentCount + 1) * 4;
        if (this.#segments.length < need) {
            const grown = new Float64Array(
                max(1024, this.#segments.length * 2),
            );
            grown.set(this.#segments);
            this.#segments = grown;
        }
        const needAttr = (this.#segmentCount + 1) * 2 * channels;
        if (this.#segmentAttributes.length < needAttr) {
            const grown = new Float64Array(
                max(1024, this.#segmentAttributes.length * 2),
            );
            grown.set(this.#segmentAttributes);
            this.#segmentAttributes = grown;
        }
        const o = this.#segmentCount * 4;
        this.#segments[o] = ax;
        this.#segments[o + 1] = ay;
        this.#segments[o + 2] = bx;
        this.#segments[o + 3] = by;
        const ao = this.#segmentCount * 2 * channels;
        for (let c = 0; c < channels; c++) {
            this.#segmentAttributes[ao + c] = attr[attrA + c]!;
            this.#segmentAttributes[ao + channels + c] = attr[attrB + c]!;
        }
        this.#segmentCount++;
    }

    /** Join outline segments into closed loops by matching endpoints. */
    #stitchOutlines(cellSize: number) {
        const n = this.#segmentCount;
        if (n === 0) return;
        // Map quantized endpoint -> segment indices touching it.
        const byPoint = new Map<string, number[]>();
        const key = (x: number, y: number) =>
            `${Math.round(x / (cellSize * 1e-4))},${Math.round(y / (cellSize * 1e-4))}`;
        for (let s = 0; s < n; s++) {
            const o = s * 4;
            for (let e = 0; e < 2; e++) {
                const k = key(
                    this.#segments[o + e * 2]!,
                    this.#segments[o + e * 2 + 1]!,
                );
                let list = byPoint.get(k);
                if (!list) {
                    list = [];
                    byPoint.set(k, list);
                }
                list.push(s);
            }
        }
        const channels = this.attributeChannels;
        const used = new Uint8Array(n);
        let pointCount = 0;
        // segment/endpoint identify which segment endpoint's attributes
        // this outline point carries.
        const pushPoint = (
            x: number,
            y: number,
            segment: number,
            endpoint: number,
        ) => {
            const need = (pointCount + 1) * 2;
            if (this.outlinePoints.length < need) {
                const grown = new Float64Array(
                    max(1024, this.outlinePoints.length * 2),
                );
                grown.set(this.outlinePoints);
                this.outlinePoints = grown;
            }
            const needAttr = (pointCount + 1) * channels;
            if (this.outlineAttributes.length < needAttr) {
                const grown = new Float64Array(
                    max(1024, this.outlineAttributes.length * 2),
                );
                grown.set(this.outlineAttributes);
                this.outlineAttributes = grown;
            }
            this.outlinePoints[pointCount * 2] = x;
            this.outlinePoints[pointCount * 2 + 1] = y;
            const ao = (segment * 2 + endpoint) * channels;
            for (let c = 0; c < channels; c++) {
                this.outlineAttributes[pointCount * channels + c] =
                    this.#segmentAttributes[ao + c]!;
            }
            pointCount++;
        };
        for (let s = 0; s < n; s++) {
            if (used[s]) continue;
            if (this.outlineLoopStarts.length <= this.outlineLoopCount) {
                const grown = new Uint32Array(
                    max(16, this.outlineLoopStarts.length * 2),
                );
                grown.set(this.outlineLoopStarts);
                this.outlineLoopStarts = grown;
            }
            this.outlineLoopStarts[this.outlineLoopCount++] = pointCount;
            let current = s;
            let startX = this.#segments[s * 4]!;
            let startY = this.#segments[s * 4 + 1]!;
            let endX = this.#segments[s * 4 + 2]!;
            let endY = this.#segments[s * 4 + 3]!;
            let endEndpoint = 1;
            pushPoint(startX, startY, s, 0);
            for (;;) {
                used[current] = 1;
                pushPoint(endX, endY, current, endEndpoint);
                if (
                    abs(endX - startX) < cellSize * 1e-3 &&
                    abs(endY - startY) < cellSize * 1e-3
                ) {
                    break;
                }
                const candidates = byPoint.get(key(endX, endY));
                let next = -1;
                if (candidates) {
                    for (let ci = 0; ci < candidates.length; ci++) {
                        if (!used[candidates[ci]!]) {
                            next = candidates[ci]!;
                            break;
                        }
                    }
                }
                if (next < 0) break;
                current = next;
                const o = current * 4;
                const ax = this.#segments[o]!;
                const ay = this.#segments[o + 1]!;
                const bx = this.#segments[o + 2]!;
                const by = this.#segments[o + 3]!;
                if (
                    abs(ax - endX) < cellSize * 1e-3 &&
                    abs(ay - endY) < cellSize * 1e-3
                ) {
                    endX = bx;
                    endY = by;
                    endEndpoint = 1;
                } else {
                    endX = ax;
                    endY = ay;
                    endEndpoint = 0;
                }
            }
        }
        // Loops end where they started (closing point duplicated).
        this.outlinePointCount = pointCount;
    }
}
