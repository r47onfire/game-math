import { NodeName, StampContext } from "../AnalogCircuit";
import { Parasitics } from "../AnalogComponent";
import { TwoTerminal } from "./TwoTerminal";
import { abs, log, max, min } from "lib0/math";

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
        this.#temperature = value > 0 ? min(value, 2000) : 300;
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
        /** Saturation current Is at 300K, amps. @default 1e-14 */
        public saturationCurrent = 1e-14,
        /** Thermal voltage Vt at 300K, volts. @default 0.02585 */
        public thermalVoltage = 0.02585,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { esr: 0.1, esl: 1e-9, epc: 1e-12, ...parasitics });
    }
    /** Vt at the current temperature (thermalVoltage is its 300K value). */
    get #vt() {
        return this.thermalVoltage * (this.temperature / 300);
    }
    /**
     * Log(Is) at the current temperature, SPICE law around 300K. Kept in log
     * form because Is itself underflows toward 0 when cold (the Is of an LED at
     * 77K is nearing subnormals) while Is * exp(v/Vt) is still an ordinary
     * current -- capping v/Vt at 80 instead made cold junctions stop conducting
     * entirely.
     */
    get #logIs() {
        const t = this.temperature;
        return (
            log(max(this.saturationCurrent, 1e-300)) +
            3 * log(t / 300) +
            (this.bandgapAtTemperature / 8.617e-5) * (1 / 300 - 1 / t)
        );
    }
    /** Is * exp(v/Vt), evaluated in log form so cold junctions still conduct. */
    #forwardCurrent(v: number) {
        return Math.exp(min(this.#logIs + v / this.#vt, 50));
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        this.#internalA = a;
        this.#internalB = b;
        const v = this.#operatingVoltage;
        const iForward = this.#forwardCurrent(v);
        const i = iForward - Math.exp(min(this.#logIs, 50));
        const g = iForward / this.#vt;
        ctx.conductance(a, b, g);
        ctx.currentSource(a, b, i - g * v);
    }
    /** @internal SPICE pn-junction voltage limiting for the Newton iteration. */
    prepareIteration(voltage: (n: NodeName) => number) {
        // SPICE pn-junction voltage limiting.
        const v = this.#internalA
            ? voltage(this.#internalA) - voltage(this.#internalB)
            : 0;
        const vt = this.#vt;
        const vOld = this.#operatingVoltage;
        const vCrit = vt * (log(vt / Math.SQRT2) - this.#logIs);
        if (v > vCrit && abs(v - vOld) > 2 * vt) {
            // The SPICE crawl from vOld advances ~Vt per iteration, which at
            // cryogenic Vt never reaches Vf within the iteration budget; jump
            // at least to vCrit, where the linearized conductance is sane.
            this.#operatingVoltage = max(
                vCrit,
                vOld > 0
                    ? vOld + vt * (2 + log((v - vOld) / vt - 1))
                    : vt * log(v / vt),
            );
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
        this.current = this.#forwardCurrent(v) - Math.exp(min(this.#logIs, 50));
    }
}
