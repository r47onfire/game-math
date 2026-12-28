# Classes

## circuits/components

### `Memristor`
Memristor: resistance interpolates with state w in [0,1].
*extends `NonlinearAnalogComponent`*
```ts
constructor(a: PropertyKey, b: PropertyKey, rOn: number, rOff: number, switchingRate: number): Memristor
```
**Properties:**
- `w: number` — State in 0..1: 0 is rOff, 1 is rOn.
- `a: PropertyKey` — First terminal node; positive current (a to b) drives w toward 1.
- `b: PropertyKey` — Second terminal node.
- `rOn: number` — Resistance at w = 1, ohms.
- `rOff: number` — Resistance at w = 0, ohms.
- `switchingRate: number` — State rate: dw/dt = switchingRate * current, per amp-second.
- `branchCount: number` — Extra constraint rows (voltage-defined behavior: op-amp output,
multiplier output, wire). Each adds a branch-current unknown j.
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `getSimNodes(): PropertyKey[]` — Terminal nodes: a, b.
- `eval(v: Dual[], _j: Dual[], out: Dual[]): void` — Ohmic current at the current resistance.
- `updateState(voltage: (n: PropertyKey) => number, dt: number): void` — Record current and advance state w over dt seconds (clamped to
0..1).
- `prepareIteration(voltage: (n: PropertyKey) => number, branchCurrent?: number): void` — Clamp operating-point movement per Newton iteration and record
the branch current.
- `stamp(ctx: StampContext): void` — Evaluate eval() with dual numbers and stamp the linearized
Jacobian plus offset currents.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
