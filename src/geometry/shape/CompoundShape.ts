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
    parts: Shape[];
    transform: Mat23;
    constructor(parts: Shape[], transform: Mat23 = new Mat23()) {
        this.parts = parts;
        this.transform = transform;
    }
}
