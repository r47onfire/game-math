import { Circle } from "./Circle";
import { CompoundShape } from "./CompoundShape";
import { Ellipse } from "./Ellipse";
import { Line } from "./Line";
import { Point } from "./Point";
import { Polygon } from "./Polygon";
import { Rect } from "./Rect";

/** Common tag carried by every shape class; `type` selects the dispatch row. */
export interface TaggedWithShape {
    readonly type: ShapeType;
}

/** Discriminant for the shape union; one value per shape class. */
export const enum ShapeType {
    CIRCLE,
    ELLIPSE,
    LINE,
    POINT,
    POLYGON,
    RECTANGLE,
    COMPOUND,
}

/**
 * Maps a ShapeType to its shape class, e.g. ShapeClassForType<ShapeType.CIRCLE>
 * is Circle.
 */
export type ShapeClassForType<T extends ShapeType> = {
    [ShapeType.CIRCLE]: Circle;
    [ShapeType.ELLIPSE]: Ellipse;
    [ShapeType.LINE]: Line;
    [ShapeType.POINT]: Point;
    [ShapeType.POLYGON]: Polygon;
    [ShapeType.RECTANGLE]: Rect;
    [ShapeType.COMPOUND]: CompoundShape;
}[T];

/**
 * Shapes are mutable and constructors do not clone their inputs: a shape shares
 * the Vec2s/array it was given. That keeps construction and scratch-shape reuse
 * allocation-free, at the cost of ownership being the caller's problem -- do
 * not mutate a Vec2 after handing it to a shape unless you mean to move the
 * shape, and use Shape_clone for a deep copy. Anything caching derived data
 * from a shape (triangulation, convex decomposition, area, mass) typically
 * cannot see in-place mutation.
 */
export type Shape = ShapeClassForType<ShapeType>;
