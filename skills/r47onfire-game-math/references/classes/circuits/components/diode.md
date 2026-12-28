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
- `saturationCurrent: number` — Saturation current Is at 300K, amps.
- `thermalVoltage: number` — Thermal voltage Vt at 300K, volts.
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
- `prepareIteration(voltage: (n: PropertyKey) => number): void` — SPICE pn-junction voltage limiting for the Newton iteration.
- `updateIdealState(voltage: (n: PropertyKey) => number, _dt: number, a: PropertyKey, b: PropertyKey): void`
- `getSimNodes(): PropertyKey[]` — Terminal nodes, plus internal parasitic nodes when ESR/ESL are present.
- `stamp(ctx: StampContext): void` — Stamp the parasitics and the ideal element between its internal
nodes.
- `updateState(voltage: (n: PropertyKey) => number, dt: number, branchCurrent?: number): void` — Advance parasitic state, derive terminal current, and update
the ideal element.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
