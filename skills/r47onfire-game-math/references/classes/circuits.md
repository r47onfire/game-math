# Classes

## circuits

### `StampContext`
Stamp context handed to components during matrix assembly. One reused
instance per circuit, so stamping allocates no closures.
```ts
constructor(): StampContext
```
**Properties:**
- `dt: number` — Timestep of the current solve, seconds.
- `theta: number` — Theta-method integration parameter: 0.5 trapezoidal, 1 backward Euler.
- `matrix: SparseMatrix`
- `rhs: Float64Array<ArrayBuffer>`
- `nodeIndices: Map<PropertyKey, number>`
- `nodeCount: number`
- `branchCount: number`
**Methods:**
- `nodeIndex(node: PropertyKey): number` — Index of a node in x, or -1 for ground.
- `conductance(a: PropertyKey, b: PropertyKey, g: number): void` — Add conductance g between nodes a and b.
- `currentSource(a: PropertyKey, b: PropertyKey, i: number): void` — Inject current i flowing from a to b.
- `branchRow(): number` — Reserve a branch-current row for a voltage-source-like component. Returns
the row index; call voltageSource() to stamp it.
- `voltageSource(row: number, a: PropertyKey, b: PropertyKey, volts: number): void` — Stamp V(b) - V(a) = volts, branch current flowing a -&gt; b.
- `matrixEntry(row: number, col: number, value: number): void` — Direct matrix entry, for dependent sources.
- `rhsEntry(row: number, value: number): void` — Direct right-hand-side entry.

### `AnalogCircuit`
Electric circuit simulator backend, modeled on Paul Falstad's modified nodal
analysis (MNA) but with a game-friendly twist: there are no error states.
Floating subcircuits get a tiny leakage conductance to ground (SPICE's gmin),
and every component can carry parasitic series resistance / parallel leakage,
so voltage-source loops, capacitor loops, and shorted outputs always solve to
finite (if large) currents instead of a singular matrix.

Nodes are named with strings, numbers, or Symbols; the same name anywhere is
the same node, which gives nonlocal information transmission for free. By
convention, node 0 is ground.

Each step assembles A x = b where x is node voltages plus one branch current
per voltage-source-like component, then solves the matrix. Nonlinear
components (diode) re-linearize and iterate (Newton) until node voltages stop
moving.
```ts
constructor(options: CircuitOptions): AnalogCircuit
```
**Methods:**
- `add<T>(component: T): T` — Add a component to the circuit and return it.
- `remove(component: AnalogComponent): void` — Remove a component (no-op if absent) and call its onRemove().
- `voltage(node: PropertyKey): number` — Node voltage in volts from the last solve (0 for ground or unknown
nodes). An instance closure, passable as a value.
- `step(dt: number): void` — Solve one timestep of length dt (seconds).

### `AnalogCircuitPlugin`
Runs a AnalogCircuit as a physics WorldPlugin: the circuit steps in preSolve
(after force integration, before the velocity solver), so electromechanical
components can read body state, solve, and apply torque/force impulses the
solver then integrates. Substep the circuit when its time constants are much
smaller than the physics dt.
*implements `WorldPlugin<T>`*
```ts
constructor<T>(circuit: AnalogCircuit, substeps: number): AnalogCircuitPlugin<T>
```
**Properties:**
- `circuit: AnalogCircuit` — Circuit stepped by this plugin.
- `substeps: number` — Circuit substeps per physics step (rounded, at least 1).
**Methods:**
- `preSolve(_world: World<T>, dt: number): void` — WorldPlugin hook: step the circuit in substeps of dt seconds
and wake bodies of motors drawing current.

### `AnalogComponent`
Base class for analog components: terminal nodes, an MNA stamp, and
post-solve state update.
```ts
constructor(): AnalogComponent
```
**Properties:**
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]` — All nodes this component touches, including internal parasitic nodes.
- `stamp(ctx: StampContext): void` — Stamp into the MNA matrix.
- `updateState(_voltage: (node: PropertyKey) => number, _dt: number, _branchCurrent?: number): void` — Advance internal state after a successful solve.
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.

### `DigitalCircuit`
Digital logic as an analog component. Elements are DigitalComponent
subclasses (gates, LUT, DFlipFlop, BRAM, IBUF/OBUF/IOBUF boundary cells, or
user-defined), imported individually so unused ones tree-shake away; this
file imports no concrete component class. Usage:

    const d = new DigitalCircuit();
    const a = d.net("a"),
        b = d.net("b");
    const sum = d.addComponent(new XorGate([a, b])).output;

Component semantics (gate set, changed-net propagation, delay ticks) are
informed by LogicEmu by Lode Vandevenne
(https://github.com/lvandeve/logicemu), but the update algorithm is
event-driven instead of tick-scanned: nets are a flat Uint8Array, components
declare watched input nets, and settle() runs a dirty queue (deduped by an
in-queue flag) until it empties or hits the iteration cap. Cost is
proportional to activity, not circuit size; an idle circuit settles in O(1).
No levelization/SCC pass: the dirty queue handles acyclic logic in one settle
and cyclic logic (latches, oscillators) by iteration, with the cap turning
oscillation into a reported non-settle instead of a hang.

Step order inside AnalogCircuit.step(): analog solve stamps OBUF/IOBUF drives
from the digital state as of the end of last step; then updateState() samples
IBUFs from the solved voltages and settles the digital side (including clock
edges), so OBUF changes take effect on the next analog step. That one-step
boundary delay is deliberate: it avoids algebraic loops between the two
solvers.

Standalone use (no analog circuit) works too: add components, setNet() the
inputs, settle(), read getNet(). setNet does not auto-settle, so batches of
input changes settle once.
*extends `AnalogComponent`*
```ts
constructor(options: DigitalCircuitOptions): DigitalCircuit
```
**Properties:**
- `vdd: number` — Logic-high voltage driven by OBUF/IOBUF, volts.
- `threshold: number` — IBUF switching threshold, volts.
- `hysteresis: number` — IBUF hysteresis band, total width in volts.
- `outputResistance: number` — OBUF/IOBUF output resistance, ohms.
- `inputConductance: number` — IBUF input conductance to ground, mhos.
- `combinationalLoopDetected: boolean` — True after a settle() that hit the iteration cap (oscillation).
*Inherits 3 properties from `AnalogComponent` — see [`AnalogComponent`](../analogcomponent.md)*
**Methods:**
- `newDigitalNet(name?: PropertyKey): number` — Allocate a new digital net (initially 0), optionally named; returns its
net id.
- `resolve(name: PropertyKey): number` — Look upa named net (or create it if it doesn't exist yet). Returns its
id.
- `addNet(initial: number): number` — Create an unnamed net with an initial value.
- `read(net: number): 0 | 1` — Current value (0 or 1) of a net id.
- `getNet(net: PropertyKey): 0 | 1` — Current value (0 or 1) of a named net (created if absent) or net id.
- `write(net: number, value: number): void` — Set a net id to 0/1, enqueueing fanout if it changed. Component-facing;
does not settle (see setNet).
- `setNet(net: PropertyKey, value: number): void` — Drive a net from outside (input pin, test stimulus). Enqueues fanout;
call settle() to propagate. Constants 0/1 ignore writes.
- `add<T>(component: T): T` — Add a component: attach it (resolve nets, allocate outputs), register its
watched inputs in the fanout lists, and enqueue it for evaluation.
Returns the component, so output nets can be read off it.
- `enqueue(component: DigitalComponent): void` — Enqueue a component for re-evaluation on the next settle().
- `getSimNodes(): PropertyKey[]` — Analog nodes touched by boundary cells.
- `stamp(ctx: StampContext): void` — Stamp boundary cells into the analog MNA matrix.
- `updateState(voltage: (node: PropertyKey) => number): void` — Sample boundary inputs from the solved analog voltages, then
settle the digital side.
- `settle(): boolean` — Propagate all pending net changes until stable. Returns false if the
iteration cap was hit (oscillating logic). Delayed gates tick once per
settle() call.
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.

### `Dual`
Forward-mode automatic differentiation with dual numbers: a value plus its
gradient with respect to N seeded inputs. Designed for analog electronics
simulation: seed terminal voltages with basis gradients, evaluate a
component's current equations once, and the output gradients are the exact
Jacobian di/dv -- no CAS, no finite differences, no hand-derived stamps.
```ts
constructor(val: number, grad: Float64Array): Dual
```
**Properties:**
- `val: number` — The value.
- `grad: Float64Array` — Gradient with respect to the seeded inputs.
