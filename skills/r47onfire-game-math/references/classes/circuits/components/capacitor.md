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
- `voltageAcross: number` — Voltage across the ideal element, volts. Real state: preset it to
pre-charge.
- `capacitance: number` — Capacitance, farads.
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
- `stampIdeal(ctx: StampContext, a: PropertyKey, b: PropertyKey): void`
- `updateIdealState(voltage: (n: PropertyKey) => number, _dt: number, a: PropertyKey, b: PropertyKey): void`
- `getSimNodes(): PropertyKey[]` — Terminal nodes, plus internal parasitic nodes when ESR/ESL are present.
- `stamp(ctx: StampContext): void` — Stamp the parasitics and the ideal element between its internal
nodes.
- `updateState(voltage: (n: PropertyKey) => number, dt: number, branchCurrent?: number): void` — Advance parasitic state, derive terminal current, and update
the ideal element.
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
