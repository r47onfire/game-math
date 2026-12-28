import { NodeName, StampContext } from "../AnalogCircuit";
import { Parasitics } from "../AnalogComponent";
import { CoupledInductors, InductorGroup } from "./CoupledInductors";
import { TwoTerminal } from "./TwoTerminal";

/**
 * Inductor, trapezoidal companion model. current is real state. No iron core,
 * so no saturation possible.
 */
export class Inductor extends TwoTerminal {
    /** Pairwise couplings registered by {@link CoupledInductors}. */
    couplings: CoupledInductors[] = [];
    /** @internal Previous ideal-element voltage, for coupled stamping. */
    prevVoltage = 0;
    #model = new InductorGroup();
    constructor(
        a: NodeName,
        b: NodeName,
        /** Inductance, henries. */
        public inductance: number,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { esr: 0.01, epc: 1e-12, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, _a: NodeName, _b: NodeName) {
        if (this.couplings.length > 0) return; // Coupled group stamps the model.
        this.#model.stamp(ctx, [this]);
    }
    protected updateIdealState(voltage: (n: NodeName) => number) {
        if (this.couplings.length > 0) return;
        this.#model.update(voltage);
    }
}
