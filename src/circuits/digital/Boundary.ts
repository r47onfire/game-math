import { GROUND, NodeName, StampContext } from "../AnalogCircuit";
import type { DigitalCircuit } from "../DigitalCircuit";
import { DigitalComponent } from "./DigitalComponent";

export interface BoundaryOptions {
    threshold?: number;
    hysteresis?: number;
    outputResistance?: number;
    /** IBUF input conductance to ground, mhos. @default 1e-9 */
    inputConductance?: number;
    /** Name for the digital net. */
    net?: string;
}

/**
 * Boundary cells where digital logic meets the analog circuit, named after
 * Xilinx FPGA primitives. Defaults come from DigitalCircuitOptions unless
 * overridden per cell; the circuit passes its defaults via the context defaults
 * at attach time (see DigitalCircuitOptions).
 */

/** Analog node -> digital net, with threshold and hysteresis. */
export class IBUF extends DigitalComponent {
    node: NodeName;
    #options: BoundaryOptions;
    #threshold = 0;
    #hysteresis = 0;
    #conductance = 1e-9;

    constructor(node: NodeName, options: BoundaryOptions = {}) {
        super();
        this.node = node;
        this.#options = options;
    }

    attach(cir: DigitalCircuit): void {
        this.#threshold = this.#options.threshold ?? cir.threshold;
        this.#hysteresis = this.#options.hysteresis ?? cir.hysteresis;
        this.#conductance =
            this.#options.inputConductance ?? cir.inputConductance;
        this.output =
            this.#options.net !== undefined
                ? cir.resolve(this.#options.net)
                : cir.newDigitalNet();
    }

    update(_cir: DigitalCircuit): void {}

    analogNodes(): NodeName[] {
        return [this.node];
    }

    stamp(ctx: StampContext): void {
        // High impedance, tiny leakage only.
        ctx.conductance(this.node, GROUND, this.#conductance);
    }

    sample(voltage: (node: NodeName) => number, cir: DigitalCircuit): void {
        const v = voltage(this.node);
        const half = this.#hysteresis / 2;
        if (v > this.#threshold + half) cir.write(this.output, 1);
        else if (v < this.#threshold - half) cir.write(this.output, 0);
        // Inside the band: keep previous value (hysteresis).
    }
}

/** Digital net -> analog node, Thevenin drive toward vdd/GND. */
export class OBUF extends DigitalComponent {
    node: NodeName;
    #net: NodeName;
    #options: BoundaryOptions;
    #resistance = 50;

    constructor(node: NodeName, net: NodeName, options: BoundaryOptions = {}) {
        super();
        this.node = node;
        this.#net = net;
        this.#options = options;
    }

    attach(cir: DigitalCircuit): void {
        this.#resistance =
            this.#options.outputResistance ?? cir.outputResistance;
        this.output = cir.resolve(this.#net);
        this.inputs = new Int32Array([this.output]);
    }

    update(_ctx: DigitalCircuit): void {}

    analogNodes(): NodeName[] {
        return [this.node];
    }

    stamp(ctx: StampContext, digital: DigitalCircuit): void {
        // Thevenin: conductance to ground + current injection so the
        // open-circuit node voltage is vdd (high) or 0 (low).
        const g = 1 / this.#resistance;
        ctx.conductance(this.node, GROUND, g);
        if (digital.read(this.output) === 1) {
            ctx.currentSource(GROUND, this.node, g * digital.vdd);
        }
    }
}

/**
 * Bidirectional pad: enable=1 drives the net onto the analog node, enable=0 is
 * high-Z and the pad samples the node into the net. The shared digital net is
 * `output`, valid after attach.
 */
export class IOBUF extends DigitalComponent {
    node: NodeName;
    #enableRef: NodeName;
    #options: BoundaryOptions;
    #enable = -1;
    #threshold = 0;
    #hysteresis = 0;
    #resistance = 50;
    #conductance = 1e-9;

    constructor(
        node: NodeName,
        enable: NodeName,
        options: BoundaryOptions = {},
    ) {
        super();
        this.node = node;
        this.#enableRef = enable;
        this.#options = options;
    }

    attach(cir: DigitalCircuit): void {
        this.#threshold = this.#options.threshold ?? cir.threshold;
        this.#hysteresis = this.#options.hysteresis ?? cir.hysteresis;
        this.#resistance =
            this.#options.outputResistance ?? cir.outputResistance;
        this.#conductance =
            this.#options.inputConductance ?? cir.inputConductance;
        this.#enable = cir.resolve(this.#enableRef);
        this.output =
            this.#options.net !== undefined
                ? cir.resolve(this.#options.net)
                : cir.newDigitalNet();
        this.inputs = new Int32Array([this.#enable]);
    }

    update() {}

    analogNodes(): NodeName[] {
        return [this.node];
    }

    stamp(ctx: StampContext, digital: DigitalCircuit): void {
        if (digital.read(this.#enable) === 1) {
            const g = 1 / this.#resistance;
            ctx.conductance(this.node, GROUND, g);
            if (digital.read(this.output) === 1) {
                ctx.currentSource(GROUND, this.node, g * digital.vdd);
            }
        } else {
            ctx.conductance(this.node, GROUND, this.#conductance);
        }
    }

    sample(voltage: (node: NodeName) => number, digital: DigitalCircuit): void {
        if (digital.read(this.#enable) === 1) return;
        const v = voltage(this.node);
        const half = this.#hysteresis / 2;
        if (v > this.#threshold + half) digital.write(this.output, 1);
        else if (v < this.#threshold - half) digital.write(this.output, 0);
    }
}
