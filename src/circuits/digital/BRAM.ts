import { NodeName } from "../AnalogCircuit";
import type { DigitalCircuit } from "../DigitalCircuit";
import { DigitalComponent } from "./DigitalComponent";

/** Options for BRAM: clock, address/data-in/write-enable nets, and word count. */
export interface BRAMOptions {
    /** Clock net; writes happen on its rising edge. */
    CK: NodeName;
    /** Address net bits, first entry = LSB. */
    A: readonly NodeName[];
    /** Data-in net bits, first entry = LSB. */
    DI: readonly NodeName[];
    /** Write enable */
    WE: NodeName;
    /** Defaults to 2^A.length. */
    length?: number;
}

/**
 * Block RAM: synchronous write on rising clock edge when writeEnable,
 * asynchronous read (dataOut follows address combinationally). `dataOut` net
 * ids are valid after the component is added to a circuit; read/write offer
 * numeric preload/inspection.
 */
export class BRAM extends DigitalComponent {
    /** Data-out net ids, LSB first; valid after attach. */
    DO: number[] = [];
    /** Stored words, directly readable/writable (see also peek/poke). */
    values: Uint32Array;
    #opts: BRAMOptions;
    #clock = -1;
    #prevClock = 0;
    #addrBits: number;
    #width: number;
    #dataOutIds = new Int32Array(0);
    #circuit: DigitalCircuit | undefined;

    constructor(opts: BRAMOptions) {
        super();
        this.#opts = opts;
        this.#addrBits = opts.A.length;
        this.#width = opts.DI.length;
        this.values = new Uint32Array(opts.length ?? 1 << opts.A.length);
    }

    /** @internal Resolve nets and allocate data-out nets. */
    attach(cir: DigitalCircuit): void {
        this.#circuit = cir;
        const opts = this.#opts;
        this.#prevClock = cir.read((this.#clock = cir.resolve(opts.CK)));
        // inputs layout: address bits, then dataIn bits, then writeEnable,
        // then clock (watched so edges are seen).
        const count = this.#addrBits + this.#width + 2;
        this.inputs = new Int32Array(count);
        for (let i = 0; i < this.#addrBits; i++) {
            this.inputs[i] = cir.resolve(opts.A[i]!);
        }
        for (let i = 0; i < this.#width; i++) {
            this.inputs[this.#addrBits + i] = cir.resolve(opts.DI[i]!);
        }
        this.inputs[count - 2] = cir.resolve(opts.WE);
        this.inputs[count - 1] = this.#clock;
        this.#dataOutIds = new Int32Array(this.#width);
        this.DO = [];
        for (let i = 0; i < this.#width; i++) {
            this.#dataOutIds[i] = cir.newDigitalNet();
            this.DO.push(this.#dataOutIds[i]!);
        }
        this.output = this.#dataOutIds[0] ?? -1;
    }

    /** Read the word at an address (wraps modulo the word count). */
    peek(address: number): number {
        return this.values[address % this.values.length]!;
    }

    /**
     * Write a word at an address (wraps modulo the word count) and enqueue
     * re-evaluation.
     */
    poke(address: number, value: number): void {
        this.values[address % this.values.length] = value;
        this.#circuit?.enqueue(this);
    }

    /**
     * @internal Synchronous write on rising clock edge with WE, asynchronous
     * read to DO.
     */
    update(ctx: DigitalCircuit): void {
        const clock = ctx.read(this.#clock);
        const rising = this.#prevClock === 0 && clock === 1;
        this.#prevClock = clock;
        let address = 0;
        for (let i = 0; i < this.#addrBits; i++) {
            address |= ctx.read(this.inputs[i]!) << i;
        }
        const len = this.values.length;
        // Synchronous write.
        if (rising && ctx.read(this.inputs[this.inputs.length - 2]!) === 1) {
            let din = 0;
            for (let i = 0; i < this.#width; i++) {
                din |= ctx.read(this.inputs[this.#addrBits + i]!) << i;
            }
            this.values[address % len] = din;
        }
        // Asynchronous read.
        const word = this.values[address % len]!;
        for (let i = 0; i < this.#width; i++) {
            ctx.write(this.#dataOutIds[i]!, (word >> i) & 1);
        }
    }
}
