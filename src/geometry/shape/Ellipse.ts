import { sqrt } from "lib0/math";
import { atan2, cos, sin } from "../../common";
import {
    Mat2,
    Mat2_eigenvalues,
    Mat2_eigenvectors,
    Mat2_inverse,
    Mat2_mul_Mat2,
    Mat2_transpose,
    Vec2,
} from "../../linearAlgebra";
import { Degrees, deg2rad, rad2deg } from "../../angle";
import { Circle } from "./Circle";
import { ShapeType, TaggedWithShape } from "./Shape";

/**
 * A filled, possibly rotated ellipse. The constructor stores `center` as given
 * (no clone), so mutating that Vec2 moves the ellipse.
 *
 * @param center - Center point.
 * @param radiusX - Semi-axis length along the ellipse's local x axis.
 * @param radiusY - Semi-axis length along the ellipse's local y axis.
 * @param angle - Rotation of the local axes, in degrees. Default 0.
 */
export class Ellipse implements TaggedWithShape {
    readonly type = ShapeType.ELLIPSE;
    /** Angle is in degrees */
    constructor(
        public center: Vec2,
        public radiusX: number,
        public radiusY: number,
        public angle: Degrees = 0 as Degrees,
    ) {}
}

/**
 * Ellipse centered at the origin that the matrix `tr` maps the unit circle
 * onto. `radiusX` is the semi-major axis (radiusX >= radiusY) and `angle` is
 * its direction in degrees. Assumes `tr` is invertible.
 *
 * @returns A new Ellipse with a fresh center Vec2.
 */
export const Ellipse_fromMat2 = (tr: Mat2) => {
    const inv = Mat2_inverse(tr);
    const M = Mat2_mul_Mat2(Mat2_transpose(inv), inv);
    const e = Mat2_eigenvalues(M),
        e1 = e[0],
        e2 = e[1];
    const v = Mat2_eigenvectors(M, e1, e2),
        v1 = v[0],
        v2 = v[1];

    const a = 1 / sqrt(e1),
        b = 1 / sqrt(e2);

    // Make sure we use the semi-major axis for the rotation
    if (a > b) {
        return new Ellipse(new Vec2(), a, b, rad2deg(atan2(-v1.y, v1.x)));
    } else {
        return new Ellipse(new Vec2(), b, a, rad2deg(atan2(-v2.y, v2.x)));
    }
};

/**
 * Matrix mapping the unit circle onto `ellipse` (a Circle maps to a uniform
 * scale by its radius). Translation is not included; the ellipse center is not
 * part of the result.
 *
 * @returns A new Mat2.
 */
export const Ellipse_toMat2 = (ellipse: Ellipse | Circle) => {
    if (ellipse.type === ShapeType.CIRCLE) {
        return new Mat2(ellipse.radius, 0, 0, ellipse.radius);
    }
    const a = deg2rad(ellipse.angle);
    const c = cos(a);
    const s = sin(a);
    return new Mat2(
        c * ellipse.radiusX,
        -s * ellipse.radiusY,
        s * ellipse.radiusX,
        c * ellipse.radiusY,
    );
};
