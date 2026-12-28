import { NodeName, StampContext } from "../AnalogCircuit";
import { Parasitics } from "../AnalogComponent";
import { TwoTerminal } from "./TwoTerminal";

/**
 * Ideal current source pushing amps from node a to node b, with small default
 * leakage/EPC parasitics.
 */
export class CurrentSource extends TwoTerminal {
    constructor(
        a: NodeName,
        b: NodeName,
        /** Current, amps, flowing from a to b. */
        public amps: number,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { leakage: 1e-12, epc: 1e-13, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        ctx.currentSource(a, b, this.amps);
        this.current = this.amps;
    }
}
