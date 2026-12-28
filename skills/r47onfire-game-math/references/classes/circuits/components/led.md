# Classes

## circuits/components

### `LED`
LED / photodiode: the same junction both ways. Forward-biased it emits
(brightness follows current); illuminated it generates a reverse photocurrent
proportional to light -- an LED makes a crappy photodiode and a photodiode
makes a crappy LED.
*extends `Diode`*
```ts
constructor(a: PropertyKey, b: PropertyKey, forwardVoltage: number, maxPhotocurrent: number, parasitics: Parasitics): LED
```
**Properties:**
- `light: number` — Incident light, 0..1 (game sets this; &gt;1 extrapolates).
- `forwardVoltage: number` — Forward voltage at about 10mA, volts.
- `maxPhotocurrent: number` — Photocurrent at light = 1, amps.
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
