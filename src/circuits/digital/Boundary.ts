import { GROUND, NodeName, StampContext } from "../AnalogCircuit";
import type { DigitalCircuit } from "../DigitalCircuit";
import { DigitalComponent } from "./DigitalComponent";

/**
 * Per-cell overrides for IBUF/OBUF/IOBUF; unset fields take the DigitalCircuit
 * defaults.
 */
export interface BoundaryOptions {
    /** Switching threshold, volts. @default circuit threshold */
    threshold?: number;
    /** Hysteresis band, total width in volts. @default circuit hysteresis */
    hysteresis?: number;
    /** Drive output resistance, ohms. @default circuit outputResistance */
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
    /** Analog node sampled into the digital net. */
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

    /**
     * @internal Take thresholds from options/circuit and allocate the output
     * net.
     */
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

    /** @internal No-op: sampling happens in sample() after the analog solve. */
    update(_cir: DigitalCircuit): void {}

    /** @internal The sampled analog node. */
    analogNodes(): NodeName[] {
        return [this.node];
    }

    /** @internal Stamp only the tiny input leakage conductance to ground. */
    stamp(ctx: StampContext): void {
        // High impedance, tiny leakage only.
        ctx.conductance(this.node, GROUND, this.#conductance);
    }

    /** @internal Write the output net from the node voltage, with hysteresis. */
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
    /** Analog node driven from the digital net. */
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

    /** @internal Resolve the driven net and output resistance. */
    attach(cir: DigitalCircuit): void {
        this.#resistance =
            this.#options.outputResistance ?? cir.outputResistance;
        this.output = cir.resolve(this.#net);
        this.inputs = new Int32Array([this.output]);
    }

    /** @internal No-op: driving happens in stamp() during the analog solve. */
    update(_ctx: DigitalCircuit): void {}

    /** @internal The driven analog node. */
    analogNodes(): NodeName[] {
        return [this.node];
    }

    /**
     * @internal Thevenin drive toward vdd (net high) or ground (net low)
     * through the output resistance.
     */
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
    /** Analog pad node, driven or sampled depending on enable. */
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

    /**
     * @internal Resolve enable/output nets and take thresholds from
     * options/circuit.
     */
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

    /** @internal No-op: drive/sample happen in stamp()/sample(). */
    update() {}

    /** @internal The pad analog node. */
    analogNodes(): NodeName[] {
        return [this.node];
    }

    /** @internal Drive the pad when enabled; otherwise stamp only input leakage. */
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

    /**
     * @internal When not enabled, write the net from the pad voltage, with
     * hysteresis.
     */
    sample(voltage: (node: NodeName) => number, digital: DigitalCircuit): void {
        if (digital.read(this.#enable) === 1) return;
        const v = voltage(this.node);
        const half = this.#hysteresis / 2;
        if (v > this.#threshold + half) digital.write(this.output, 1);
        else if (v < this.#threshold - half) digital.write(this.output, 0);
    }
}
