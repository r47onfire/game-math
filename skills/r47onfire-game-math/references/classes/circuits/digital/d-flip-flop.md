# Classes

## circuits/digital

### `DFlipFlop`
D flip-flop: Q captures D on the rising clock edge, gated by enable (default
always). Reset is asynchronous.
*extends `DigitalComponent`*
```ts
constructor(opts: DFlipFlopOptions): DFlipFlop
```
**Properties:**
- `q: number` — Q output net id, -1 until attach.
- `qn: number` — Inverted Q output net id, -1 until attach.
- `inputs: Int32Array` — Watched net ids; changes enqueue this component. Set by attach().
- `output: number` — Primary output net id, -1 until attach() allocates or resolves it.
**Methods:**
- `attach(cir: DigitalCircuit): void` — Resolve nets, allocate Q/QN, and write the initial value.
- `update(cir: DigitalCircuit): void` — Asynchronous reset, else capture D on a rising clock edge when
enabled.
- `tick(_circuit: DigitalCircuit): void` — Called once per settle() before propagation (delay ticks).
- `analogNodes(): PropertyKey[]` — Analog nodes this component touches.
- `stamp(_ctx: StampContext, _digital: DigitalCircuit): void` — Stamp into the analog MNA matrix.
- `sample(_voltage: (node: PropertyKey) => number, _digital: DigitalCircuit): void` — Sample analog voltages after a solve.
