# Classes

## circuits/components

### `VoltageSource`
Two-terminal base. The ideal element sits between internal nodes: a
--[ESL]--[ESR]-- ideal -- b, with EPC across the ideal element. Subclasses
implement stampIdeal between the internal nodes.
*extends `TwoTerminal`*
```ts
constructor(a: PropertyKey, b: PropertyKey, volts: number, parasitics: Parasitics): VoltageSource
```
**Properties:**
- `volts: number`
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
- `getSimNodes(): PropertyKey[]`
- `stamp(ctx: StampContext): void` — Stamp into the MNA matrix.
- `updateState(voltage: (n: PropertyKey) => number, dt: number, branchCurrent?: number): void` — Advance internal state after a successful solve.
- `updateIdealState(_voltage: (n: PropertyKey) => number, _dt: number, _a: PropertyKey, _b: PropertyKey): void`
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
