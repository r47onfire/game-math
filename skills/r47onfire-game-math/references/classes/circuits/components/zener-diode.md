# Classes

## circuits/components

### `ZenerDiode`
Zener diode: forward Shockley plus reverse breakdown.
*extends `NonlinearAnalogComponent`*
```ts
constructor(anode: PropertyKey, cathode: PropertyKey, breakdownVoltage: number, breakdownCurrent: number, zenerResistance: number, saturationCurrent: number): ZenerDiode
```
**Properties:**
- `anode: PropertyKey` — Anode terminal node.
- `cathode: PropertyKey` — Cathode terminal node.
- `breakdownVoltage: number` — Reverse breakdown voltage magnitude, volts.
- `breakdownCurrent: number` — Reverse current step at breakdown, amps.
- `zenerResistance: number` — Dynamic resistance in breakdown, ohms.
- `saturationCurrent: number` — Forward saturation current Is, amps.
- `branchCount: number` — Extra constraint rows (voltage-defined behavior: op-amp output,
multiplier output, wire). Each adds a branch-current unknown j.
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]` — Terminal nodes: anode, cathode.
- `eval(v: Dual[], _j: Dual[], out: Dual[], _f: Dual[], t: Dual[]): void` — Forward Shockley current plus reverse breakdown current.
- `prepareIteration(voltage: (n: PropertyKey) => number, branchCurrent?: number): void` — Clamp operating-point movement per Newton iteration and record
the branch current.
- `stamp(ctx: StampContext): void` — Evaluate eval() with dual numbers and stamp the linearized
Jacobian plus offset currents.
- `updateState(_voltage: (node: PropertyKey) => number, _dt: number, _branchCurrent?: number): void` — Advance internal state after a successful solve.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
