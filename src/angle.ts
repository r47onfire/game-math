/**
 * Branded angle units. A Radians or Degrees is a plain number at runtime -- the
 * brand exists only in the type system, so passing degrees where radians are
 * expected (or a bare number where either is expected) is a compile error
 * instead of a silent wrong rotation. Wrap a bare number with rad() or deg() at
 * the point where its unit is known, and convert with toRad()/toDeg() (aliases
 * deg2rad/rad2deg).
 *
 * Arithmetic on branded values yields a plain number, as with any branded
 * number type: re-wrap the result with rad()/deg() when it is still an angle.
 * Hot internal code may instead cast the plain result back (`x as Radians`) to
 * avoid even an identity call in a loop; the cast is erased at runtime.
 */

import { PI } from "./common";

/** An angle in radians, as a branded number. See the file header. */
export type Radians = number & { readonly __angleType: "rad" };

/** An angle in degrees, as a branded number. See the file header. */
export type Degrees = number & { readonly __angleType: "deg" };

/**
 * An angular velocity in radians per second, as a branded number. Distinct from
 * Radians so an angle cannot be passed where a rate is expected.
 */
export type RadiansPerSecond = number & {
    readonly __angleType: "rad/s";
};

/** Convert an angle from degrees to radians. */
export const deg2rad = (degrees: Degrees): Radians =>
    ((degrees * PI) / 180) as Radians;

/** Convert an angle from radians to degrees. */
export const rad2deg = (radians: Radians): Degrees =>
    ((radians * 180) / PI) as Degrees;
