# Classes

## circuits/components

### `Capacitor`
Capacitor, trapezoidal companion model. voltageAcross is real state: preset
it before stepping for a pre-charged capacitor.
*extends `TwoTerminal`*
```ts
constructor(a: PropertyKey, b: PropertyKey, capacitance: number, parasitics: Parasitics): Capacitor
```
**Properties:**
- `voltageAcross: number`
- `capacitance: number`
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
- `updateIdealState(voltage: (n: PropertyKey) => number, _dt: number, a: PropertyKey, b: PropertyKey): void`
- `getSimNodes(): PropertyKey[]`
- `stamp(ctx: StampContext): void` — Stamp into the MNA matrix.
- `updateState(voltage: (n: PropertyKey) => number, dt: number, branchCurrent?: number): void` — Advance internal state after a successful solve.
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
