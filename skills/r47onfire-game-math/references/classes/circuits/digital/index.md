# circuits/digital

| Class | Description |
|-------|-------------|
| [IBUF](ibuf.md) | Analog node -> digital net, with threshold and hysteresis. |
| [OBUF](obuf.md) | Digital net -> analog node, Thevenin drive toward vdd/GND. |
| [IOBUF](iobuf.md) | Bidirectional pad: enable=1 drives the net onto the analog node, enable=0 is
high-Z and the pad samples the node into the net. The shared digital net is
`output`, valid after attach. |
| [BRAM](bram.md) | Block RAM: synchronous write on rising clock edge when writeEnable,
asynchronous read (dataOut follows address combinationally). `dataOut` net
ids are valid after the component is added to a circuit; read/write offer
numeric preload/inspection. |
| [DigitalComponent](digital-component.md) | One digital element inside a DigitalCircuit, mirroring AnalogComponent on the
analog side. Subclasses declare the nets they watch (`inputs`, resolved at
attach time) and how they evaluate; the circuit owns net storage and the
dirty queue, and calls evaluate() when a watched net changes.

User components work the same way: subclass, set `inputs` in the constructor
(or in attach(), after allocating an output), read/write nets through the
context in evaluate(). |
| [DFlipFlop](d-flip-flop.md) | D flip-flop: Q captures D on the rising clock edge, gated by enable (default
always). Reset is asynchronous. |
| [Gate](gate.md) | Plain logic gate: configurable input count and per-pin inversion bubbles, in
the spirit of circuitjs1's gate options. Subclasses supply only the boolean
function; delay handling lives here. |
| [AndGate](and-gate.md) | AND gate: output is 1 only when every input is 1. |
| [NandGate](nand-gate.md) | NAND gate: output is 0 only when every input is 1. |
| [OrGate](or-gate.md) | OR gate: output is 1 when any input is 1. |
| [NorGate](nor-gate.md) | NOR gate: output is 1 only when every input is 0. |
| [XorGate](xor-gate.md) | XOR gate: output is the parity (odd count) of the inputs. |
| [XnorGate](xnor-gate.md) | XNOR gate: output is 1 when an even number of inputs are 1. |
| [NotGate](not-gate.md) | NOT gate: output is the inverse of its single input. |
| [DigitalBuffer](digital-buffer.md) | Buffer gate: output follows its single input (with optional delay/inversion). |
| [LUT](lut.md) | LUT: up to 6 inputs, truth table as a bitmask where bit i is the output when
the inputs (first input = LSB) form index i. A boolean array of length
2^inputs is also accepted. |