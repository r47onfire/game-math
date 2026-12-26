import { Vec2 } from "../../linearAlgebra";
import { ShapeType, TaggedWithShape } from "./Shape";

export class Line implements TaggedWithShape {
    readonly type = ShapeType.LINE;
    constructor(
        public p1: Vec2,
        public p2: Vec2,
    ) {}
}
