# Classes

## circuits/components

### `BJT`
BJT, Ebers-Moll transport model. Terminals: collector, base, emitter.
*extends `NonlinearAnalogComponent`*
```ts
constructor(collector: PropertyKey, base: PropertyKey, emitter: PropertyKey, saturationCurrent: number, betaForward: number, betaReverse: number, pnp: boolean): BJT
```
**Properties:**
- `collector: PropertyKey` — Collector terminal node.
- `base: PropertyKey` — Base terminal node.
- `emitter: PropertyKey` — Emitter terminal node.
- `saturationCurrent: number` — Saturation current Is, amps.
- `betaForward: number` — Forward current gain.
- `betaReverse: number` — Reverse current gain.
- `pnp: boolean` — True for PNP (all signs flipped); false is NPN.
- `branchCount: number` — Extra constraint rows (voltage-defined behavior: op-amp output,
multiplier output, wire). Each adds a branch-current unknown j.
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]` — Terminal nodes: collector, base, emitter.
- `eval(v: Dual[], _j: Dual[], out: Dual[], _f: Dual[], t: Dual[]): void` — Ebers-Moll currents into collector, base, and emitter.
- `prepareIteration(voltage: (n: PropertyKey) => number, branchCurrent?: number): void` — Clamp operating-point movement per Newton iteration and record
the branch current.
- `stamp(ctx: StampContext): void` — Evaluate eval() with dual numbers and stamp the linearized
Jacobian plus offset currents.
- `updateState(_voltage: (node: PropertyKey) => number, _dt: number, _branchCurrent?: number): void` — Advance internal state after a successful solve.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
