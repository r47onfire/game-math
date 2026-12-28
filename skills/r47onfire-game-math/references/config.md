# Configuration

## CircuitOptions

Options for AnalogCircuit.

### Properties

#### gmin

Leakage conductance from every node to ground.

**Type:** `number`

#### maxIterations

Newton iteration cap for nonlinear components.

**Type:** `number`

#### theta

Theta-method damping for reactive companions. 0.5 is pure trapezoidal
(accurate, rings on discontinuities); 1 is backward Euler (L-stable,
dissipative). Parasitic ESR alone cannot damp numerical ringing when dt >>
ESR*C, hence this knob.

**Type:** `number`

## BoundaryOptions

Per-cell overrides for IBUF/OBUF/IOBUF; unset fields take the DigitalCircuit
defaults.

### Properties

#### threshold

Switching threshold, volts.

**Type:** `number`

#### hysteresis

Hysteresis band, total width in volts.

**Type:** `number`

#### outputResistance

Drive output resistance, ohms.

**Type:** `number`

#### inputConductance

IBUF input conductance to ground, mhos.

**Type:** `number`

#### net

Name for the digital net.

**Type:** `string`

## DFlipFlopOptions

Options for DFlipFlop: clock/d nets plus optional enable, reset, initial
value, and output name.

### Properties

#### clock

Clock net; Q captures D on its rising edge.

**Type:** `PropertyKey`

**Required:** yes

#### d

Data input net.

**Type:** `PropertyKey`

**Required:** yes

#### enable

Enable net; capture only while high. Unset means always enabled.

**Type:** `PropertyKey`

#### reset

Asynchronous reset net; while high, Q is 0 and QN is 1.

**Type:** `PropertyKey`

#### initial

Initial Q value (truthy is 1).

**Type:** `number`

#### output

Name for the Q output net.

**Type:** `string`

## GateOptions

Options shared by logic gates: input inversion bubbles, delay, and output net
name.

### Properties

#### invert

Per-pin inversion bubbles, by input index.

**Type:** `readonly boolean[]`

#### delay

Delay in settle() ticks before an output change appears. 0 (default) is
combinational within the same settle.

**Type:** `number`

#### output

Name for the output net.

**Type:** `PropertyKey`

## DigitalCircuitOptions

Options for DigitalCircuit: boundary-cell defaults and the settle iteration
cap.

### Properties

#### vdd

Logic-high voltage driven by OBUF/IOBUF.

**Type:** `number`

#### threshold

IBUF switching threshold.

**Type:** `number`

#### hysteresis

IBUF hysteresis band, total width in volts.

**Type:** `number`

#### outputResistance

OBUF/IOBUF output resistance, ohms.

**Type:** `number`

#### inputConductance

IBUF input conductance to ground, mhos.

**Type:** `number`

#### maxSettleIterations

Dirty-queue iteration cap per settle(). Exceeding it means there are
combinational loops; settle() returns false and combinationalLoopDetected
is set instead of hanging.

**Type:** `number`

## BodyOptions

Options for Body: placement, velocity, mass properties, material, and user
data.

### Properties

#### isStatic

Static bodies ignore gravity/forces and have infinite mass, but still
move at their set velocity.

**Type:** `boolean`

#### pos

World position of the body origin (its center of mass).

**Type:** `Vec2`

#### angle

Initial angle.

**Type:** `Radians`

#### velocity

Initial value.

**Type:** `Vec2`

#### angularVelocity

Initial angular velocity.

**Type:** `RadiansPerSecond`

#### mass

If specified, overrides density.

**Type:** `number`

#### inertia

Moment of inertia; overrides the bounding-box approximation.

**Type:** `number`

#### density

Mass per unit area (px^2); ignored when mass is given.

**Type:** `number`

#### friction

Friction coefficient.

**Type:** `number`

#### restitution

Restitution (bounciness).

**Type:** `number`

#### linearDamping

Linear velocity damping rate, 1/s.

**Type:** `number`

#### angularDamping

Angular velocity damping rate, 1/s.

**Type:** `number`

#### gravityScale

Multiplier on world gravity for this body.

**Type:** `number`

#### fixedRotation

True gives infinite rotational inertia (invInertia is 0).

**Type:** `boolean`

#### sensor

Sensors report contacts but produce no response.

**Type:** `boolean`

#### userData

Arbitrary user data (e.g. the Nova GameObj).

**Type:** `T`

## WorldOptions

Options for World: gravity, broadphases, solver tuning, and sleeping.

### Properties

#### gravity

**Type:** `Vec2`

#### dynamicBroadphase

Broadphase for dynamic bodies. BVHTree is recommended for most
things. Dynamic bodies pair among themselves through this one.

**Type:** `BroadphaseAlgorithm<Body<T>>`

**Required:** yes

#### staticBroadphase

Broadphase for kinematic/static bodies, since two static or kinematic
bodies can never collide. Keeping them separate (kaplayjs/kaplay#1191,
Box2D V3's dynamic/static trees) means static geometry never churns the
dynamic structure.

**Type:** `BroadphaseAlgorithm<Body<T>>`

**Required:** yes

#### shouldCollide

Global collision filtering; return false to veto the pair. Called during
broadphase pair iteration, so keep it cheap. If omitted, everything
collides.

**Type:** `(a: Body<T>, b: Body<T>) => boolean`

#### substeps

Solver substeps per step (Box2D v3 style): constraints are soft
spring-dampers solved once per substep, positions integrated per substep.
More substeps = stiffer, stabler stacks and joints.

**Type:** `number`

#### contactHertz

Contact stiffness in hertz. Box2D v3 defaults to 30 in meter units; 45
suits this library's pixel scale (30 was unstable in stacks). Higher is
stiffer but needs more substeps to stay stable.

**Type:** `number`

#### contactDampingRatio

Contact damping ratio (Box2D v3 default 10, heavily overdamped so the
bias does not bounce).

**Type:** `number`

#### slop

Penetration allowed before correction kicks in.

**Type:** `number`

#### speculativeMargin

Scale for velocity-scaled speculative contacts (Box2D v3 style): pairs
with high relative velocity towards each other generate contacts up to
min(closingSpeed * dt + slop, 256) * scale px before touching, and the
solver caps approach speed at separation / dt so fast bodies can stop at
the surface instead of tunneling. 0 disables it. The 256px cap bounds
broadphase query expansion; at 60Hz that still covers ~15000 px/s closing
speed.

**Type:** `number`

#### allowSleep

Sleeping: a body sleeps when it and every body it touches
(contacts/joints; static bodies are boundaries, sensors do not connect)
stay below the sleep thresholds for sleepTime seconds. Sleeping
bodies skip integration and solving until woken by a contact or joint
with an awake body, an impulse/force, or a teleport. Sleep and wake emit
no contact events by themselves: touching pairs stay touching across the
transition.

**Type:** `boolean`

#### sleepTime

Seconds below thresholds before a body sleeps.

**Type:** `number`

#### sleepLinearThreshold

Linear sleep threshold, px/s.

**Type:** `number`

#### sleepAngularThreshold

Angular sleep threshold, rad/s.

**Type:** `RadiansPerSecond`

## JointOptions

Options shared by joints: the two bodies and whether they still collide.

### Properties

#### bodyA

First body joined.

**Type:** `Body<T>`

**Required:** yes

#### bodyB

Second body joined.

**Type:** `Body<T>`

**Required:** yes

#### collideConnected

Whether the two bodies still collide with each other.

**Type:** `boolean`

## DistanceJointOptions

Options for DistanceJoint: anchors, rest length, and optional spring
behavior.

### Properties

#### anchorA

Anchor point in bodyA local coordinates, pixels.

**Type:** `Vec2`

#### anchorB

Anchor point in bodyB local coordinates, pixels.

**Type:** `Vec2`

#### length

Rest length. Defaults to the current anchor distance.

**Type:** `number`

#### frequency

Spring frequency in Hz; 0 (default) is a rigid rod.

**Type:** `number`

#### dampingRatio

Spring damping ratio.

**Type:** `number`

#### bodyA

First body joined.

**Type:** `Body<T>`

**Required:** yes

#### bodyB

Second body joined.

**Type:** `Body<T>`

**Required:** yes

#### collideConnected

Whether the two bodies still collide with each other.

**Type:** `boolean`

## PrismaticJointOptions

Options for PrismaticJoint: anchors, slide axis, translation limits, and
motor.

### Properties

#### anchorA

Anchor point in bodyA local coordinates, pixels.

**Type:** `Vec2`

#### anchorB

Anchor point in bodyB local coordinates, pixels.

**Type:** `Vec2`

#### axis

Slide axis in body A's local frame.

**Type:** `Vec2`

#### lowerTranslation

Translation limits along the axis, pixels.

**Type:** `number`

#### upperTranslation

Upper translation limit along the axis, pixels.

**Type:** `number`

#### enableLimit

Enforce the translation limits.

**Type:** `boolean`

#### motorSpeed

Motor target speed along the axis, px/s.

**Type:** `number`

#### maxMotorForce

Maximum motor impulse per step.

**Type:** `number`

#### enableMotor

Create a motor from motorSpeed/maxMotorForce.

**Type:** `boolean`

#### bodyA

First body joined.

**Type:** `Body<T>`

**Required:** yes

#### bodyB

Second body joined.

**Type:** `Body<T>`

**Required:** yes

#### collideConnected

Whether the two bodies still collide with each other.

**Type:** `boolean`

## RevoluteJointOptions

Options for RevoluteJoint: hinge anchor, angle limits, and motor.

### Properties

#### anchor

World-space hinge point; anchors are derived from it.

**Type:** `Vec2`

#### anchorA

Hinge anchor in bodyA local coordinates, pixels; derived from anchor when
given, else

**Type:** `Vec2`

#### anchorB

Hinge anchor in bodyB local coordinates, pixels; derived from anchor when
given, else

**Type:** `Vec2`

#### lowerAngle

Angle limits in radians, relative to the initial angle difference.

**Type:** `Radians`

#### upperAngle

Upper angle limit, radians relative to the initial angle difference.

**Type:** `Radians`

#### enableLimit

Enforce the angle limits.

**Type:** `boolean`

#### motorSpeed

Motor target angular velocity.

**Type:** `RadiansPerSecond`

#### maxMotorTorque

Maximum motor torque impulse per step.

**Type:** `number`

#### enableMotor

Create a motor from motorSpeed/maxMotorTorque.

**Type:** `boolean`

#### bodyA

First body joined.

**Type:** `Body<T>`

**Required:** yes

#### bodyB

Second body joined.

**Type:** `Body<T>`

**Required:** yes

#### collideConnected

Whether the two bodies still collide with each other.

**Type:** `boolean`

## RopeJointOptions

Options for RopeJoint: anchors and maximum length.

### Properties

#### anchorA

Anchor point in bodyA local coordinates, pixels.

**Type:** `Vec2`

#### anchorB

Anchor point in bodyB local coordinates, pixels.

**Type:** `Vec2`

#### maxLength

Maximum anchor distance. Defaults to the current distance.

**Type:** `number`

#### bodyA

First body joined.

**Type:** `Body<T>`

**Required:** yes

#### bodyB

Second body joined.

**Type:** `Body<T>`

**Required:** yes

#### collideConnected

Whether the two bodies still collide with each other.

**Type:** `boolean`

## WeldJointOptions

Options for WeldJoint: the two anchor points fixed together.

### Properties

#### anchorA

Anchor point in bodyA local coordinates, pixels.

**Type:** `Vec2`

#### anchorB

Anchor point in bodyB local coordinates, pixels.

**Type:** `Vec2`

#### bodyA

First body joined.

**Type:** `Body<T>`

**Required:** yes

#### bodyB

Second body joined.

**Type:** `Body<T>`

**Required:** yes

#### collideConnected

Whether the two bodies still collide with each other.

**Type:** `boolean`

## CoupledJointOptions

Options for CoupledJoint: the joints to couple and coefficient rows over
their coordinates.

### Properties

#### joints

Joints whose scalar coordinates are coupled.

**Type:** `Joint<T>[]`

**Required:** yes

#### coefficients

Constraint rows over the coordinates: each row's coefficients times the
coordinates stays constant. One row [1, 1, 1] over three prismatic joints
is a hydraulic tee (2DOF: any two move, third compensates); two
non-parallel rows over three joints leaves 1DOF. Defaults to a single row
of all 1s.

**Type:** `number[][]`

**Required:** yes

#### constants

Constant per row; defaults to current coordinate combinations.

**Type:** `number[]`

#### oneSided

Only pull (accumulated impulse <= 0), for pulley-style coupling.

**Type:** `boolean`

#### collideConnected

Whether the coupled joints' bodies still collide with each other.

**Type:** `boolean`

## FluidOptions

Options for Fluid: interaction radius and attribute channel count.

### Properties

#### radius

Interaction radius h, pixels.

**Type:** `number`

#### attributeCount

Attribute channels per particle (e.g. 2 dyes).

**Type:** `number`

## EffectorOptions

Options shared by body effectors.

### Properties

#### affectSensors

Also apply to sensor bodies.

**Type:** `boolean`