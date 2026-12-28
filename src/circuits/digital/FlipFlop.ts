import { NodeName } from "../AnalogCircuit";
import type { DigitalCircuit } from "../DigitalCircuit";
import { DigitalComponent } from "./DigitalComponent";

export interface DFlipFlopOptions {
    clock: NodeName;
    d: NodeName;
    enable?: NodeName;
    reset?: NodeName;
    initial?: number;
    output?: string;
}

/**
 * D flip-flop: Q captures D on the rising clock edge, gated by enable (default
 * always). Reset is asynchronous.
 */
export class DFlipFlop extends DigitalComponent {
    q = -1;
    qn = -1;
    #opts: DFlipFlopOptions;
    #clock = -1;
    #d = -1;
    #enable = -1;
    #reset = -1;
    #prevClock = 0;

    constructor(opts: DFlipFlopOptions) {
        super();
        this.#opts = opts;
    }

    attach(cir: DigitalCircuit): void {
        const opts = this.#opts;
        this.#clock = cir.resolve(opts.clock);
        this.#d = cir.resolve(opts.d);
        this.#enable =
            opts.enable !== undefined ? cir.resolve(opts.enable) : -1;
        this.#reset = opts.reset !== undefined ? cir.resolve(opts.reset) : -1;
        this.#prevClock = cir.read(this.#clock);
        this.q =
            opts.output !== undefined
                ? cir.resolve(opts.output)
                : cir.newDigitalNet();
        this.output = this.q;
        this.qn = cir.newDigitalNet();
        cir.write(this.q, opts.initial ? 1 : 0);
        cir.write(this.qn, opts.initial ? 0 : 1);
        const watched = [this.#clock];
        if (this.#reset >= 0) watched.push(this.#reset);
        this.inputs = new Int32Array(watched);
    }

    update(cir: DigitalCircuit): void {
        const clock = cir.read(this.#clock);
        const rising = this.#prevClock === 0 && clock === 1;
        this.#prevClock = clock;
        if (this.#reset >= 0 && cir.read(this.#reset) === 1) {
            cir.write(this.q, 0);
            cir.write(this.qn, 1);
        } else if (
            rising &&
            (this.#enable < 0 || cir.read(this.#enable) === 1)
        ) {
            const value = cir.read(this.#d);
            cir.write(this.q, value);
            cir.write(this.qn, (value ^ 1) as 0 | 1);
        }
    }
}
