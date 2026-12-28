# Classes

## circuits/components

### `MOSFET`
MOSFET, level-1 square law. Terminals: drain, gate, source.
*extends `NonlinearAnalogComponent`*
```ts
constructor(drain: PropertyKey, gate: PropertyKey, source: PropertyKey, thresholdVoltage: number, transconductance: number, lambda: number, pmos: boolean): MOSFET
```
**Properties:**
- `drain: PropertyKey` — Drain terminal node.
- `gate: PropertyKey` — Gate terminal node (draws no current).
- `source: PropertyKey` — Source terminal node.
- `thresholdVoltage: number` — Threshold voltage magnitude, volts.
- `transconductance: number` — Square-law coefficient Kp, amps per volt squared.
- `lambda: number` — Channel-length modulation lambda, per volt.
- `pmos: boolean` — True for PMOS (all signs flipped); false is NMOS.
- `branchCount: number` — Extra constraint rows (voltage-defined behavior: op-amp output,
multiplier output, wire). Each adds a branch-current unknown j.
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]` — Terminal nodes: drain, gate, source.
- `eval(v: Dual[], _j: Dual[], out: Dual[], _f: Dual[], t: Dual[]): void` — Level-1 square-law drain current; gate current is zero.
- `prepareIteration(voltage: (n: PropertyKey) => number, branchCurrent?: number): void` — Clamp operating-point movement per Newton iteration and record
the branch current.
- `stamp(ctx: StampContext): void` — Evaluate eval() with dual numbers and stamp the linearized
Jacobian plus offset currents.
- `updateState(_voltage: (node: PropertyKey) => number, _dt: number, _branchCurrent?: number): void` — Advance internal state after a successful solve.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
