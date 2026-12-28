import { isArray } from "lib0/array";
import { NodeName } from "../AnalogCircuit";
import type { DigitalCircuit } from "../DigitalCircuit";
import { DigitalComponent } from "./DigitalComponent";

/**
 * Options shared by logic gates: input inversion bubbles, delay, and output net
 * name.
 */
export interface GateOptions {
    /** Per-pin inversion bubbles, by input index. */
    invert?: readonly boolean[];
    /**
     * Delay in settle() ticks before an output change appears. 0 (default) is
     * combinational within the same settle.
     */
    delay?: number;
    /** Name for the output net. */
    output?: NodeName;
}

/**
 * Plain logic gate: configurable input count and per-pin inversion bubbles, in
 * the spirit of circuitjs1's gate options. Subclasses supply only the boolean
 * function; delay handling lives here.
 */
export abstract class Gate extends DigitalComponent {
    /** Per-pin inversion flags (1 = inverted) by input index, filled at attach. */
    invert: Uint8Array = new Uint8Array(0);
    /**
     * Delay in settle() ticks before an output change appears; 0 is
     * combinational. @default 0
     */
    delay: number;
    #rawInputs: readonly NodeName[];
    #options: GateOptions;
    #pendingValue: 0 | 1 | -1 = 0;
    #ticksLeft = 0;

    constructor(inputs: readonly NodeName[], options: GateOptions = {}) {
        super();
        this.#rawInputs = inputs;
        this.#options = options;
        this.delay = options.delay ?? 0;
    }

    /**
     * @internal Resolve input nets and inversion bubbles; allocate the output
     * net.
     */
    attach(ctx: DigitalCircuit): void {
        const raw = this.#rawInputs;
        this.inputs = new Int32Array(raw.length);
        this.invert = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) {
            this.inputs[i] = ctx.resolve(raw[i]!);
            this.invert[i] = this.#options.invert?.[i] ? 1 : 0;
        }
        this.output =
            this.#options.output !== undefined
                ? ctx.resolve(this.#options.output)
                : ctx.newDigitalNet();
    }

    /** Boolean function over already-inverted input values. */
    protected abstract compute(cir: DigitalCircuit): 0 | 1;

    /** Input i with its inversion bubble applied. */
    protected input(cir: DigitalCircuit, i: number): 0 | 1 {
        return (cir.read(this.inputs[i]!) ^ this.invert[i]!) as 0 | 1;
    }

    /** @internal Evaluate the gate, writing now or scheduling after delay ticks. */
    update(ctx: DigitalCircuit): void {
        const result = this.compute(ctx);
        if (this.delay > 0) {
            if (
                result !== ctx.read(this.output) &&
                result !== this.#pendingValue
            ) {
                this.#pendingValue = result;
                this.#ticksLeft = this.delay;
            } else if (result === ctx.read(this.output)) {
                this.#pendingValue = -1;
                this.#ticksLeft = 0;
            }
        } else {
            ctx.write(this.output, result);
        }
    }

    /** @internal Count down a pending delayed output change, once per settle(). */
    tick(cir: DigitalCircuit): void {
        if (this.#ticksLeft > 0 && --this.#ticksLeft === 0) {
            const value = this.#pendingValue;
            if (value >= 0) cir.write(this.output, value);
        }
    }
}

abstract class TotalGate extends Gate {
    abstract test: 0 | 1;
    abstract true: 0 | 1;
    abstract false: 0 | 1;
    protected compute(cir: DigitalCircuit): 0 | 1 {
        for (let i = 0; i < this.inputs.length; i++) {
            if (this.input(cir, i) === this.test) return this.true;
        }
        return this.false;
    }
}

/** AND gate: output is 1 only when every input is 1. */
export class AndGate extends TotalGate {
    /** @internal TotalGate config: input value searched for. */
    test: 0 | 1 = 0;
    /** @internal TotalGate config: output when the searched value is found. */
    true: 0 | 1 = 0;
    /** @internal TotalGate config: output when the searched value is absent. */
    false: 0 | 1 = 1;
}

/** NAND gate: output is 0 only when every input is 1. */
export class NandGate extends TotalGate {
    /** @internal TotalGate config: input value searched for. */
    test: 0 | 1 = 0;
    /** @internal TotalGate config: output when the searched value is found. */
    true: 0 | 1 = 1;
    /** @internal TotalGate config: output when the searched value is absent. */
    false: 0 | 1 = 0;
}

/** OR gate: output is 1 when any input is 1. */
export class OrGate extends TotalGate {
    /** @internal TotalGate config: input value searched for. */
    test: 0 | 1 = 1;
    /** @internal TotalGate config: output when the searched value is found. */
    true: 0 | 1 = 1;
    /** @internal TotalGate config: output when the searched value is absent. */
    false: 0 | 1 = 0;
}

/** NOR gate: output is 1 only when every input is 0. */
export class NorGate extends TotalGate {
    /** @internal TotalGate config: input value searched for. */
    test: 0 | 1 = 1;
    /** @internal TotalGate config: output when the searched value is found. */
    true: 0 | 1 = 0;
    /** @internal TotalGate config: output when the searched value is absent. */
    false: 0 | 1 = 1;
}

abstract class ParityGate extends Gate {
    abstract seed: 0 | 1;
    protected compute(cir: DigitalCircuit): 0 | 1 {
        let result = this.seed;
        for (let i = 0; i < this.inputs.length; i++) {
            result ^= this.input(cir, i);
        }
        return result as 0 | 1;
    }
}

/** XOR gate: output is the parity (odd count) of the inputs. */
export class XorGate extends ParityGate {
    /** @internal Parity seed XORed with all inputs (0 for XOR). */
    seed: 0 | 1 = 0;
}

/** XNOR gate: output is 1 when an even number of inputs are 1. */
export class XnorGate extends ParityGate {
    /** @internal Parity seed XORed with all inputs (1 for XNOR). */
    seed: 0 | 1 = 1;
}

/** NOT gate: output is the inverse of its single input. */
export class NotGate extends Gate {
    protected compute(ctx: DigitalCircuit): 0 | 1 {
        return (this.input(ctx, 0) ^ 1) as 0 | 1;
    }
}

/** Buffer gate: output follows its single input (with optional delay/inversion). */
export class DigitalBuffer extends Gate {
    protected compute(ctx: DigitalCircuit): 0 | 1 {
        return this.input(ctx, 0);
    }
}

/**
 * LUT: up to 6 inputs, truth table as a bitmask where bit i is the output when
 * the inputs (first input = LSB) form index i. A boolean array of length
 * 2^inputs is also accepted.
 */
export class LUT extends Gate {
    #table: readonly number[];

    constructor(
        inputs: readonly NodeName[],
        table: number | readonly number[],
        options: GateOptions = {},
    ) {
        super(inputs, options);
        if (typeof table === "number") {
            if (inputs.length > 5)
                throw new Error(
                    "LUT: too many inputs for single 32-bit number table",
                );
            const t = (this.#table = Array(32));
            for (let i = 0; i < 32; i++) {
                t[i] = (table >> i) & 1;
            }
        } else {
            if (!isPowerOf2(table.length))
                throw new Error("LUT: need power-of-2 length table");
            this.#table = table;
        }
    }

    protected compute(cir: DigitalCircuit): 0 | 1 {
        let index = 0;
        for (let i = 0; i < this.inputs.length; i++) {
            index |= this.input(cir, i) << i;
        }
        return this.#table[index]! ? 1 : 0;
    }
}

const isPowerOf2 = (x: number) => (x & (x - 1)) === 0;
