# Classes

## circuits/components

### `Multiplier`
Analog multiplier, AD633-style: W = (X1-X2)(Y1-Y2)/scale + Z, with output
resistance. Terminals: x1, x2, y1, y2, z, w.
*extends `NonlinearAnalogComponent`*
```ts
constructor(x1: PropertyKey, x2: PropertyKey, y1: PropertyKey, y2: PropertyKey, z: PropertyKey, w: PropertyKey, scale: number, outR: number): Multiplier
```
**Properties:**
- `branchCount: number` — Extra constraint rows (voltage-defined behavior: op-amp output,
multiplier output, wire). Each adds a branch-current unknown j.
- `x1: PropertyKey`
- `x2: PropertyKey`
- `y1: PropertyKey`
- `y2: PropertyKey`
- `z: PropertyKey`
- `w: PropertyKey`
- `scale: number`
- `outR: number`
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]`
- `eval(v: Dual[], j: Dual[], i: Dual[], f: Dual[], t: Dual[]): void` — Write currents INTO each terminal into i and constraint residuals into f
(f = 0 at the solution), using temps as scratch. v is terminal voltages,
j is branch currents for the extra rows. All Duals are preallocated with
gradient length = terminals + branches; using the Dual_*_m functions
makes eval allocate nothing.
- `prepareIteration(voltage: (n: PropertyKey) => number, branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `stamp(ctx: StampContext): void` — Stamp into the MNA matrix.
- `updateState(_voltage: (node: PropertyKey) => number, _dt: number, _branchCurrent?: number): void` — Advance internal state after a successful solve.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
