# physics/joints

| Class | Description |
|-------|-------------|
| [ConstraintRow](constraint-row.md) | Constraint math, following Erin Catto's Box2D formulations. The canonical
references are his GDC talks: "Iterative Dynamics with Temporal Coherence"
(GDC 2005, https://box2d.org/files/ErinCatto_IterativeDynamics_GDC2005.pdf)
and "Modeling and Solving Constraints"
(https://box2d.org/files/ErinCatto_ModelingAndSolvingConstraints_GDC2009.pdf).

Every joint (and contact) is a set of scalar position constraints
C(positions) = 0: a hinge says the anchor points coincide, a distance joint
says |pB - pA| = length, a limit says angle <= upper. Differentiating C with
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

One scalar constraint row. J is (ax, ay, aAngular, bx, by, bAngular). |
| [Motor](motor.md) | A motor: a constraint row driving a relative velocity (angular for a hinge,
along-axis for a slider) toward `value`, with the accumulated impulse clamped
to +/- maxImpulse. Mutate fields at will between steps. |
| [JointCoordinate](joint-coordinate.md) | A joint's scalar coordinate (hinge angle, slider translation, rope length)
and its Jacobian with respect to bodyA/bodyB velocities. Coupled joints
combine two joints' coordinates. |
| [Joint](joint.md) | Base class for joints. A specialized joint only defines its constraint rows
(Jacobian, bias, clamp, activation) in j(); the velocity and position
iteration bodies live here. See ConstraintRow for the math. |
| [DistanceJoint](distance-joint.md) | Keeps two anchor points at a fixed distance (rigid rod or spring). |
| [PrismaticJoint](prismatic-joint.md) | Slider: relative angle fixed, translation along one axis free. Rows:
perpendicular point, angle, motor (clamped, along axis), limit (one-sided,
along axis, active only at a limit). |
| [RevoluteJoint](revolute-joint.md) | Hinge: anchor points coincide, bodies rotate freely. Rows: point x, point y,
motor (clamped angular), limit (one-sided angular, active only at a limit). |
| [RopeJoint](rope-joint.md) | Like a distance joint, but only pulls when stretched past maxLength. |
| [WeldJoint](weld-joint.md) | Rigidly fixes two bodies together: point x, point y, and angle rows. |
| [CoupledJoint](coupled-joint.md) | Higher-order joint: couples scalar coordinates of other joints, measured
relative to those joints' own bodies -- so a gear pair on a rotating carrier
(planetary gears) behaves correctly. Revolute+revolute = gears,
revolute+prismatic = rack-and-pinion, prismatic+prismatic = hydraulics, three
prismatics with one [1,1,1] row = hydraulic tee, rope+rope one-sided =
pulley. Referenced joints still do their own constraining; add all joints to
the world. |