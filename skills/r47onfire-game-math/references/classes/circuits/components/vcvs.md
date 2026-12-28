# Classes

## circuits/components

### `VCVS`
Voltage-controlled voltage source: V(b)-V(a) = gain * (V(ctrlB)-V(ctrlA)).
*extends `AnalogComponent`*
```ts
constructor(a: PropertyKey, b: PropertyKey, ctrlA: PropertyKey, ctrlB: PropertyKey, gain: number, parasitics: Parasitics): VCVS
```
**Properties:**
- `esr: number`
- `a: PropertyKey`
- `b: PropertyKey`
- `ctrlA: PropertyKey`
- `ctrlB: PropertyKey`
- `gain: number`
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]`
- `stamp(ctx: StampContext): void` — Stamp into the MNA matrix.
- `updateState(_v: (n: PropertyKey) => number, _dt: number, branch?: number): void` — Advance internal state after a successful solve.
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
