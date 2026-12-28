import { freeze } from "lib0/object";
import { Vec2 } from "../linearAlgebra";

/**
 * An axis-aligned quad by corner and size: `x`, `y` is one corner (top-left in
 * y-down space) and `w`, `h` its extents. Defaults to the unit quad (0, 0, 1,
 * 1).
 */
export class Quad {
    constructor(
        public x = 0,
        public y = 0,
        public w = 1,
        public h = 1,
    ) {}
}
/**
 * Map `other`, given in `q`'s local unit space, into the parent space `q` sits
 * in: the result's corner is q's corner plus other.x/other.y scaled by q's
 * size, and its size is the componentwise product. Neither input is mutated.
 *
 * @returns A new Quad.
 */
export const Quad_scale = (q: Quad, other: Quad): Quad => {
    return new Quad(
        q.x + q.w * other.x,
        q.y + q.h * other.y,
        q.w * other.w,
        q.h * other.h,
    );
};
/** Corner of `q` as a new Vec2(q.x, q.y). */
export const Quad_pos = (q: Quad) => {
    return new Vec2(q.x, q.y);
};
/** Independent copy of `q` with the same x, y, w, h. */
export const Quad_clone = (q: Quad): Quad => {
    return new Quad(q.x, q.y, q.w, q.h);
};
/** True if `q` and `other` have exactly equal x, y, w and h. */
export const Quad_equals = (q: Quad, other: Quad): boolean => {
    return (
        q.x === other.x && q.y === other.y && q.w === other.w && q.h === other.h
    );
};

/** The unit quad (0, 0, 1, 1). */
export const Quad_UNIT = /* @__PURE__ */ freeze(new Quad());
