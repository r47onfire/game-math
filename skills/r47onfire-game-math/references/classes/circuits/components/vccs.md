# Classes

## circuits/components

### `VCCS`
Voltage-controlled current source: I(a-&gt;b) = gm * (V(ctrlB)-V(ctrlA)).
*extends `AnalogComponent`*
```ts
constructor(a: PropertyKey, b: PropertyKey, ctrlA: PropertyKey, ctrlB: PropertyKey, transconductance: number, parasitics: Parasitics): VCCS
```
**Properties:**
- `a: PropertyKey`
- `b: PropertyKey`
- `ctrlA: PropertyKey`
- `ctrlB: PropertyKey`
- `transconductance: number`
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]`
- `stamp(ctx: StampContext): void` — Stamp into the MNA matrix.
- `updateState(voltage: (n: PropertyKey) => number): void` — Advance internal state after a successful solve.
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
