# Classes

## circuits/digital

### `DigitalComponent`
One digital element inside a DigitalCircuit, mirroring AnalogComponent on the
analog side. Subclasses declare the nets they watch (`inputs`, resolved at
attach time) and how they evaluate; the circuit owns net storage and the
dirty queue, and calls evaluate() when a watched net changes.

User components work the same way: subclass, set `inputs` in the constructor
(or in attach(), after allocating an output), read/write nets through the
context in evaluate().
```ts
constructor(): DigitalComponent
```
**Properties:**
- `inputs: Int32Array` — Watched net ids; changes enqueue this component. Set by attach().
- `output: number` — Primary output net id, -1 until attach() allocates or resolves it.
**Methods:**
- `attach(_circuit: DigitalCircuit): void` — Called once when added to a circuit: resolve net references, allocate
outputs, record initial state. Override to customize; call super first in
case the base behavior (none) ever grows.
- `update(circuit: DigitalCircuit): void` — Recompute outputs from inputs. Called from the dirty queue.
- `tick(_circuit: DigitalCircuit): void` — Called once per settle() before propagation (delay ticks).
- `analogNodes(): PropertyKey[]` — Analog nodes this component touches.
- `stamp(_ctx: StampContext, _digital: DigitalCircuit): void` — Stamp into the analog MNA matrix.
- `sample(_voltage: (node: PropertyKey) => number, _digital: DigitalCircuit): void` — Sample analog voltages after a solve.
