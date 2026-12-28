import { Vec2 } from "../../linearAlgebra";
import { ShapeType, TaggedWithShape } from "./Shape";

/**
 * A single point shape. The constructor stores `pt` as given (no clone), so
 * mutating that Vec2 moves the point.
 */
export class Point implements TaggedWithShape {
    readonly type = ShapeType.POINT;
    constructor(public pt: Vec2) {}
}
