import { NodeName, StampContext } from "../AnalogCircuit";
import { Parasitics } from "../AnalogComponent";
import { TwoTerminal } from "./TwoTerminal";

/**
 * Capacitor, trapezoidal companion model. voltageAcross is real state: preset
 * it before stepping for a pre-charged capacitor.
 */
export class Capacitor extends TwoTerminal {
    /**
     * Voltage across the ideal element, volts. Real state: preset it to
     * pre-charge. @default 0
     */
    voltageAcross = 0;
    #prevCurrent = 0;
    #g = 0;
    constructor(
        a: NodeName,
        b: NodeName,
        /** Capacitance, farads. */
        public capacitance: number,
        parasitics: Parasitics = {},
    ) {
        // ESR/ESL of a typical electrolytic-ish part; the ESR is what
        // dissipates trapezoidal ringing across stiff sources.
        super(a, b, { esr: 0.05, esl: 1e-8, leakage: 1e-9, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        const g = this.capacitance / (ctx.theta * ctx.dt);
        ctx.conductance(a, b, g);
        ctx.currentSource(
            b,
            a,
            g * this.voltageAcross +
                ((1 - ctx.theta) / ctx.theta) * this.#prevCurrent,
        );
        this.#g = g;
    }
    protected updateIdealState(
        voltage: (n: NodeName) => number,
        _dt: number,
        a: NodeName,
        b: NodeName,
    ) {
        const v = voltage(a) - voltage(b);
        // Must match the stamp's history term: i = g*(v - vPrev)
        // - ((1-theta)/theta)*iPrev. The trapezoidal form (coefficient 1)
        // is only correct at theta = 0.5.
        const i =
            this.#g * (v - this.voltageAcross) -
            ((1 - this.theta) / this.theta) * this.#prevCurrent;
        this.#prevCurrent = i;
        this.voltageAcross = v;
        if (this.esr === 0 && this.esl === 0) this.current = i;
    }
}
