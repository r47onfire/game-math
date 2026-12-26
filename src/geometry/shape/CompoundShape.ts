import { Mat23 } from "../../linearAlgebra";
import { Shape, ShapeType, TaggedWithShape } from "./Shape";

/**
 * Several shapes acting as one body, like Box2D's multiple fixtures per body.
 * Parts are in local coordinates; {@link transform} places the whole compound in
 * the world. One compound is one body for physics purposes, and the components
 * always union together.
 */
export class CompoundShape implements TaggedWithShape {
    readonly type = ShapeType.COMPOUND;
    constructor(
        public parts: Shape[],
        public transform: Mat23 = new Mat23(),
    ) {}
}
