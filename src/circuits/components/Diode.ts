import { NodeName, StampContext } from "../Circuit";
import { Parasitics } from "../Component";
import { TwoTerminal } from "./TwoTerminal";
import { abs, log, min, pow } from "lib0/math";

/**
 * Diode, Shockley model linearized each Newton iteration, junction on an
 * internal node behind its series resistance.
 */
export class Diode extends TwoTerminal {
    #temperature = 300;
    /**
     * Junction temperature, kelvin. Vt = kT/q and Is follows the standard SPICE
     * temperature law, so Vf falls ~2mV/K as it heats -- a diode is a usable
     * temperature sensor at fixed current.
     */
    get temperature() {
        return this.#temperature;
    }
    set temperature(value: number) {
        this.#temperature = value > 0 ? value : 300;
    }
    /** Bandgap energy at 300K, eV (silicon 1.12; LEDs higher). */
    bandgap = 1.12;
    /** Bandgap temperature coefficient, eV/K (Varshni, linearized). */
    bandgapTempco = -4e-4;
    /** Bandgap at the current temperature, eV. */
    get bandgapAtTemperature() {
        return this.bandgap + this.bandgapTempco * (this.temperature - 300);
    }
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
    /** Vt at the current temperature (thermalVoltage is its 300K value). */
    get #vt() {
        return this.thermalVoltage * (this.temperature / 300);
    }
    /** Is at the current temperature, SPICE law around 300K. */
    get #is() {
        const t = this.temperature;
        return (
            this.saturationCurrent *
            pow(t / 300, 3) *
            Math.exp((this.bandgapAtTemperature / 8.617e-5) * (1 / 300 - 1 / t))
        );
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        this.#internalA = a;
        this.#internalB = b;
        const v = this.#operatingVoltage;
        const expTerm = Math.exp(min(v / this.#vt, 80));
        const i = this.#is * (expTerm - 1);
        const g = (this.#is * expTerm) / this.#vt;
        ctx.conductance(a, b, g);
        ctx.currentSource(a, b, i - g * v);
    }
    prepareIteration(voltage: (n: NodeName) => number) {
        // SPICE pn-junction voltage limiting.
        const v = this.#internalA
            ? voltage(this.#internalA) - voltage(this.#internalB)
            : 0;
        const vt = this.#vt;
        const vOld = this.#operatingVoltage;
        const vCrit = vt * log(vt / (Math.SQRT2 * this.#is));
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
        this.current = this.#is * (Math.exp(min(v / this.#vt, 80)) - 1);
    }
}
