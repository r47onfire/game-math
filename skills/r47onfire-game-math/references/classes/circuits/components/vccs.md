# Classes

## circuits/components

### `VCCS`
Voltage-controlled current source: I(a-&gt;b) = gm * (V(ctrlB)-V(ctrlA)).
*extends `AnalogComponent`*
```ts
constructor(a: PropertyKey, b: PropertyKey, ctrlA: PropertyKey, ctrlB: PropertyKey, transconductance: number, parasitics: Parasitics): VCCS
```
**Properties:**
- `a: PropertyKey` — Output terminal the current flows from.
- `b: PropertyKey` — Output terminal the current flows to.
- `ctrlA: PropertyKey` — Control node, negative side: current follows V(ctrlB) - V(ctrlA).
- `ctrlB: PropertyKey` — Control node, positive side.
- `transconductance: number` — Transconductance gm, amps per volt (mhos).
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]` — Terminal nodes: a, b, ctrlA, ctrlB.
- `stamp(ctx: StampContext): void` — Stamp the dependent current source and parallel leakage.
- `updateState(voltage: (n: PropertyKey) => number): void` — Record the output current from the control voltage.
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
