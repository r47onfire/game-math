# Classes

## circuits/components

### `OpAmp`
Op-amp with finite gain, output resistance, and smooth saturation: f = Vout +
Iout_Rout - Vsat_tanh(gain*(V+ - V-)/Vsat) = 0, where Iout is current into
the output terminal (branch unknown j[0]). Inputs draw no current (add
leakage resistors externally if wanted). Terminals: out, inPlus, inMinus.
*extends `NonlinearAnalogComponent`*
```ts
constructor(out: PropertyKey, inPlus: PropertyKey, inMinus: PropertyKey, gain: number, v: number, outR: number): OpAmp
```
**Properties:**
- `branchCount: number` — Extra constraint rows (voltage-defined behavior: op-amp output,
multiplier output, wire). Each adds a branch-current unknown j.
- `out: PropertyKey`
- `inPlus: PropertyKey`
- `inMinus: PropertyKey`
- `gain: number` — Open-loop gain
- `v: number` — Supply voltage (+/- this)
- `outR: number` — Output resistance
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
