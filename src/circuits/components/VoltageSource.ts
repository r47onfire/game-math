import { NodeName, StampContext } from "../AnalogCircuit";
import { Parasitics } from "../AnalogComponent";
import { TwoTerminal } from "./TwoTerminal";

export class VoltageSource extends TwoTerminal {
    #row = -1;
    constructor(
        a: NodeName,
        b: NodeName,
        public volts: number,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { esr: 1e-6, esl: 1e-9, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        ctx.voltageSource((this.#row = ctx.branchRow()), a, b, this.volts);
    }
    get row() {
        return this.#row;
    }
}
