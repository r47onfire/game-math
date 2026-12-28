import { freeze } from "lib0/object";
import { V2_ZERO, Vec2 } from "../../linearAlgebra";
import { ShapeType, TaggedWithShape } from "./Shape";

/**
 * A filled circle. The constructor stores `center` as given (no clone), so
 * mutating that Vec2 moves the circle.
 *
 * @param center - Center point.
 * @param radius - Radius, in the same units as the coordinates.
 */
export class Circle implements TaggedWithShape {
    readonly type = ShapeType.CIRCLE;
    constructor(
        public center: Vec2,
        public radius: number,
    ) {}
}

/** Shared unit circle at the origin. */
export const Circle_UNIT_DISC = /* @__PURE__ */ freeze(new Circle(V2_ZERO, 1));
