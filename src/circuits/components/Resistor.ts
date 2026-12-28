import { NodeName, StampContext } from "../AnalogCircuit";
import { Parasitics } from "../AnalogComponent";
import { TwoTerminal } from "./TwoTerminal";
import { max } from "lib0/math";

/**
 * Resistor between nodes a and b, with small default ESR/ESL/EPC parasitics. 0
 * ohms is a micro-ohm wire, not infinite conductance.
 */
export class Resistor extends TwoTerminal {
    constructor(
        a: NodeName,
        b: NodeName,
        /** Resistance, ohms. */
        public resistance: number,
        parasitics: Parasitics = {},
    ) {
        // A wire (0 ohms) is a micro-ohm, not infinite conductance.
        super(a, b, { esr: 1e-6, esl: 1e-9, epc: 1e-13, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        ctx.conductance(a, b, 1 / max(this.resistance, 1e-12));
    }
    protected updateIdealState(voltage: (n: NodeName) => number) {
        if (this.esr === 0 && this.esl === 0) {
            this.current =
                (voltage(this.a) - voltage(this.b)) /
                max(this.resistance, 1e-12);
        }
    }
}
