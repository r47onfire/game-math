import { abs, max, min, sqrt } from "lib0/math";
import { Vec2, Vec2_addC, Vec2_addScaled_m } from "../../linearAlgebra";
import { ShapeType, TaggedWithShape } from "./Shape";

/**
 * An axis-aligned rectangle. `pos` is the top-left corner in y-down pixel space
 * and `size` extends right and down from it; the constructor stores both Vec2s
 * as given (no clone). `width`/`height` are accessors over size.x/size.y.
 */
export class Rect implements TaggedWithShape {
    readonly type = ShapeType.RECTANGLE;
    // x, y are topleft
    constructor(
        public pos: Vec2,
        public size: Vec2,
    ) {}
    get width() {
        return this.size.x;
    }
    set width(x: number) {
        this.size.x = x;
    }
    get height() {
        return this.size.y;
    }
    set height(y: number) {
        this.size.y = y;
    }
}

/** Center point of `rect`, as a new Vec2. */
export const Rect_center = (rect: Rect) =>
    Vec2_addScaled_m(rect.pos, rect.size, 1 / 2, new Vec2());

/**
 * The four corners of `rect` as new Vec2s, in order: top-left, top-right,
 * bottom-right, bottom-left (y-down).
 */
export const Rect_points = (rect: Rect): [Vec2, Vec2, Vec2, Vec2] => {
    const {
        pos: { x, y },
        width,
        height,
    } = rect;
    return [
        new Vec2(x, y),
        new Vec2(x + width, y),
        new Vec2(x + width, y + height),
        new Vec2(x, y + height),
    ];
};

/** Distance from `p` to `rect`; 0 when `p` is inside or on the border. */
export const Rect_distToPoint = (rect: Rect, p: Vec2) =>
    sqrt(Rect_sdistToPoint(rect, p));

/** Squared distance from `p` to `rect`; 0 when `p` is inside or on the border. */
export const Rect_sdistToPoint = (rect: Rect, p: Vec2): number => {
    const min_ = rect.pos;
    const max_ = Vec2_addC(rect.pos, rect.width, rect.height);
    const dx = max(min_.x - p.x, max(0, p.x - max_.x));
    const dy = max(min_.y - p.y, max(0, p.y - max_.y));
    return dx * dx + dy * dy;
};

/**
 * Smallest axis-aligned Rect spanning opposite corners `p1` and `p2`, in any
 * order. Allocates fresh Vec2s; the inputs are not stored.
 */
export const Rect_fromPoints = (p1: Vec2, p2: Vec2): Rect => {
    return new Rect(
        new Vec2(min(p1.x, p2.x), min(p1.y, p2.y)),
        new Vec2(abs(p2.x - p1.x), abs(p2.y - p1.y)),
    );
};
