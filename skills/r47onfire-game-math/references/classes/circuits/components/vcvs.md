# Classes

## circuits/components

### `VCVS`
Voltage-controlled voltage source: V(b)-V(a) = gain * (V(ctrlB)-V(ctrlA)).
*extends `AnalogComponent`*
```ts
constructor(a: PropertyKey, b: PropertyKey, ctrlA: PropertyKey, ctrlB: PropertyKey, gain: number, parasitics: Parasitics): VCVS
```
**Properties:**
- `esr: number` — Output series resistance, ohms, from parasitics.esr.
- `a: PropertyKey` — Output terminal, negative side: V(b) - V(a) is driven.
- `b: PropertyKey` — Output terminal, positive side.
- `ctrlA: PropertyKey` — Control node, negative side: output follows gain * (V(ctrlB) -
V(ctrlA)).
- `ctrlB: PropertyKey` — Control node, positive side.
- `gain: number` — Voltage gain, dimensionless.
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]` — Terminal nodes: a, b, ctrlA, ctrlB.
- `stamp(ctx: StampContext): void` — Stamp the dependent voltage source branch row and parallel
leakage.
- `updateState(_v: (n: PropertyKey) => number, _dt: number, branch?: number): void` — Record the branch current as the component current.
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
