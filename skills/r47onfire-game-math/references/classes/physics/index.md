# physics

| Class | Description |
|-------|-------------|
| [Body](body.md) | A rigid body: one shape (compound shapes are one body with many parts, as in
Box2D's fixtures) in local coordinates centered on the center of mass, plus
the usual Box2D state. Angles are radians. |
| [World](world.md) | Box2D v3-style world: semi-implicit Euler, soft constraints solved in
substeps with warm starting. No separate position solver: penetration enters
the velocity solve as a bias velocity derived from the contact stiffness, and
positions integrate per substep.

Step order: integrate forces -> broadphase + manifolds -> plugins -> per
substep: prepare constraints, solve velocity constraints, integrate
positions. |
| [BodyEffector](body-effector.md) | Hookable plugin addition to the world step (fluids, electronics, ...).
preSolve runs after forces are integrated and before the velocity solver, so
plugins can apply impulses bodies then solve with; postStep runs after
position solving. |
| [SurfaceEffector](surface-effector.md) | Conveyor belt / tank tread: the host is solid, and bodies contacting it are
driven toward the belt surface velocity at the contact point.

`direction` is host-local (default (1,0), the belt's top surface runs that
way); the underside runs opposite, as a belt loop does, which is what makes a
reversed belt under a vehicle work as treads. The drive uses contact-point
velocities on both sides (omega x r included) and the pair's effective mass
along the belt, so it is self-limiting -- it cannot spin a body up past belt
speed -- and the reaction impulse goes to the host, pushing a free host the
other way. Give the host low friction (0 works): ordinary contact friction
treats the host surface as stationary and fights the drive, while the
effector is the friction. |
| [AreaEffector](area-effector.md) | Wind/current region: constant force (host-local, so it rotates with the host)
plus drag toward the host's velocity plus an optional local flow. Host is
typically a sensor. |
| [PointEffector](point-effector.md) | Attractor/hole: force toward (positive magnitude) or away from the host's
center (plus a host-local offset), for bodies overlapping the host region.
Host is typically a sensor sized to the field's reach.

Inverse modes follow Kaplay's scaling (force / (dist * distanceScale / 10),
squared for inverseSquared) but are capped at `maxForce` (default the
magnitude itself), so they cannot blow up at the center. |
| [PlatformEffector](platform-effector.md) | One-way platform: the (solid) host only collides with bodies approaching from
the solid side. `solidNormal` is host-local, pointing from the solid side
into the platform (default (0,1): solid from above). Bodies jumping up
through it, or hitting its sides/underside, pass through. Uses the
WorldPlugin.filterContact hook; approach velocity is relative to the host, so
a moving platform behaves. |
| [BuoyancyEffector](buoyancy-effector.md) | Buoyancy without particles: bodies overlapping the host region get an upward
force proportional to submerged area (outline clipped at the surface level),
applied at the submerged centroid so it torques, plus drag toward the host
velocity plus optional local flow. The surface level is the host's top edge,
so the host's height is the water depth; host is typically a sensor. Drag is
the unified exponential rate, scaled by displaced/body mass (added mass: the
water a light body must shove aside dominates its inertia); because the
factor is 1 - exp(-rate * dt) it approaches the target but never overshoots,
so light bodies settle instead of oscillating with growing amplitude. |