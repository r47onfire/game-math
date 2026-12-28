# Classes

## physics

### `World`
Box2D v3-style world: semi-implicit Euler, soft constraints solved in
substeps with warm starting. No separate position solver: penetration enters
the velocity solve as a bias velocity derived from the contact stiffness, and
positions integrate per substep.

Step order: integrate forces -&gt; broadphase + manifolds -&gt; plugins -&gt; per
substep: prepare constraints, solve velocity constraints, integrate
positions.
*extends `EventDispatcher<WorldEvents<T>>`*
```ts
constructor<T>(options: WorldOptions<T>): World<T>
```
**Properties:**
- `gravity: Vec2` — Gravity acceleration, px/s^2.
- `dynamicBroadphase: BroadphaseAlgorithm<Body<T>>` — Broadphase holding dynamic bodies (see WorldOptions).
- `staticBroadphase: BroadphaseAlgorithm<Body<T>>` — Broadphase holding static bodies (see WorldOptions).
- `shouldCollide: (a: Body<T>, b: Body<T>) => boolean` (optional) — Global collision filtering; return false to veto the pair. Called during
broadphase pair iteration, so keep it cheap. If not given, everything
collides.
- `substeps: number` — Solver substeps per step.
- `contactHertz: number` — Contact stiffness, hertz.
- `contactDampingRatio: number` — Contact damping ratio.
- `slop: number` — Penetration in pixels allowed before correction kicks in.
- `speculativeMargin: number` — Scale for velocity-scaled speculative contacts; 0 disables.
- `allowSleep: boolean` — Whether slow bodies may sleep.
- `sleepTime: number` — Seconds below the sleep thresholds before a body sleeps.
- `sleepLinearThreshold: number` — Linear sleep threshold, px/s.
- `sleepAngularThreshold: RadiansPerSecond` — Angular sleep threshold, rad/s.
**Methods:**
- `addPlugin<P>(plugin: P): P` — Adding a plugin already present is a no-op. During a step, add and remove
are deferred until the step finishes (like bodies), so a plugin removing
itself in preSolve cannot skip the next plugin.
- `removePlugin(plugin: WorldPlugin<T>): void` — Remove a plugin (no-op if absent); deferred until the step ends when
called during a step.
- `addBody(body: Body<T>): Body<T>` — Adding a body already in the world is a no-op. Called from a callback
during step (e.g. contactbegin), the add is deferred until the
step finishes, so it cannot disturb broadphase iteration.
- `removeBody(body: Body<T>): void` — Removing a body that is not in the world is a no-op. Called from a
callback during step (e.g. contactbegin), the removal is deferred
until the step finishes: the body still solves for the rest of that step,
and broadphase iteration is not disturbed.
- `queryBodies(rect: Rect, out: Body<T>[]): Body<T>[]` — Bodies whose bbox may overlap `rect`, from both broadphases (dynamic and
static), appended into `out` (cleared first) and returned. Candidates
only: bboxes may not actually overlap. Broadphases are refreshed before
preSolve, so queries from plugins see current positions.
- `addJoint<J>(joint: J): J` — Add a joint and return it (no-op if already present); wakes both bodies.
- `removeJoint(joint: Joint<T>): void` — Remove a joint (no-op if absent), cascading to coupled joints built on
it; wakes both bodies.
- `step(dt: number): void` — Advance the world by dt seconds. dt &lt;= 0 is a no-op; calling step
recursively throws.
- `on<N>(name: N, action: (arg: WorldEvents<T>[N]) => void): EventSubscriptionController<unknown>` — Subscribes action to the named event; returns the subscription controller
(pause/stop/owner). Returning STOP_EVENT from action also
unsubscribes it.
- `onF<N>(name: N, filter: WorldEvents<T>[N] extends [X, any] ? X | X[] : never, action: WorldEvents<T>[N] extends [any, Y] ? EventCallback<Y> : never): EventSubscriptionController<unknown>` — Like on, for events whose argument is a [key, payload] pair: action
receives the payload only when key equals filter (or is included in it,
if filter is an array).
- `onP<N>(name: N, predicate: WorldEvents<T>[N] extends [X, any] ? (x: X) => boolean : never, action: WorldEvents<T>[N] extends [any, Y] ? EventCallback<Y> : never): EventSubscriptionController<unknown>` — Like on, for events whose argument is a [key, payload] pair: action
receives the payload only when predicate(key) is true.
- `once<N>(name: N, action: (arg: WorldEvents<T>[N]) => void): EventSubscriptionController<unknown>` — Subscribes action to the named event for a single firing; returns the
subscription controller.
- `next<N>(name: N): Promise<WorldEvents<T>[N]>` — A promise resolving with the argument of the next (unpaused) firing of
the named event.
- `emit<N>(name: N & (WorldEvents<T>[N] extends void ? N : never)): void` — Fires the named event with arg (omitted for void events), calling its
handlers in subscription order.
- `off(name: keyof WorldEvents<T>): void` — Removes all the handlers for a given event name
- `clear(): void` — Removes the handlers for every event
- `numListeners(name: keyof WorldEvents<T>): number` — How many handlers are subscribed to the named event.
