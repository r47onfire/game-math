# Classes

## circuits/components

### `Memristor`
Memristor: resistance interpolates with state w in [0,1].
*extends `NonlinearAnalogComponent`*
```ts
constructor(a: PropertyKey, b: PropertyKey, rOn: number, rOff: number, switchingRate: number): Memristor
```
**Properties:**
- `w: number`
- `a: PropertyKey`
- `b: PropertyKey`
- `rOn: number`
- `rOff: number`
- `switchingRate: number`
- `branchCount: number` — Extra constraint rows (voltage-defined behavior: op-amp output,
multiplier output, wire). Each adds a branch-current unknown j.
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]`
- `eval(v: Dual[], _j: Dual[], out: Dual[]): void` — Write currents INTO each terminal into i and constraint residuals into f
(f = 0 at the solution), using temps as scratch. v is terminal voltages,
j is branch currents for the extra rows. All Duals are preallocated with
gradient length = terminals + branches; using the Dual_*_m functions
makes eval allocate nothing.
- `updateState(voltage: (n: PropertyKey) => number, dt: number): void` — Advance internal state after a successful solve.
- `prepareIteration(voltage: (n: PropertyKey) => number, branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `stamp(ctx: StampContext): void` — Stamp into the MNA matrix.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
