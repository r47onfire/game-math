# Classes

## circuits/components

### `Diode`
Diode, Shockley model linearized each Newton iteration, junction on an
internal node behind its series resistance.
*extends `TwoTerminal`*
```ts
constructor(a: PropertyKey, b: PropertyKey, saturationCurrent: number, thermalVoltage: number, parasitics: Parasitics): Diode
```
**Properties:**
- `bandgap: number` — Bandgap energy at 300K, eV (silicon 1.12; LEDs higher).
- `bandgapTempco: number` — Bandgap temperature coefficient, eV/K (Varshni, linearized).
- `saturationCurrent: number`
- `thermalVoltage: number`
- `esr: number` — Equivalent series resistance, ohms.
- `esl: number` — Equivalent series inductance, henries.
- `epc: number` — Equivalent parallel capacitance, farads.
- `leakage: number` — Parallel leakage conductance, mhos.
- `a: PropertyKey`
- `b: PropertyKey`
- `theta: number`
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `stampIdeal(ctx: StampContext, a: PropertyKey, b: PropertyKey): void`
- `prepareIteration(voltage: (n: PropertyKey) => number): void` — Newton hook: current node voltages before re-stamping.
- `updateIdealState(voltage: (n: PropertyKey) => number, _dt: number, a: PropertyKey, b: PropertyKey): void`
- `getSimNodes(): PropertyKey[]`
- `stamp(ctx: StampContext): void` — Stamp into the MNA matrix.
- `updateState(voltage: (n: PropertyKey) => number, dt: number, branchCurrent?: number): void` — Advance internal state after a successful solve.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
