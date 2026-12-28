# Classes

## circuits/digital

### `NandGate`
NAND gate: output is 0 only when every input is 1.
*extends `TotalGate`*
```ts
constructor(inputs: readonly PropertyKey[], options: GateOptions): NandGate
```
**Properties:**
- `test: 0 | 1` — TotalGate config: input value searched for.
- `true: 0 | 1` — TotalGate config: output when the searched value is found.
- `false: 0 | 1` — TotalGate config: output when the searched value is absent.
- `invert: Uint8Array` — Per-pin inversion flags (1 = inverted) by input index, filled at attach.
- `delay: number` — Delay in settle() ticks before an output change appears; 0 is
combinational.
- `inputs: Int32Array` — Watched net ids; changes enqueue this component. Set by attach().
- `output: number` — Primary output net id, -1 until attach() allocates or resolves it.
**Methods:**
- `compute(cir: DigitalCircuit): 0 | 1` — Boolean function over already-inverted input values.
- `attach(ctx: DigitalCircuit): void` — Resolve input nets and inversion bubbles; allocate the output
net.
- `input(cir: DigitalCircuit, i: number): 0 | 1` — Input i with its inversion bubble applied.
- `update(ctx: DigitalCircuit): void` — Evaluate the gate, writing now or scheduling after delay ticks.
- `tick(cir: DigitalCircuit): void` — Count down a pending delayed output change, once per settle().
- `analogNodes(): PropertyKey[]` — Analog nodes this component touches.
- `stamp(_ctx: StampContext, _digital: DigitalCircuit): void` — Stamp into the analog MNA matrix.
- `sample(_voltage: (node: PropertyKey) => number, _digital: DigitalCircuit): void` — Sample analog voltages after a solve.
