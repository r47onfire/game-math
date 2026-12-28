# linearAlgebra

| Function | Description |
|----------|-------------|
| [Mat2_mul_Mat2](mat2-mul-mat2.md) | New Mat2: the matrix product m * other. |
| [Mat2_transformPoint](mat2-transform-point.md) | New Vec2: m applied to point (m * point). |
| [Mat2_inverse](mat2-inverse.md) | New Mat2: the inverse of m (a singular m gives Infinity/NaN entries). |
| [Mat2_transpose](mat2-transpose.md) | New Mat2: the transpose of m. |
| [Mat2_eigenvalues](mat2-eigenvalues.md) | The eigenvalues of m as [larger, smaller]; the discriminant is clamped at 0,
so a matrix with complex eigenvalues yields its real part twice. |
| [Mat2_eigenvectors](mat2-eigenvectors.md) | Unnormalized eigenvectors [v1, v2] for eigenvalues e1 and e2 of m (as from
Mat2_eigenvalues); for a diagonal m these are the frozen V2_RIGHT/V2_DOWN
axis vectors, in eigenvalue order. |
| [Mat2_det](mat2-det.md) | Determinant of m. |
| [Mat2_trace](mat2-trace.md) | Trace of m (a + d). |
| [Mat2_fromRotation](mat2-from-rotation.md) | New Mat2 with entries [[cos, sin], [-sin, cos]] for the given angle in
radians. |
| [Mat2_fromScale](mat2-from-scale.md) | New Mat2: the diagonal scale matrix diag(x, y). |
| [Mat23_from_Mat2](mat23-from-mat2.md) | New Mat23 holding m's a, b, c, d components with zero translation (note this
transposes m's linear part, since Mat23 stores rows as (a, c) and (b, d)). |
| [Mat23_to_Mat2](mat23-to-mat2.md) | New Mat2 holding m's a, b, c, d components, dropping the translation (the
transpose of m's linear part; see Mat23_from_Mat2). |
| [Mat23_fromTranslation](mat23-from-translation.md) | New Mat23: translation by t, with identity linear part. |
| [Mat23_fromRotation](mat23-from-rotation.md) | New Mat23: rotation by the given angle in radians, with no translation. |
| [Mat23_fromScale](mat23-from-scale.md) | New Mat23: scale by (s.x, s.y), with no translation. |
| [Mat23_fromSkew](mat23-from-skew.md) | New Mat23: skew by angles s.x and s.y in radians (entries tan(s.x) and
tan(s.y)), with no translation; the components are plain numbers because Vec2
components cannot carry the Radians brand. Note Mat23_skewSelf takes degrees
instead. |
| [Mat23_clone](mat23-clone.md) | New Mat23 with the same components as m. |
| [Mat23_copyFrom](mat23-copy-from.md) | Copies m's components into self, mutating self (and carrying over m's cached
inverse, if any); returns self. |
| [Mat23_setIdentity](mat23-set-identity.md) | Resets m to the identity in place; returns m. |
| [Mat23_setTRS](mat23-set-trs.md) | Sets m in place to translation (x, y), then rotation by angle degrees, then
scale (sx, sy) -- i.e. T * R * S. Returns the given matrix. |
| [Mat23_mul_Mat23](mat23-mul-mat23.md) | New Mat23: the product m * other, so transforming a point applies other
first, then m. |
| [Mat23_translateSelfV](mat23-translate-self-v.md) | Translates m in place by t in m's local (pre-transform) coordinates: m = m *
T(t). Returns m. |
| [Mat23_translateSelf](mat23-translate-self.md) | Translates m in place by (x, y) in m's local (pre-transform) coordinates: m =
m * T(x, y). Returns m. |
| [Mat23_rotateSelf](mat23-rotate-self.md) | Rotates m in place by degrees in m's local coordinates: m = m * R(degrees).
Returns m. |
| [Mat23_scaleSelfV](mat23-scale-self-v.md) | Scales m in place by (s.x, s.y) in m's local coordinates: m = m * S(s).
Returns m. |
| [Mat23_scaleSelf](mat23-scale-self.md) | Scales m in place by (x, y) in m's local coordinates: m = m * S(x, y).
Returns m. |
| [Mat23_skewSelfV](mat23-skew-self-v.md) | Skews m in place by angles s.x and s.y in degrees, in m's local coordinates:
m = m * Skew(s). Returns m. |
| [Mat23_skewSelf](mat23-skew-self.md) | Skews m in place by angles x and y in degrees, in m's local coordinates: m =
m * Skew(x, y). Returns m. |
| [Mat23_mul_Mat23_i](mat23-mul-mat23-i.md) | Multiplies m by other in place: m = m * other (other applies to points
first). Returns m. |
| [Mat23_transform_Vec2](mat23-transform-vec2.md) | New Vec2: point p transformed by m, including translation. |
| [Mat23_transformPointV_m](mat23-transform-point-v-m.md) | Transforms point p by m (including translation) into out, mutating out;
returns out. |
| [Mat23_transformVectorV_m](mat23-transform-vector-v-m.md) | Transforms direction v by m's linear part only (no translation) into out,
mutating out; returns out. |
| [Mat23_transformPoint_m](mat23-transform-point-m.md) | Transforms point (x, y) by m (including translation) into out, mutating out;
returns out. |
| [Mat23_transformVector_m](mat23-transform-vector-m.md) | Transforms direction (x, y) by m's linear part only (no translation) into
out, mutating out; returns out. |
| [Mat23_det](mat23-det.md) | Determinant of m's linear part (a * d - b * c). |
| [Mat23_inverse](mat23-inverse.md) | The inverse of m, cached per matrix: repeat calls return the same object
until a mutating Mat23_*Self/setIdentity/mul_i call discards the cache
(writing m's fields directly do not). A singular m gives Infinity/NaN
entries. |
| [Mat23_getTranslation](mat23-get-translation.md) | New Vec2: m's translation (e, f). |
| [Mat23_getRotation](mat23-get-rotation.md) | Result is in **degrees** |
| [Mat23_getScale](mat23-get-scale.md) | New Vec2: the scale extracted from m's linear part (the y scale carries the
sign of the determinant); (0, 0) if m is singular. |
| [Mat23_getSkew](mat23-get-skew.md) | New Vec2: the skew extracted from m's linear part, in degrees (plain Vec2
components, which cannot carry the Degrees brand), reported on one axis with
the other 0; (0, 0) for a zero linear part. |
| [Mat3_fromMat2](mat3-from-mat2.md) | New Mat3 embedding m in the top-left 2x2 block, with m33 = 1 and the rest 0. |
| [Mat3_toMat2](mat3-to-mat2.md) | New Mat2 from the top-left 2x2 block of m. |
| [Mat3_mul_Mat3](mat3-mul-mat3.md) | New Mat3: the matrix product m * other. |
| [Mat3_det](mat3-det.md) | Determinant of m. |
| [Mat3_rotate_i](mat3-rotate-i.md) | Rotates the first two rows of m in place (premultiplying the top-left 2x2
block by [[cos, sin], [-sin, cos]]); angle in radians. Returns m. |
| [Mat3_scale_i](mat3-scale-i.md) | Scales the first row of m by x and the second row by y, in place; returns m. |
| [Mat3_inverse](mat3-inverse.md) | New Mat3: the inverse of m (a singular m gives Infinity/NaN entries). |
| [Mat3_transpose](mat3-transpose.md) | New Mat3: the transpose of m. |
| [Mat4_from_Mat23](mat4-from-mat23.md) | New Mat4 embedding the 2D affine transform m, with z left as identity. |
| [Mat4_translateXY](mat4-translate-xy.md) | New Mat4: translation by (p.x, p.y, 0). |
| [Mat4_translateXYZ](mat4-translate-xyz.md) | New Mat4: translation by (p.x, p.y, p.z). |
| [Mat4_scale](mat4-scale.md) | New Mat4: scale by (s.x, s.y, 1). |
| [Mat4_scale3](mat4-scale3.md) | New Mat4: scale by (s.x, s.y, s.z). |
| [Mat4_rotateX](mat4-rotate-x.md) | New Mat4: rotation about the x axis by a degrees. |
| [Mat4_rotateY](mat4-rotate-y.md) | New Mat4: rotation about the y axis by a degrees. |
| [Mat4_rotateZ](mat4-rotate-z.md) | New Mat4: rotation about the z axis by a degrees. |
| [Mat4_perspective](mat4-perspective.md) | New Mat4: perspective projection for the frustum bounded by
left/right/top/bottom at the near plane, with near/far clip distances and
focus scaling the x/y projection. |
| [Mat4_translate_i](mat4-translate-i.md) | Translates m in place by (p.x, p.y, 0) in m's local coordinates: m = m *
T(p). Returns m. |
| [Mat4_scale_i](mat4-scale-i.md) | Scales m in place by (p.x, p.y, 1) in m's local coordinates: m = m * S(p).
Returns m. |
| [Mat4_rotateX_i](mat4-rotate-x-i.md) | Rotates m about the x axis by a degrees in place, in m's local coordinates: m
= m * Rx(a), matching Mat4_rotateX. Returns m. |
| [Mat4_mul_Mat4](mat4-mul-mat4.md) | New Mat4: the matrix product m * other (other applies to points first). |
| [Mat4_mul_Vec2](mat4-mul-vec2.md) | New Vec2: point p transformed by m's x/y rows, including translation; z and w
are ignored. |
| [Mat4_getTranslation](mat4-get-translation.md) | New Vec2: m's x/y translation. |
| [Mat4_getScale](mat4-get-scale.md) | New Vec2: the 2D scale extracted from m's upper-left 2x2 block (the y scale
carries the sign of its determinant); (0, 0) if that block is zero. |
| [Mat4_getRotation](mat4-get-rotation.md) | Result is in **degrees** |
| [Mat4_getSkew](mat4-get-skew.md) | New Vec2: the skew extracted from m's upper-left 2x2 block, in radians (plain
Vec2 components, which cannot carry the Radians brand; note Mat23_getSkew
reports degrees), reported on one axis with the other 0; (0, 0) if that block
is zero. |
| [Mat4_invert](mat4-invert.md) | New Mat4: the inverse of m (a singular m gives Infinity/NaN entries). |
| [Mat4_clone](mat4-clone.md) | New Mat4 with a copy of m's entries. |
| [Quat_fromAxisAngle](quat-from-axis-angle.md) | New Quat: rotation by angle degrees about axis (axis is normalized
internally). |
| [Quat_toMat4](quat-to-mat4.md) | New Mat4: the rotation matrix for q, assuming q is a unit quaternion. |
| [Quat_add](quat-add.md) | New Quat: q + other, componentwise. |
| [Quat_sub](quat-sub.md) | New Quat: q - other, componentwise. |
| [Quat_mul](quat-mul.md) | New Quat: the Hamilton product q * other (composing rotations, other applies
first). |
| [Quat_div](quat-div.md) | New Quat: q * inverse(other). |
| [Quat_sMul](quat-s-mul.md) | New Quat: q scaled by scalar. |
| [Quat_sDiv](quat-s-div.md) | New Quat: q divided by scalar. |
| [Quat_length_squared](quat-length-squared.md) | Squared length of q. |
| [Quat_length](quat-length.md) | Length (magnitude) of q. |
| [Quat_unit](quat-unit.md) | New Quat: q normalized to unit length (no zero guard, so the zero quaternion
gives NaN components). |
| [Quat_conjugate](quat-conjugate.md) | New Quat: the conjugate (-x, -y, -z, w) of q. |
| [Quat_inverse](quat-inverse.md) | New Quat: the inverse of q, conjugate divided by squared length. |
| [Quat_equals](quat-equals.md) | Whether q and other have exactly equal components. |
| [Quat_sphericalLerp](quat-spherical-lerp.md) | New Quat: spherical interpolation (slerp) from q to other by fraction t;
near-parallel inputs fall back to their midpoint average, and identical or
opposite inputs give a clone of q. |
| [Quat_rotate](quat-rotate.md) | New Vec3: point p rotated by q, assuming q is a unit quaternion. |
| [Quat_clone](quat-clone.md) | New Quat with the same components as q. |
| [Vec2_set](vec2-set.md) | Set the X and Y of this vector |
| [Vec2_fromAngle](vec2-from-angle.md) | Angle is in degrees |
| [Vec2_fromArray](vec2-from-array.md) | New Vec2 from a [x, y] pair. |
| [Vec2_toAxis](vec2-to-axis.md) | Closest orthogonal direction: LEFT, RIGHT, UP, or DOWN |
| [Vec2_clone](vec2-clone.md) | Clone the vector |
| [Vec2_copy](vec2-copy.md) | Copies v into out, mutating out; returns out. |
| [Vec2_add](vec2-add.md) | Returns the sum with another vector. |
| [Vec2_addC](vec2-add-c.md) | New Vec2: a + (x, y), componentwise. |
| [Vec2_addScaled_m](vec2-add-scaled-m.md) | Writes v + other * s into out, mutating out; returns out. |
| [Vec2_addComponents_m](vec2-add-components-m.md) | Calculates the sum of the vectors |
| [Vec2_add_m](vec2-add-m.md) | Calculates the sum of the vectors |
| [Vec2_sub](vec2-sub.md) | Returns the difference with another vector. |
| [Vec2_subC](vec2-sub-c.md) | New Vec2: a - (x, y), componentwise. |
| [Vec2_subC_m](vec2-sub-c-m.md) | Calculates the difference of the vectors |
| [Vec2_sub_m](vec2-sub-m.md) | Calculates the difference of the vectors |
| [Vec2_scale](vec2-scale.md) | Scale by another vector. |
| [Vec2_scale_sv](vec2-scale-sv.md) | Scale both components by the same number. |
| [Vec2_scale_sv_m](vec2-scale-sv-m.md) | Calculates the scale of the vector |
| [Vec2_scaleC_m](vec2-scale-c-m.md) | Calculates the scale of the vector |
| [Vec2_scale_m](vec2-scale-m.md) | Calculates the scale of the vector |
| [Vec2_invScale](vec2-inv-scale.md) | Scale by the inverse of another vector. |
| [Vec2_invScale_sv](vec2-inv-scale-sv.md) | Scale by the inverse of a number. |
| [Vec2_distance](vec2-distance.md) | Get distance between another vector |
| [Vec2_distance_squared](vec2-distance-squared.md) | Calculates the squared distance between the vectors |
| [Vec2_length](vec2-length.md) | Calculates the length of the vector |
| [Vec2_length_squared](vec2-length-squared.md) | Calculates the squared length of the vector |
| [Vec2_unit](vec2-unit.md) | Get the unit vector (length of 1). |
| [Vec2_unit_m](vec2-unit-m.md) | Writes the unit vector of v into out, mutating out; a zero v writes (0, 0).
Returns out. |
| [Vec2_unit_i](vec2-unit-i.md) | Normalizes v in place to unit length (a zero vector stays zero); returns v. |
| [Vec2_normal](vec2-normal.md) | Get the perpendicular vector. |
| [Vec2_normal_m](vec2-normal-m.md) | Writes the perpendicular (v.y, -v.x) into out, mutating out; returns out. |
| [Vec2_reflect](vec2-reflect.md) | Get the reflection of a vector with a normal. |
| [Vec2_project](vec2-project.md) | Get the projection of a vector onto another vector. |
| [Vec2_reject](vec2-reject.md) | Get the rejection of a vector onto another vector. |
| [Vec2_rotate_v](vec2-rotate-v.md) | New Vec2: v rotated by other, treating both as complex numbers (v * other);
if other is a unit vector this rotates v by other's angle. |
| [Vec2_rotate_a](vec2-rotate-a.md) | Angle is in degrees |
| [Vec2_rotate_v_m](vec2-rotate-v-m.md) | Calculates the rotated vector |
| [Vec2_rotate_a_m](vec2-rotate-a-m.md) | Calculates the rotated vector |
| [Vec2_invRotate_v](vec2-inv-rotate-v.md) | New Vec2: v rotated by the conjugate of other (the inverse rotation when
other is a unit vector). |
| [Vec2_invRotate_a](vec2-inv-rotate-a.md) | New Vec2: v rotated by -degrees (angle in degrees). |
| [Vec2_invRotate_v_m](vec2-inv-rotate-v-m.md) | Calculates the inverse rotated vector |
| [Vec2_dot](vec2-dot.md) | Get the dot product with another vector. |
| [Vec2_cross](vec2-cross.md) | Get the cross product between 2 vectors. |
| [Vec2_angle](vec2-angle.md) | Get the angle of the vector in **degrees**. |
| [Vec2_angle_r](vec2-angle-r.md) | Calculates the angle represented by the vector in radians |
| [Vec2_angleBetween](vec2-angle-between.md) | Calculates the angle between the vectors in degrees |
| [Vec2_lerp](vec2-lerp.md) | Linear interpolate to a destination vector (for positions). |
| [Vec2_lerp_m](vec2-lerp-m.md) | Linear interpolate src and dst by t |
| [Vec2_spherical_lerp](vec2-spherical-lerp.md) | Spherical linear interpolate to a destination vector (for rotations). |
| [Vec2_spherical_lerp_m](vec2-spherical-lerp-m.md) | Spherical interpolate src and dst by t |
| [Vec2_isZero](vec2-is-zero.md) | If the vector (x, y) is zero. |
| [Vec2_toFixed](vec2-to-fixed.md) | To n precision floating point. |
| [Vec2_transform_Mat4](vec2-transform-mat4.md) | Multiply by a Mat4. |
| [Vec2_equals](vec2-equals.md) | See if one vector is equal to another. |
| [Vec3_dot](vec3-dot.md) | Dot product of v and other. |
| [Vec3_add](vec3-add.md) | New Vec3: v + other, componentwise. |
| [Vec3_sub](vec3-sub.md) | New Vec3: v - other, componentwise. |
| [Vec3_cross](vec3-cross.md) | New Vec3: the cross product v x other. |
| [Vec3_toAxis](vec3-to-axis.md) | The frozen axis constant (V3_LEFT/RIGHT/UP/DOWN/FORWARD/BACK) closest to v's
direction; ties prefer x, then y, so the zero vector gives V3_RIGHT. |
| [Vec3_mul_sv](vec3-mul-sv.md) | New Vec3: v scaled by scalar. |
| [Vec3_div_sv](vec3-div-sv.md) | New Vec3: v divided by scalar. |
| [Vec3_length_squared](vec3-length-squared.md) | Squared length of v. |
| [Vec3_length](vec3-length.md) | Length (magnitude) of v. |
| [Vec3_unit](vec3-unit.md) | New Vec3: v normalized to unit length (no zero guard, so the zero vector
gives NaN components). |
| [Matrix_isScalar](matrix-is-scalar.md) | Whether m is 1x1. |
| [Matrix_toScalar](matrix-to-scalar.md) | The single entry of a 1x1 matrix; throws if m is not 1x1. |
| [Matrix_asColumn](matrix-as-column.md) | M as a column vector: a row vector is transposed in place and a column vector
is returned as-is (either way the same object); throws for a matrix that is
neither. |
| [Matrix_equals](matrix-equals.md) | Whether m and other have the same dimensions and equal entries. |
| [Matrix_resize_i](matrix-resize-i.md) | Resizes m to rows x cols in place, entries keep their flat row-major
positions and the backing array only ever grows (freshly allocated space is
zero). Throws if either dimension is below 1. Returns m. |
| [Matrix_fill_i](matrix-fill-i.md) | Sets every entry of m to value, in place; returns m. |
| [Matrix_smear_i](matrix-smear-i.md) | Resizes m in place to rows x cols (null keeps the current dimension), filling
entries past the old end with m's previous last entry; returns m. |
| [Matrix_setScalar_i](matrix-set-scalar-i.md) | Resizes m to 1x1 in place and sets its entry to value; returns m. |
| [Matrix_fromScalar](matrix-from-scalar.md) | New 1x1 Matrix holding x. |
| [Matrix_fromVector](matrix-from-vector.md) | New column Matrix (x.length x 1) holding the entries of x. |
| [Matrix_from2DList](matrix-from2d-list.md) | New Matrix from a list of rows; short rows are zero-padded to the longest
row's length. |
| [Matrix_copyFrom](matrix-copy-from.md) | Copies from's dimensions and entries into m, mutating m; returns m. |
| [Matrix_put](matrix-put.md) | Sets m[row][col] to data; throws if row or col is past the matrix bounds. |
| [Matrix_get](matrix-get.md) | Returns m[row][col]; throws if row or col is past the matrix bounds. |
| [Matrix_cut](matrix-cut.md) | Copies the clipboard-sized block of source whose top-left corner is (top,
left) into clipboard, mutating clipboard; throws if that block does not fit
in source. |
| [Matrix_paste](matrix-paste.md) | Copies clipboard into target with its top-left corner at (top, left),
mutating target; throws if clipboard does not fit there. |
| [Matrix_clone](matrix-clone.md) | New Matrix with the same dimensions and entries as m. |
| [Matrix_applyUnary](matrix-apply-unary.md) | Replaces each entry of m with op(entry, row, col), in place; returns m. |
| [Matrix_applyBinary](matrix-apply-binary.md) | Replaces each entry of m with op(m entry, right entry, row, col), in place; a
1x1 operand is first smeared to the other's size (mutating it). Returns m. |
| [Matrix_applyMulti](matrix-apply-multi.md) | Replaces each entry of m with op(m entry, args, row, col), where args holds
the matching entries of rest, in place; 1x1 operands are first smeared to the
common size (mutating them), and argArray, if given, is reused as the args
scratch. Returns m. |
| [Matrix_mul_Matrix](matrix-mul-matrix.md) | New Matrix: the matrix product left * right; throws on a dimension mismatch. |
| [Matrix_transpose_i](matrix-transpose-i.md) | Transposes m in place and returns the same object. |
| [Matrix_dump](matrix-dump.md) | M as tab-separated rows joined by newlines, for debugging. |
| [solveLinear](solve-linear.md) | Solve A x = rhs for dense row-major A (n x n) into out, by Gaussian
elimination with partial pivoting. A and rhs are mutated (scratch). Returns
false if singular. Shared by SparseMatrix and physics joints. |
| [solveLinearSmall](solve-linear-small.md) | Solve A x = rhs for n <= 3 via Cramer's rule into out; false if singular.
Straight-line arithmetic beats Gaussian elimination's loops and pivot search
at this size; use solveLinear for anything larger. A and rhs are
_not_ mutated (unlike solveLinear). |