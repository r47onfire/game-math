# Classes

## circuits/digital

### `BRAM`
Block RAM: synchronous write on rising clock edge when writeEnable,
asynchronous read (dataOut follows address combinationally). `dataOut` net
ids are valid after the component is added to a circuit; read/write offer
numeric preload/inspection.
*extends `DigitalComponent`*
```ts
constructor(opts: BRAMOptions): BRAM
```
**Properties:**
- `DO: number[]` — Data-out net ids, LSB first; valid after attach.
- `values: Uint32Array` — Stored words, directly readable/writable (see also peek/poke).
- `inputs: Int32Array` — Watched net ids; changes enqueue this component. Set by attach().
- `output: number` — Primary output net id, -1 until attach() allocates or resolves it.
**Methods:**
- `attach(cir: DigitalCircuit): void` — Resolve nets and allocate data-out nets.
- `peek(address: number): number` — Read the word at an address (wraps modulo the word count).
- `poke(address: number, value: number): void` — Write a word at an address (wraps modulo the word count) and enqueue
re-evaluation.
- `update(ctx: DigitalCircuit): void` — Synchronous write on rising clock edge with WE, asynchronous
read to DO.
- `tick(_circuit: DigitalCircuit): void` — Called once per settle() before propagation (delay ticks).
- `analogNodes(): PropertyKey[]` — Analog nodes this component touches.
- `stamp(_ctx: StampContext, _digital: DigitalCircuit): void` — Stamp into the analog MNA matrix.
- `sample(_voltage: (node: PropertyKey) => number, _digital: DigitalCircuit): void` — Sample analog voltages after a solve.
