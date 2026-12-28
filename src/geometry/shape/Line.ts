import { Vec2 } from "../../linearAlgebra";
import { ShapeType, TaggedWithShape } from "./Shape";

/**
 * A line segment from `p1` to `p2`. The constructor stores both endpoints as
 * given (no clone), so mutating them moves the segment.
 */
export class Line implements TaggedWithShape {
    readonly type = ShapeType.LINE;
    constructor(
        public p1: Vec2,
        public p2: Vec2,
    ) {}
}
