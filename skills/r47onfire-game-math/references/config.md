# Configuration

## CircuitOptions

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

## DigitalCircuitOptions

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

### Properties

#### isStatic

Static bodies ignore gravity/forces and have infinite mass, but still
move at their set velocity.

**Type:** `boolean`

#### pos

World position of the body origin (its center of mass).

**Type:** `Vec2`

#### angle

Radians.

**Type:** `number`

#### velocity

Initial value.

**Type:** `Vec2`

#### angularVelocity

Initial value. Radians per second.

**Type:** `number`

#### mass

If specified, overrides density.

**Type:** `number`

#### inertia

**Type:** `number`

#### density

**Type:** `number`

#### friction

**Type:** `number`

#### restitution

**Type:** `number`

#### linearDamping

**Type:** `number`

#### angularDamping

**Type:** `number`

#### gravityScale

**Type:** `number`

#### fixedRotation

**Type:** `boolean`

#### sensor

Sensors report contacts but produce no response.

**Type:** `boolean`

#### userData

Arbitrary user data (e.g. the Nova GameObj).

**Type:** `T`

## WorldOptions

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

**Type:** `number`

## JointOptions

### Properties

#### bodyA

**Type:** `Body<T>`

**Required:** yes

#### bodyB

**Type:** `Body<T>`

**Required:** yes

#### collideConnected

Whether the two bodies still collide with each other.

**Type:** `boolean`

## DistanceJointOptions

### Properties

#### anchorA

**Type:** `Vec2`

#### anchorB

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

**Type:** `Body<T>`

**Required:** yes

#### bodyB

**Type:** `Body<T>`

**Required:** yes

#### collideConnected

Whether the two bodies still collide with each other.

**Type:** `boolean`

## PrismaticJointOptions

### Properties

#### anchorA

**Type:** `Vec2`

#### anchorB

**Type:** `Vec2`

#### axis

Slide axis in body A's local frame.

**Type:** `Vec2`

#### lowerTranslation

Translation limits along the axis, pixels.

**Type:** `number`

#### upperTranslation

**Type:** `number`

#### enableLimit

**Type:** `boolean`

#### motorSpeed

Motor target speed along the axis, px/s.

**Type:** `number`

#### maxMotorForce

**Type:** `number`

#### enableMotor

**Type:** `boolean`

#### bodyA

**Type:** `Body<T>`

**Required:** yes

#### bodyB

**Type:** `Body<T>`

**Required:** yes

#### collideConnected

Whether the two bodies still collide with each other.

**Type:** `boolean`

## RevoluteJointOptions

### Properties

#### anchor

World-space hinge point; anchors are derived from it.

**Type:** `Vec2`

#### anchorA

**Type:** `Vec2`

#### anchorB

**Type:** `Vec2`

#### lowerAngle

Angle limits in radians, relative to the initial angle difference.

**Type:** `number`

#### upperAngle

**Type:** `number`

#### enableLimit

**Type:** `boolean`

#### motorSpeed

Motor target angular velocity, rad/s.

**Type:** `number`

#### maxMotorTorque

Maximum motor torque impulse per step.

**Type:** `number`

#### enableMotor

**Type:** `boolean`

#### bodyA

**Type:** `Body<T>`

**Required:** yes

#### bodyB

**Type:** `Body<T>`

**Required:** yes

#### collideConnected

Whether the two bodies still collide with each other.

**Type:** `boolean`

## RopeJointOptions

### Properties

#### anchorA

**Type:** `Vec2`

#### anchorB

**Type:** `Vec2`

#### maxLength

Maximum anchor distance. Defaults to the current distance.

**Type:** `number`

#### bodyA

**Type:** `Body<T>`

**Required:** yes

#### bodyB

**Type:** `Body<T>`

**Required:** yes

#### collideConnected

Whether the two bodies still collide with each other.

**Type:** `boolean`

## WeldJointOptions

### Properties

#### anchorA

**Type:** `Vec2`

#### anchorB

**Type:** `Vec2`

#### bodyA

**Type:** `Body<T>`

**Required:** yes

#### bodyB

**Type:** `Body<T>`

**Required:** yes

#### collideConnected

Whether the two bodies still collide with each other.

**Type:** `boolean`

## CoupledJointOptions

### Properties

#### joints

Joints whose scalar coordinates are coupled.

**Type:** `Joint<T>[]`

**Required:** yes

#### coefficients

Constraint rows over the coordinates: each row's coefficients times the
coordinates stays constant. One row [1, 1, 1] over three prismatic joints
is a hydraulic tee (2DOF: any two move, third compensates); two rows over
three joints leaves 1DOF. Defaults to a single row of all 1s. Legacy
two-joint form: jointA/jointB/ratio.

**Type:** `number[][]`

**Required:** yes

#### constants

Constant per row; defaults to current coordinate combinations.

**Type:** `number[]`

#### oneSided

Only pull (accumulated impulse <= 0), for pulley-style coupling.

**Type:** `boolean`

#### collideConnected

**Type:** `boolean`

## FluidOptions

### Properties

#### radius

Interaction radius h, pixels.

**Type:** `number`

#### attributeCount

Attribute channels per particle (e.g. 2 dyes).

**Type:** `number`

## EffectorOptions

### Properties

#### affectSensors

Also apply to sensor bodies.

**Type:** `boolean`