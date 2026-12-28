# Classes

## circuits/components

### `Inductor`
Inductor, trapezoidal companion model. current is real state. No iron core,
so no saturation possible.
*extends `TwoTerminal`*
```ts
constructor(a: PropertyKey, b: PropertyKey, inductance: number, parasitics: Parasitics): Inductor
```
**Properties:**
- `couplings: CoupledInductors[]` — Pairwise couplings registered by CoupledInductors.
- `prevVoltage: number` — Previous ideal-element voltage, for coupled stamping.
- `inductance: number` — Inductance, henries.
- `esr: number` — Equivalent series resistance, ohms.
- `esl: number` — Equivalent series inductance, henries.
- `epc: number` — Equivalent parallel capacitance, farads.
- `leakage: number` — Parallel leakage conductance, mhos.
- `a: PropertyKey` — First terminal node.
- `b: PropertyKey` — Second terminal node.
- `theta: number`
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `stampIdeal(ctx: StampContext, _a: PropertyKey, _b: PropertyKey): void`
- `updateIdealState(voltage: (n: PropertyKey) => number): void`
- `getSimNodes(): PropertyKey[]` — Terminal nodes, plus internal parasitic nodes when ESR/ESL are present.
- `stamp(ctx: StampContext): void` — Stamp the parasitics and the ideal element between its internal
nodes.
- `updateState(voltage: (n: PropertyKey) => number, dt: number, branchCurrent?: number): void` — Advance parasitic state, derive terminal current, and update
the ideal element.
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
