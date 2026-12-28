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
- `gravity: Vec2`
- `dynamicBroadphase: BroadphaseAlgorithm<Body<T>>`
- `staticBroadphase: BroadphaseAlgorithm<Body<T>>`
- `shouldCollide: (a: Body<T>, b: Body<T>) => boolean` (optional) — Global collision filtering; return false to veto the pair. Called during
broadphase pair iteration, so keep it cheap. If not given, everything
collides.
- `substeps: number`
- `contactHertz: number`
- `contactDampingRatio: number`
- `slop: number`
- `speculativeMargin: number`
- `allowSleep: boolean`
- `sleepTime: number`
- `sleepLinearThreshold: number`
- `sleepAngularThreshold: number`
**Methods:**
- `addPlugin<P>(plugin: P): P` — Adding a plugin already present is a no-op. During a step, add and remove
are deferred until the step finishes (like bodies), so a plugin removing
itself in preSolve cannot skip the next plugin.
- `removePlugin(plugin: WorldPlugin<T>): void`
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
- `addJoint<J>(joint: J): J`
- `removeJoint(joint: Joint<T>): void`
- `step(dt: number): void`
- `on<N>(name: N, action: (arg: WorldEvents<T>[N]) => void): EventSubscriptionController<unknown>`
- `onF<N>(name: N, filter: WorldEvents<T>[N] extends [X, any] ? X | X[] : never, action: WorldEvents<T>[N] extends [any, Y] ? EventCallback<Y> : never): EventSubscriptionController<unknown>`
- `onP<N>(name: N, predicate: WorldEvents<T>[N] extends [X, any] ? (x: X) => boolean : never, action: WorldEvents<T>[N] extends [any, Y] ? EventCallback<Y> : never): EventSubscriptionController<unknown>`
- `once<N>(name: N, action: (arg: WorldEvents<T>[N]) => void): EventSubscriptionController<unknown>`
- `next<N>(name: N): Promise<WorldEvents<T>[N]>`
- `emit<N>(name: N & (WorldEvents<T>[N] extends void ? N : never)): void`
- `off(name: keyof WorldEvents<T>): void` — Removes all the handlers for a given event name
- `clear(): void` — Removes the handlers for every event
- `numListeners(name: keyof WorldEvents<T>): number`
