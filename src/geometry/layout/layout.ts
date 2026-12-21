/**
 * UI layout algorithms (flexbox/grid-lite) over an abstract node tree. The host
 * (e.g. Nova's MenuScreen) supplies callbacks to read children, style, and
 * intrinsic size, and to write back the computed rect; this module owns only
 * the geometry. There is deliberately no absolute positioning: every node's
 * place comes from its parent's layout.
 */

import { ceil, floor, max, min } from "lib0/math";
import { clamp } from "../../misc";

export type LayoutDisplay = "flex" | "grid";
export type FlexDirection = "row" | "column";
export type JustifyContent =
    "start" | "center" | "end" | "space-between" | "space-around";
export type AlignItems = "start" | "center" | "end" | "stretch";

export interface LayoutStyle {
    display?: LayoutDisplay;
    direction?: FlexDirection;
    gap?: number;
    padding?: number;
    justify?: JustifyContent;
    align?: AlignItems;
    /** Share of leftover main-axis space (flex) this child absorbs. */
    flexGrow?: number;
    /** Fixed size, or undefined for intrinsic/flex sizing. */
    width?: number;
    height?: number;
    minWidth?: number;
    minHeight?: number;
    maxWidth?: number;
    maxHeight?: number;
    /** Grid track sizes: numbers are px, strings like "1fr" share leftover. */
    gridColumns?: (number | string)[];
    gridRows?: (number | string)[];
}

export interface LayoutAdapter<T> {
    children(node: T): T[];
    style(node: T): LayoutStyle;
    /** Intrinsic size of a leaf (or shrink-to-fit container). */
    measure(
        node: T,
        availableWidth: number,
        availableHeight: number,
    ): { width: number; height: number };
    setRect(node: T, x: number, y: number, width: number, height: number): void;
}

const clampSize = (v: number, min?: number, max?: number) =>
    clamp(v, min ?? 0, max ?? Infinity);

/** Fr weight of a track, or undefined for a fixed px track. */
function trackFr(track: number | string): number | undefined {
    if (typeof track === "number") return undefined;
    const fr = parseFloat(track);
    return Number.isNaN(fr) ? 1 : max(0, fr);
}

function gridTracks(
    style: LayoutStyle,
    childCount: number,
): { cols: (number | string)[]; rows: (number | string)[] } {
    const cols =
        style.gridColumns && style.gridColumns.length > 0
            ? style.gridColumns
            : ["1fr"];
    const rowCount = ceil(childCount / cols.length);
    const rows = style.gridRows ? style.gridRows.slice() : [];
    // Implicit rows past the explicit list share leftover like "1fr".
    while (rows.length < rowCount) rows.push("1fr");
    return { cols, rows };
}

/**
 * Intrinsic size along one grid axis: fixed tracks at their px size, fr tracks
 * scaled by a common unit big enough that every fr track fits the largest child
 * in it, so laying out at the measured size clips nothing.
 */
function measureGridAxis(
    tracks: (number | string)[],
    content: number[],
    gap: number,
    padding: number,
): number {
    let fixed = gap * (tracks.length - 1) + padding * 2;
    let frTotal = 0;
    let frUnit = 0;
    for (let i = 0; i < tracks.length; i++) {
        const fr = trackFr(tracks[i]!);
        if (fr === undefined) {
            fixed += max(0, tracks[i] as number);
        } else {
            frTotal += fr;
            if (fr > 0) frUnit = max(frUnit, (content[i] ?? 0) / fr);
        }
    }
    return fixed + frUnit * frTotal;
}

/** Intrinsic size of a subtree, from children + style. */
export function measureLayout<T>(
    adapter: LayoutAdapter<T>,
    node: T,
    availableWidth = Infinity,
    availableHeight = Infinity,
): { width: number; height: number } {
    const style = adapter.style(node);
    const children = adapter.children(node);
    const padding = max(0, style.padding ?? 0);
    const gap = max(0, style.gap ?? 0);
    let width: number;
    let height: number;
    if (children.length === 0) {
        const m = adapter.measure(node, availableWidth, availableHeight);
        width = m.width;
        height = m.height;
    } else if ((style.display ?? "flex") === "grid") {
        const { cols, rows } = gridTracks(style, children.length);
        const colContent = new Array<number>(cols.length).fill(0);
        const rowContent = new Array<number>(rows.length).fill(0);
        const availW = max(0, availableWidth - padding * 2);
        const availH = max(0, availableHeight - padding * 2);
        for (let i = 0; i < children.length; i++) {
            const m = measureLayout(adapter, children[i]!, availW, availH);
            const col = i % cols.length;
            const row = floor(i / cols.length);
            colContent[col] = max(colContent[col]!, m.width);
            rowContent[row] = max(rowContent[row]!, m.height);
        }
        width = measureGridAxis(cols, colContent, gap, padding);
        height = measureGridAxis(rows, rowContent, gap, padding);
    } else {
        const row = (style.direction ?? "column") === "row";
        const availW = max(0, availableWidth - padding * 2);
        const availH = max(0, availableHeight - padding * 2);
        let main = padding * 2 + gap * (children.length - 1);
        let cross = 0;
        for (let i = 0; i < children.length; i++) {
            const m = measureLayout(adapter, children[i]!, availW, availH);
            main += row ? m.width : m.height;
            cross = max(cross, row ? m.height : m.width);
        }
        width = row ? main : cross + padding * 2;
        height = row ? cross + padding * 2 : main;
    }
    return {
        width: clampSize(style.width ?? width, style.minWidth, style.maxWidth),
        height: clampSize(
            style.height ?? height,
            style.minHeight,
            style.maxHeight,
        ),
    };
}

/** Lay out the tree rooted at node inside the given rect. */
export function layoutTree<T>(
    adapter: LayoutAdapter<T>,
    node: T,
    x: number,
    y: number,
    width: number,
    height: number,
): void {
    const style = adapter.style(node);
    width = clampSize(width, style.minWidth, style.maxWidth);
    height = clampSize(height, style.minHeight, style.maxHeight);
    adapter.setRect(node, x, y, width, height);
    const children = adapter.children(node);
    if (children.length === 0) return;
    const padding = max(0, style.padding ?? 0);
    const gap = max(0, style.gap ?? 0);
    const innerX = x + padding;
    const innerY = y + padding;
    const innerW = max(0, width - padding * 2);
    const innerH = max(0, height - padding * 2);
    if ((style.display ?? "flex") === "grid") {
        layoutGrid(
            adapter,
            children,
            style,
            innerX,
            innerY,
            innerW,
            innerH,
            gap,
        );
    } else {
        layoutFlex(
            adapter,
            children,
            style,
            innerX,
            innerY,
            innerW,
            innerH,
            gap,
        );
    }
}

function trackSizes(
    tracks: (number | string)[],
    available: number,
    gap: number,
): number[] {
    let fixed = gap * (tracks.length - 1);
    let frTotal = 0;
    for (let i = 0; i < tracks.length; i++) {
        const fr = trackFr(tracks[i]!);
        if (fr === undefined) fixed += max(0, tracks[i] as number);
        else frTotal += fr;
    }
    const leftover = max(0, available - fixed);
    const sizes = new Array<number>(tracks.length);
    for (let i = 0; i < tracks.length; i++) {
        const fr = trackFr(tracks[i]!);
        sizes[i] =
            fr === undefined
                ? max(0, tracks[i] as number)
                : frTotal > 0
                  ? (leftover * fr) / frTotal
                  : 0;
    }
    return sizes;
}

function layoutGrid<T>(
    adapter: LayoutAdapter<T>,
    children: T[],
    style: LayoutStyle,
    x: number,
    y: number,
    width: number,
    height: number,
    gap: number,
) {
    const { cols, rows } = gridTracks(style, children.length);
    const colSizes = trackSizes(cols, width, gap);
    const rowSizes = trackSizes(rows, height, gap);
    const colX = new Array<number>(cols.length);
    const rowY = new Array<number>(rows.length);
    let cursor = x;
    for (let i = 0; i < colSizes.length; i++) {
        colX[i] = cursor;
        cursor += colSizes[i]! + gap;
    }
    cursor = y;
    for (let i = 0; i < rowSizes.length; i++) {
        rowY[i] = cursor;
        cursor += rowSizes[i]! + gap;
    }
    for (let i = 0; i < children.length; i++) {
        const child = children[i]!;
        const s = adapter.style(child);
        const col = i % cols.length;
        const row = floor(i / cols.length);
        // An explicit size wins over filling the cell; otherwise stretch
        // to the cell, clamped by min/max either way.
        const w = clampSize(s.width ?? colSizes[col]!, s.minWidth, s.maxWidth);
        const h = clampSize(
            s.height ?? rowSizes[row]!,
            s.minHeight,
            s.maxHeight,
        );
        layoutTree(adapter, child, colX[col]!, rowY[row]!, w, h);
    }
}

function layoutFlex<T>(
    adapter: LayoutAdapter<T>,
    children: T[],
    style: LayoutStyle,
    x: number,
    y: number,
    width: number,
    height: number,
    gap: number,
) {
    const row = (style.direction ?? "column") === "row";
    const mainAvail = row ? width : height;
    const crossAvail = row ? height : width;
    const n = children.length;
    const mainSizes = new Array<number>(n);
    const crossSizes = new Array<number>(n);
    const grows = new Array<number>(n);
    const maxMains = new Array<number>(n);
    let mainTotal = gap * (n - 1);
    for (let i = 0; i < n; i++) {
        const child = children[i]!;
        // measureLayout already applies explicit width/height and the
        // min/max clamps; re-deriving from the raw style here would undo
        // the clamps and desync the cursor from the rect actually set.
        const m = measureLayout(adapter, child, width, height);
        const s = adapter.style(child);
        mainSizes[i] = row ? m.width : m.height;
        crossSizes[i] = row ? m.height : m.width;
        grows[i] = max(0, s.flexGrow ?? 0);
        maxMains[i] = (row ? s.maxWidth : s.maxHeight) ?? Infinity;
        mainTotal += mainSizes[i]!;
    }
    // Distribute leftover to growers, freezing any that hit their max and
    // redistributing what they could not absorb to the rest.
    let leftover = mainAvail - mainTotal;
    while (leftover > 0) {
        let growTotal = 0;
        for (let i = 0; i < n; i++) {
            if (grows[i]! > 0 && mainSizes[i]! < maxMains[i]!) {
                growTotal += grows[i]!;
            }
        }
        if (growTotal === 0) break;
        let distributed = 0;
        for (let i = 0; i < n; i++) {
            if (grows[i]! === 0 || mainSizes[i]! >= maxMains[i]!) continue;
            const share = (leftover * grows[i]!) / growTotal;
            const grown = min(maxMains[i]!, mainSizes[i]! + share);
            distributed += grown - mainSizes[i]!;
            mainSizes[i] = grown;
        }
        mainTotal += distributed;
        leftover -= distributed;
        if (distributed === 0) break;
    }
    const justify = style.justify ?? "start";
    let mainCursor = row ? x : y;
    let extraGap = 0;
    const free = mainAvail - mainTotal;
    if (justify === "center") mainCursor += free / 2;
    else if (justify === "end") mainCursor += free;
    else if (justify === "space-between" && n > 1 && free > 0) {
        extraGap = free / (n - 1);
    } else if (justify === "space-around" && n > 0) {
        if (free > 0) {
            extraGap = free / n;
            mainCursor += extraGap / 2;
        } else {
            mainCursor += free / 2;
        }
    }
    const align = style.align ?? "stretch";
    for (let i = 0; i < n; i++) {
        const child = children[i]!;
        const s = adapter.style(child);
        let crossSize = crossSizes[i]!;
        let crossCursor = row ? y : x;
        // Stretch fills the cross axis only when the child has no
        // explicit cross size of its own.
        const explicitCross = row ? s.height : s.width;
        if (align === "stretch" && explicitCross === undefined) {
            crossSize = clampSize(
                crossAvail,
                row ? s.minHeight : s.minWidth,
                row ? s.maxHeight : s.maxWidth,
            );
        } else if (align === "center") {
            crossCursor += (crossAvail - crossSize) / 2;
        } else if (align === "end") {
            crossCursor += crossAvail - crossSize;
        }
        if (row) {
            layoutTree(
                adapter,
                child,
                mainCursor,
                crossCursor,
                mainSizes[i]!,
                crossSize,
            );
        } else {
            layoutTree(
                adapter,
                child,
                crossCursor,
                mainCursor,
                crossSize,
                mainSizes[i]!,
            );
        }
        mainCursor += mainSizes[i]! + gap + extraGap;
    }
}
