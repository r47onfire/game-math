# Classes

## physics/joints

### `ConstraintRow`
Constraint math, following Erin Catto's Box2D formulations. The canonical
references are his GDC talks: "Iterative Dynamics with Temporal Coherence"
(GDC 2005, https://box2d.org/files/ErinCatto_IterativeDynamics_GDC2005.pdf)
and "Modeling and Solving Constraints"
(https://box2d.org/files/ErinCatto_ModelingAndSolvingConstraints_GDC2009.pdf).

Every joint (and contact) is a set of scalar position constraints
C(positions) = 0: a hinge says the anchor points coincide, a distance joint
says |pB - pA| = length, a limit says angle &lt;= upper. Differentiating C with
respect to time gives the velocity constraint

    Cdot = J . v + bias = 0

Where v is the stacked body velocities (velA, omegaA, velB, omegaB) and J,
the Jacobian, is the row of coefficients picked out by that derivative
(Erin's recipe: write C, differentiate, isolate v, read off J). The bias term
covers explicit time dependence -- a motor's target speed is a bias.

The solver finds an impulse magnitude lambda (the Lagrange multiplier) such
that applying impulse lambda * J^T through the inverse masses makes Cdot
zero:

    lambda = -(J M^-1 J^T)^-1 (J . v + bias)

J M^-1 J^T is the row's effective mass (inverted). Applying lambda * J^T is
the only direction that changes Cdot without doing work against the
constraint, which is why constraint forces point along J^T.

Everything else is clamping and activation on lambda: a limit row is only
active at the limit and its accumulated impulse is clamped one-sided, so it
can push but not pull; a rope likewise; a motor is a row whose bias is the
target speed and whose impulse is clamped symmetrically by its max
force/torque. Soft constraints give the row a stiffness in hertz and a
damping ratio (see ConstraintRow.hertz).

Rows are solved sequentially (projected Gauss-Seidel / sequential impulses)
once per substep, warm-started from last step's accumulated impulse. Rows
that converge too slowly sequentially -- point coincidence with a long lever
arm, where the x and y rows fight through the angular terms -- are solved as
a coupled group, with the small matrix K = J M^-1 J^T inverted directly.

One scalar constraint row. J is (ax, ay, aAngular, bx, by, bAngular).
```ts
constructor(group: number): ConstraintRow
```
**Properties:**
- `a: Vec2` — Jacobian linear coefficients for bodyA.
- `aAngular: number` — Jacobian angular coefficient for bodyA.
- `b: Vec2` — Jacobian linear coefficients for bodyB.
- `bAngular: number` — Jacobian angular coefficient for bodyB.
- `extra: Vec2[]` — Extra bodies beyond bodyA/bodyB (coupled joints), parallel to
Joint.extraBodies.
- `extraAngular: number[]` — Jacobian angular coefficients for extra bodies, parallel to extra.
- `bias: number` — Velocity bias term: the row drives J.v + bias to 0.
- `hertz: number` — Soft-constraint stiffness (Box2D v3 style): the row is a spring-damper
with this frequency/damping, solved in substeps. 0 hertz is a rigid row
(motors). Rigid joints default to 60Hz, damping ratio 2: stiff enough
that anchor error is sub-pixel under load, soft enough to stay stable at
4 substeps.
- `dampingRatio: number` — Soft-constraint damping ratio.
- `massCoeff: number` — Soft coefficients derived in prepare from hertz/dampingRatio/substep.
- `impulseCoeff: number` — Soft coefficient derived in prepare from hertz/dampingRatio/substep
length.
- `biasCoeff: number` — Soft coefficient derived in prepare from hertz/dampingRatio/substep
length.
- `minImpulse: number` — Clamp range for the accumulated impulse.
- `maxImpulse: number` — Upper clamp for the accumulated impulse (minImpulse is the lower clamp).
- `impulse: number` — Accumulated impulse, warm-started from the previous step.
- `error: number` — Position error C, refreshed by j for the position solver.
- `active: boolean` — Whether the row participates in the current substep.
- `mass: number` — Effective mass, computed by the solver in prepare.
- `group: number`
