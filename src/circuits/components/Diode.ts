import { NodeName, StampContext } from "../Circuit";
import { Parasitics } from "../Component";
import { TwoTerminal } from "./TwoTerminal";
import { abs, log, min } from "lib0/math";

/**
 * Diode, Shockley model linearized each Newton iteration, junction on an
 * internal node behind its series resistance.
 */
export class Diode extends TwoTerminal {
    #operatingVoltage = 0.6;
    #internalA: NodeName = "";
    #internalB: NodeName = "";
    constructor(
        a: NodeName,
        b: NodeName,
        public saturationCurrent = 1e-14,
        public thermalVoltage = 0.02585,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { esr: 0.1, esl: 1e-9, epc: 1e-12, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        this.#internalA = a;
        this.#internalB = b;
        const v = this.#operatingVoltage;
        const expTerm = Math.exp(min(v / this.thermalVoltage, 80));
        const i = this.saturationCurrent * (expTerm - 1);
        const g = (this.saturationCurrent * expTerm) / this.thermalVoltage;
        ctx.conductance(a, b, g);
        ctx.currentSource(a, b, i - g * v);
    }
    prepareIteration(voltage: (n: NodeName) => number) {
        // SPICE pn-junction voltage limiting.
        const v = this.#internalA
            ? voltage(this.#internalA) - voltage(this.#internalB)
            : 0;
        const vt = this.thermalVoltage;
        const vOld = this.#operatingVoltage;
        const vCrit = vt * log(vt / (Math.SQRT2 * this.saturationCurrent));
        if (v > vCrit && abs(v - vOld) > 2 * vt) {
            this.#operatingVoltage =
                vOld > 0
                    ? vOld + vt * (2 + log((v - vOld) / vt - 1))
                    : vt * log(v / vt);
        } else {
            this.#operatingVoltage = v;
        }
    }
    protected updateIdealState(
        voltage: (n: NodeName) => number,
        _dt: number,
        a: NodeName,
        b: NodeName,
    ) {
        this.#operatingVoltage = voltage(a) - voltage(b);
        const v = this.#operatingVoltage;
        this.current =
            this.saturationCurrent *
            (Math.exp(min(v / this.thermalVoltage, 80)) - 1);
    }
}
