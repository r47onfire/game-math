import { NodeName, StampContext } from "../AnalogCircuit";
import { Parasitics } from "../AnalogComponent";
import { TwoTerminal } from "./TwoTerminal";

/**
 * Ideal voltage source holding V(b) - V(a) = volts, with small default ESR/ESL
 * parasitics.
 */
export class VoltageSource extends TwoTerminal {
    #row = -1;
    constructor(
        a: NodeName,
        b: NodeName,
        /** Voltage, volts: V(b) - V(a). */
        public volts: number,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { esr: 1e-6, esl: 1e-9, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        ctx.voltageSource((this.#row = ctx.branchRow()), a, b, this.volts);
    }
    /** @internal Branch row from the last stamp, or -1 before the first stamp. */
    get row() {
        return this.#row;
    }
}
