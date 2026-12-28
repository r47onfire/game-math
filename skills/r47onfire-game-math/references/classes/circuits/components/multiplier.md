# Classes

## circuits/components

### `Multiplier`
Analog multiplier, AD633-style: W = (X1-X2)(Y1-Y2)/scale + Z, with output
resistance. Terminals: x1, x2, y1, y2, z, w.
*extends `NonlinearAnalogComponent`*
```ts
constructor(x1: PropertyKey, x2: PropertyKey, y1: PropertyKey, y2: PropertyKey, z: PropertyKey, w: PropertyKey, scale: number, outR: number): Multiplier
```
**Properties:**
- `branchCount: number` — One branch row for the output constraint.
- `x1: PropertyKey` — X differential input, positive node.
- `x2: PropertyKey` — X differential input, negative node.
- `y1: PropertyKey` — Y differential input, positive node.
- `y2: PropertyKey` — Y differential input, negative node.
- `z: PropertyKey` — Summing input node, added to the product.
- `w: PropertyKey` — Output node.
- `scale: number` — Scale voltage dividing the product, volts.
- `outR: number` — Output resistance, ohms.
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]` — Terminal nodes: x1, x2, y1, y2, z, w.
- `eval(v: Dual[], j: Dual[], i: Dual[], f: Dual[], t: Dual[]): void` — Output constraint W = (X1-X2)(Y1-Y2)/scale + Z behind outR;
inputs draw no current.
- `prepareIteration(voltage: (n: PropertyKey) => number, branchCurrent?: number): void` — Clamp operating-point movement per Newton iteration and record
the branch current.
- `stamp(ctx: StampContext): void` — Evaluate eval() with dual numbers and stamp the linearized
Jacobian plus offset currents.
- `updateState(_voltage: (node: PropertyKey) => number, _dt: number, _branchCurrent?: number): void` — Advance internal state after a successful solve.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
