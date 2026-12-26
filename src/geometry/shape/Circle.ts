import { V2_ZERO, Vec2 } from "../../linearAlgebra";
import { ShapeType, TaggedWithShape } from "./Shape";

export class Circle implements TaggedWithShape {
    readonly type = ShapeType.CIRCLE;
    constructor(
        public center: Vec2,
        public radius: number,
    ) {}
}

export const Circle_UNIT_DISC = /* @__PURE__ */ new Circle(V2_ZERO, 1);
