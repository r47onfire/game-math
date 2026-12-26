import { Vec2 } from "../../linearAlgebra";
import { ShapeType, TaggedWithShape } from "./Shape";

export class Point implements TaggedWithShape {
    readonly type = ShapeType.POINT;
    constructor(public pt: Vec2) {}
}
