# game-math

Math/geometry library for games (Nova/Aelith, Kaplay-derived in places). Any
part of this library is liable to end up in very hot code -- per-frame,
per-entity, per-vertex loops -- so write everything as if it were.

## Hot-code rules

- No allocation in loops. One allocation per call (the result) is fine; one
  allocation per loop iteration is not.
- Use the non-allocating out-param versions where they exist (`Vec2_add_m`,
  `Shape_transform(shape, tr, out)`, `Shape_bbox(shape, out)`, ...). Don't add
  out-params unnecessarily, but when a function is called in a loop and
  allocates, that is the fix.
- Reuse temp/scratch variables for intermediate values instead of allocating:
  module-level scratch vectors/arrays for internal loops, a single reused `temp`
  shape when transforming compound parts.
- Index loops over arrays (`for (let i = 0; i < xs.length; i++)`), never for-of:
  it allocates an iterator. Same for spread of arrays, and closure-taking array
  methods (`map`, `filter`, `find`, `some`, `forEach`) in anything loop-shaped
  -- they allocate a closure per call.
- Avoid `Math.hypot` (variadic, slow); use `sqrt(x*x + y*y)`.

## Temp-reuse aliasing (the bug family to watch for)

Reusing a temp is only safe if nothing kept across iterations references its
internals. Before reusing, check what the callee returns:

- Results that reference the temp's vertices/fields (support points, closest
  points, manifold points, `rect.pos`, `point.pt`) must be copied into an owned
  value before the next iteration mutates the temp.
- Consuming scalars/booleans immediately is safe.
- Returning a reference into caller-owned input is also a hazard: a result the
  caller keeps must not alias a scratch or an input field that later code
  mutates. When in doubt, clone the one result value.

## Conventions

- One major class per file.
- Prefer classes with no methods and external functions that take the object as
  their first parameter over instance methods (that way, a dead-code eliminator
  can delete the operations that are not used).
- Prefer arrow functions (`() => {}`) over `function` functions, unless `this`
  or `new.target` or other similar magic things are needed.
- ASCII only in text (`->`, `--`).
- No documenting unimplemented/TODO behavior as if it existed.
- Clarity over performance in structure, but the hot-code rules above are not
  optional polish -- they are the clarity/performance tradeoff this library has
  already made.
- Tests: `bun run test` (not `bun test`; package.json passes a few flags).
  Format: `bun fmt`.
