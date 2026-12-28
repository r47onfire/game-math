import { isArray } from "lib0/array";
import { NodeName } from "../AnalogCircuit";
import type { DigitalCircuit } from "../DigitalCircuit";
import { DigitalComponent } from "./DigitalComponent";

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
    invert: Uint8Array = new Uint8Array(0);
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

    tick(cir: DigitalCircuit): void {
        if (this.#ticksLeft > 0 && --this.#ticksLeft === 0) {
            const value = this.#pendingValue;
            if (value >= 0) cir.write(this.output, value as 0 | 1);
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

export class AndGate extends TotalGate {
    test: 0 | 1 = 0;
    true: 0 | 1 = 0;
    false: 0 | 1 = 1;
}

export class NandGate extends TotalGate {
    test: 0 | 1 = 0;
    true: 0 | 1 = 1;
    false: 0 | 1 = 0;
}

export class OrGate extends TotalGate {
    test: 0 | 1 = 1;
    true: 0 | 1 = 1;
    false: 0 | 1 = 0;
}

export class NorGate extends TotalGate {
    test: 0 | 1 = 1;
    true: 0 | 1 = 0;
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

export class XorGate extends ParityGate {
    seed: 0 | 1 = 0;
}

export class XnorGate extends ParityGate {
    seed: 0 | 1 = 1;
}

export class NotGate extends Gate {
    protected compute(ctx: DigitalCircuit): 0 | 1 {
        return (this.input(ctx, 0) ^ 1) as 0 | 1;
    }
}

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
    #table: readonly (0 | 1)[];

    constructor(
        inputs: readonly NodeName[],
        table: number | readonly (0 | 1)[],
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
                t[i] = (table >> (32 - i)) & 1;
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
        return this.#table[index]!;
    }
}

const isPowerOf2 = (x: number) => (x & (x - 1)) === 0;
