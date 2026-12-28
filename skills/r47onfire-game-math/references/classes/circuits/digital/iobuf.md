# Classes

## circuits/digital

### `IOBUF`
Bidirectional pad: enable=1 drives the net onto the analog node, enable=0 is
high-Z and the pad samples the node into the net. The shared digital net is
`output`, valid after attach.
*extends `DigitalComponent`*
```ts
constructor(node: PropertyKey, enable: PropertyKey, options: BoundaryOptions): IOBUF
```
**Properties:**
- `node: PropertyKey` — Analog pad node, driven or sampled depending on enable.
- `inputs: Int32Array` — Watched net ids; changes enqueue this component. Set by attach().
- `output: number` — Primary output net id, -1 until attach() allocates or resolves it.
**Methods:**
- `attach(cir: DigitalCircuit): void` — Resolve enable/output nets and take thresholds from
options/circuit.
- `update(): void` — No-op: drive/sample happen in stamp()/sample().
- `analogNodes(): PropertyKey[]` — The pad analog node.
- `stamp(ctx: StampContext, digital: DigitalCircuit): void` — Drive the pad when enabled; otherwise stamp only input leakage.
- `sample(voltage: (node: PropertyKey) => number, digital: DigitalCircuit): void` — When not enabled, write the net from the pad voltage, with
hysteresis.
- `tick(_circuit: DigitalCircuit): void` — Called once per settle() before propagation (delay ticks).
