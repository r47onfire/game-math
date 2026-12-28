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
- `forwardVoltage: number`
- `maxPhotocurrent: number` — Photocurrent at light = 1, amps.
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
