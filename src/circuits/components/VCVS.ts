import { NodeName, StampContext } from "../AnalogCircuit";
import { AnalogComponent } from "../AnalogComponent";
import { Parasitics } from "../AnalogComponent";

/** Voltage-controlled voltage source: V(b)-V(a) = gain * (V(ctrlB)-V(ctrlA)). */
export class VCVS extends AnalogComponent {
    esr: number;
    #row = -1;
    constructor(
        public a: NodeName,
        public b: NodeName,
        public ctrlA: NodeName,
        public ctrlB: NodeName,
        public gain: number,
        parasitics: Parasitics = {},
    ) {
        super();
        this.esr = parasitics.esr ?? 1e-6;
        this.parallelConductance = parasitics.leakage ?? 0;
    }
    getSimNodes() {
        return [this.a, this.b, this.ctrlA, this.ctrlB];
    }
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
    get row() {
        return this.#row;
    }
    updateState(_v: (n: NodeName) => number, _dt: number, branch?: number) {
        if (branch !== undefined) this.current = branch;
    }
}
