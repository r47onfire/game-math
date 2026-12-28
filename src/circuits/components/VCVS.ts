import { NodeName, StampContext } from "../AnalogCircuit";
import { AnalogComponent } from "../AnalogComponent";
import { Parasitics } from "../AnalogComponent";

/** Voltage-controlled voltage source: V(b)-V(a) = gain * (V(ctrlB)-V(ctrlA)). */
export class VCVS extends AnalogComponent {
    /** Output series resistance, ohms, from parasitics.esr. @default 1e-6 */
    esr: number;
    #row = -1;
    constructor(
        /** Output terminal, negative side: V(b) - V(a) is driven. */
        public a: NodeName,
        /** Output terminal, positive side. */
        public b: NodeName,
        /**
         * Control node, negative side: output follows gain * (V(ctrlB) -
         * V(ctrlA)).
         */
        public ctrlA: NodeName,
        /** Control node, positive side. */
        public ctrlB: NodeName,
        /** Voltage gain, dimensionless. */
        public gain: number,
        parasitics: Parasitics = {},
    ) {
        super();
        this.esr = parasitics.esr ?? 1e-6;
        this.parallelConductance = parasitics.leakage ?? 0;
    }
    /** Terminal nodes: a, b, ctrlA, ctrlB. */
    getSimNodes() {
        return [this.a, this.b, this.ctrlA, this.ctrlB];
    }
    /**
     * @internal Stamp the dependent voltage source branch row and parallel
     * leakage.
     */
    stamp(ctx: StampContext) {
        if (this.parallelConductance > 0) {
            ctx.conductance(this.a, this.b, this.parallelConductance);
        }
        const row = (this.#row = ctx.branchRow());
        ctx.voltageSource(row, this.a, this.b, 0);
        ctx.matrixEntry(row, row, this.esr);
        const ia = ctx.nodeIndex(this.ctrlA);
        const ib = ctx.nodeIndex(this.ctrlB);
        if (ia >= 0) ctx.matrixEntry(row, ia, this.gain);
        if (ib >= 0) ctx.matrixEntry(row, ib, -this.gain);
    }
    /** @internal Branch row from the last stamp, or -1 before the first stamp. */
    get row() {
        return this.#row;
    }
    /** @internal Record the branch current as the component current. */
    updateState(_v: (n: NodeName) => number, _dt: number, branch?: number) {
        if (branch !== undefined) this.current = branch;
    }
}
