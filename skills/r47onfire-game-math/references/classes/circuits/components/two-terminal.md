# Classes

## circuits/components

### `TwoTerminal`
Two-terminal base. The ideal element sits between internal nodes: a
--[ESL]--[ESR]-- ideal -- b, with EPC across the ideal element. Subclasses
implement stampIdeal between the internal nodes.
*extends `AnalogComponent`*
```ts
constructor(a: PropertyKey, b: PropertyKey, parasitics: Parasitics): TwoTerminal
```
**Properties:**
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
- `getSimNodes(): PropertyKey[]` — Terminal nodes, plus internal parasitic nodes when ESR/ESL are present.
- `stampIdeal(ctx: StampContext, a: PropertyKey, b: PropertyKey): void`
- `stamp(ctx: StampContext): void` — Stamp the parasitics and the ideal element between its internal
nodes.
- `updateState(voltage: (n: PropertyKey) => number, dt: number, branchCurrent?: number): void` — Advance parasitic state, derive terminal current, and update
the ideal element.
- `updateIdealState(_voltage: (n: PropertyKey) => number, _dt: number, _a: PropertyKey, _b: PropertyKey): void`
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
