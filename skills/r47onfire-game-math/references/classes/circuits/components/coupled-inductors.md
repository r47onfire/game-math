# Classes

## circuits/components

### `CoupledInductors`
Pairwise coupling between two Inductors: v1 = L1 di1/dt + M di2/dt with M = k
sqrt(L1 L2). Couplings compose: an inductor may appear in many pairs, and the
connected group (found by graph walk at stamp time) is stamped as one coupled
system. coupling is mutable for proximity systems. |k| is clamped below 1;
negative k reverses the dot. Coupling an inductor to itself is a no-op, and
coupling the same pair twice forwards to the existing pair instead of
double-registering. Removing this component unregisters the coupling.
*extends `AnalogComponent`*
```ts
constructor(inductor1: Inductor, inductor2: Inductor, coupling: number): CoupledInductors
```
**Properties:**
- `inductor1: Inductor` — First coupled inductor.
- `inductor2: Inductor` — Second coupled inductor.
- `coupling: number` — Coupling coefficient k in -1..1 (clamped inside); negative reverses
the dot.
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `onRemove(): void` — Unregister this coupling from both inductors.
- `other(inductor: Inductor): Inductor` — The inductor at the other end of this coupling.
- `getSimNodes(): PropertyKey[]` — Ideal-element nodes of both coupled inductors.
- `stamp(ctx: StampContext): void` — Stamp the whole connected inductor group, once, from its first
coupling.
- `updateState(voltage: (n: PropertyKey) => number): void` — Advance the coupled group's inductor currents after a solve.
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
