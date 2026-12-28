# Classes

## circuits/components

### `OpAmp`
Op-amp with finite gain, output resistance, and smooth saturation: f = Vout +
Iout_Rout - Vsat_tanh(gain*(V+ - V-)/Vsat) = 0, where Iout is current into
the output terminal (branch unknown j[0]). Inputs draw no current (add
leakage resistors externally if wanted). Terminals: out, inPlus, inMinus.
*extends `NonlinearAnalogComponent`*
```ts
constructor(out: PropertyKey, inPlus: PropertyKey, inMinus: PropertyKey, gain: number, v: number, outR: number): OpAmp
```
**Properties:**
- `branchCount: number` — One branch row for the output constraint.
- `out: PropertyKey` — Output terminal node.
- `inPlus: PropertyKey` — Non-inverting input node (draws no current).
- `inMinus: PropertyKey` — Inverting input node (draws no current).
- `gain: number` — Open-loop gain
- `v: number` — Supply voltage (+/- this)
- `outR: number` — Output resistance
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]` — Terminal nodes: out, inPlus, inMinus.
- `eval(v: Dual[], j: Dual[], i: Dual[], f: Dual[], t: Dual[]): void` — Saturated output constraint; inputs draw no current.
- `prepareIteration(voltage: (n: PropertyKey) => number, branchCurrent?: number): void` — Clamp operating-point movement per Newton iteration and record
the branch current.
- `stamp(ctx: StampContext): void` — Evaluate eval() with dual numbers and stamp the linearized
Jacobian plus offset currents.
- `updateState(_voltage: (node: PropertyKey) => number, _dt: number, _branchCurrent?: number): void` — Advance internal state after a successful solve.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
