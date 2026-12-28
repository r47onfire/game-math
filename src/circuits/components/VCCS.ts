import { NodeName, StampContext } from "../AnalogCircuit";
import { AnalogComponent } from "../AnalogComponent";
import { Parasitics } from "../AnalogComponent";

/** Voltage-controlled current source: I(a->b) = gm * (V(ctrlB)-V(ctrlA)). */
export class VCCS extends AnalogComponent {
    constructor(
        /** Output terminal the current flows from. */
        public a: NodeName,
        /** Output terminal the current flows to. */
        public b: NodeName,
        /** Control node, negative side: current follows V(ctrlB) - V(ctrlA). */
        public ctrlA: NodeName,
        /** Control node, positive side. */
        public ctrlB: NodeName,
        /** Transconductance gm, amps per volt (mhos). */
        public transconductance: number,
        parasitics: Parasitics = {},
    ) {
        super();
        this.parallelConductance = parasitics.leakage ?? 1e-12;
    }
    /** Terminal nodes: a, b, ctrlA, ctrlB. */
    getSimNodes() {
        return [this.a, this.b, this.ctrlA, this.ctrlB];
    }
    /** @internal Stamp the dependent current source and parallel leakage. */
    stamp(ctx: StampContext) {
        if (this.parallelConductance > 0) {
            ctx.conductance(this.a, this.b, this.parallelConductance);
        }
        const ia = ctx.nodeIndex(this.a);
        const ib = ctx.nodeIndex(this.b);
        const ca = ctx.nodeIndex(this.ctrlA);
        const cb = ctx.nodeIndex(this.ctrlB);
        const g = this.transconductance;
        if (ia >= 0 && cb >= 0) ctx.matrixEntry(ia, cb, -g);
        if (ia >= 0 && ca >= 0) ctx.matrixEntry(ia, ca, g);
        if (ib >= 0 && cb >= 0) ctx.matrixEntry(ib, cb, g);
        if (ib >= 0 && ca >= 0) ctx.matrixEntry(ib, ca, -g);
    }
    /** @internal Record the output current from the control voltage. */
    updateState(voltage: (n: NodeName) => number) {
        this.current =
            this.transconductance * (voltage(this.ctrlB) - voltage(this.ctrlA));
    }
}
