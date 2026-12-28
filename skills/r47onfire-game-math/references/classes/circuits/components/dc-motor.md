# Classes

## circuits/components

### `DCMotor`
DC motor on a joint (revolute for a wheel/hinge, the joint's relative angular
velocity is the shaft speed; or prismatic for a voice coil): winding
resistance plus back-EMF ke * omegaRel electrically, torque or force kt *
current applied equal-and- opposite to the joint's two bodies after each
circuit step. Run the circuit via AnalogCircuitPlugin so torque lands
before the physics velocity solver. Does not simulate cogging or torque
ripple due to a commutator or iron rotor.
*extends `TwoTerminal`*
```ts
constructor<T>(a: PropertyKey, b: PropertyKey, joint: Joint<T> | undefined, windingR: number, kT: number, kE: number, parasitics: Parasitics): DCMotor<T>
```
**Properties:**
- `joint: Joint<T> | undefined` — Joint whose two bodies the motor drives; undefined means electrical
behavior only.
- `windingR: number` — Winding resistance, ohms.
- `kT: number` — Torque constant
- `kE: number` — Back-EMF constant
- `esr: number` — Equivalent series resistance, ohms.
- `esl: number` — Equivalent series inductance, henries.
- `epc: number` — Equivalent parallel capacitance, farads.
- `leakage: number` — Parallel leakage conductance, mhos.
- `a: PropertyKey` — First terminal node.
- `b: PropertyKey` — Second terminal node.
- `theta: number`
- `seriesResistance: number` — Parasitic series resistance (ohms). Regularizes loops/shorts.
- `parallelConductance: number` — Parasitic parallel leakage conductance (mhos).
- `current: number` — Current through the component from its first terminal, after a step.
**Methods:**
- `stampIdeal(ctx: StampContext, a: PropertyKey, b: PropertyKey): void`
- `updateIdealState(voltage: (n: PropertyKey) => number, dt: number, a: PropertyKey, b: PropertyKey): void`
- `getSimNodes(): PropertyKey[]` — Terminal nodes, plus internal parasitic nodes when ESR/ESL are present.
- `stamp(ctx: StampContext): void` — Stamp the parasitics and the ideal element between its internal
nodes.
- `updateState(voltage: (n: PropertyKey) => number, dt: number, branchCurrent?: number): void` — Advance parasitic state, derive terminal current, and update
the ideal element.
- `prepareIteration(_voltage: (node: PropertyKey) => number, _branchCurrent?: number): void` — Newton hook: current node voltages before re-stamping.
- `onRemove(): void` — Called when removed from a circuit; unregister hooks.
