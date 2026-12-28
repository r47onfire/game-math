# Classes

## circuits/components

### `NonlinearAnalogComponent`
Generic nonlinear component via dual-number automatic differentiation.
Subclasses write one eval(): terminal voltages (Dual) in, currents INTO each
terminal (Dual) out. The Jacobian di/dv comes from the output gradients,
exact to float precision, and stamps as a conductance matrix plus offset
currents each Newton iteration. Branching on .val is allowed (piecewise
models); state lives outside eval and updates in updateState.
*extends `AnalogComponent`*
```ts
constructor(): NonlinearAnalogComponent
```
**Properties:**
- `branchCount: number` — Extra constraint rows (voltage-defined behavior: op-amp output,
multiplier output, wire). Each adds a branch-current unknown j.
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]` — Terminal nodes, in the order eval() receives them.
- `eval(v: Dual[], j: Dual[], i: Dual[], f: Dual[], temps: Dual[]): void` — Write currents INTO each terminal into i and constraint residuals into f
(f = 0 at the solution), using temps as scratch. v is terminal voltages,
j is branch currents for the extra rows. All Duals are preallocated with
gradient length = terminals + branches; using the Dual_*_m functions
makes eval allocate nothing.
- `prepareIteration(voltage: (n: PropertyKey) => number, branchCurrent?: number): void` — Clamp operating-point movement per Newton iteration and record
the branch current.
- `stamp(ctx: StampContext): void` — Evaluate eval() with dual numbers and stamp the linearized
Jacobian plus offset currents.
- `updateState(_voltage: (node: PropertyKey) => number, _dt: number, _branchCurrent?: number): void` — Advance internal state after a successful solve.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
