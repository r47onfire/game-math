# Classes

## circuits/digital

### `OBUF`
Digital net -&gt; analog node, Thevenin drive toward vdd/GND.
*extends `DigitalComponent`*
```ts
constructor(node: PropertyKey, net: PropertyKey, options: BoundaryOptions): OBUF
```
**Properties:**
- `node: PropertyKey` — Analog node driven from the digital net.
- `inputs: Int32Array` — Watched net ids; changes enqueue this component. Set by attach().
- `output: number` — Primary output net id, -1 until attach() allocates or resolves it.
**Methods:**
- `attach(cir: DigitalCircuit): void` — Resolve the driven net and output resistance.
- `update(_ctx: DigitalCircuit): void` — No-op: driving happens in stamp() during the analog solve.
- `analogNodes(): PropertyKey[]` — The driven analog node.
- `stamp(ctx: StampContext, digital: DigitalCircuit): void` — Thevenin drive toward vdd (net high) or ground (net low)
through the output resistance.
- `tick(_circuit: DigitalCircuit): void` — Called once per settle() before propagation (delay ticks).
- `sample(_voltage: (node: PropertyKey) => number, _digital: DigitalCircuit): void` — Sample analog voltages after a solve.
