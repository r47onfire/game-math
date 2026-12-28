# Classes

## circuits/digital

### `IBUF`
Analog node -&gt; digital net, with threshold and hysteresis.
*extends `DigitalComponent`*
```ts
constructor(node: PropertyKey, options: BoundaryOptions): IBUF
```
**Properties:**
- `node: PropertyKey` — Analog node sampled into the digital net.
- `inputs: Int32Array` — Watched net ids; changes enqueue this component. Set by attach().
- `output: number` — Primary output net id, -1 until attach() allocates or resolves it.
**Methods:**
- `attach(cir: DigitalCircuit): void` — Take thresholds from options/circuit and allocate the output
net.
- `update(_cir: DigitalCircuit): void` — No-op: sampling happens in sample() after the analog solve.
- `analogNodes(): PropertyKey[]` — The sampled analog node.
- `stamp(ctx: StampContext): void` — Stamp only the tiny input leakage conductance to ground.
- `sample(voltage: (node: PropertyKey) => number, cir: DigitalCircuit): void` — Write the output net from the node voltage, with hysteresis.
- `tick(_circuit: DigitalCircuit): void` — Called once per settle() before propagation (delay ticks).
