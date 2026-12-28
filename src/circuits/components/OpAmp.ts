import { NodeName } from "../AnalogCircuit";
import {
    Dual,
    Dual_add_m,
    Dual_copy,
    Dual_mulS_m,
    Dual_set,
    Dual_sub_m,
    Dual_tanh_m,
} from "../dual";
import { NonlinearAnalogComponent } from "./NonlinearAnalogComponent";

/**
 * Op-amp with finite gain, output resistance, and smooth saturation: f = Vout +
 * Iout_Rout - Vsat_tanh(gain*(V+ - V-)/Vsat) = 0, where Iout is current into
 * the output terminal (branch unknown j[0]). Inputs draw no current (add
 * leakage resistors externally if wanted). Terminals: out, inPlus, inMinus.
 */
export class OpAmp extends NonlinearAnalogComponent {
    /** @internal One branch row for the output constraint. */
    override branchCount = 1;
    constructor(
        /** Output terminal node. */
        public out: NodeName,
        /** Non-inverting input node (draws no current). */
        public inPlus: NodeName,
        /** Inverting input node (draws no current). */
        public inMinus: NodeName,
        /** Open-loop gain */
        public gain = 1e5,
        /** Supply voltage (+/- this) */
        public v = 15,
        /** Output resistance */
        public outR = 100,
    ) {
        super();
    }
    /** Terminal nodes: out, inPlus, inMinus. */
    getSimNodes() {
        return [this.out, this.inPlus, this.inMinus];
    }
    /** @internal Saturated output constraint; inputs draw no current. */
    eval(v: Dual[], j: Dual[], i: Dual[], f: Dual[], t: Dual[]) {
        // t0 = gain*(V+ - V-)/Vsat, tanh into t1
        Dual_sub_m(v[1]!, v[2]!, t[0]!);
        Dual_mulS_m(t[0]!, this.gain / this.v, t[0]!);
        Dual_tanh_m(t[0]!, t[1]!);
        Dual_mulS_m(t[1]!, this.v, t[1]!);
        // f = Vout + j*Rout - saturated target
        Dual_mulS_m(j[0]!, -this.outR, f[0]!);
        Dual_add_m(f[0]!, v[0]!, f[0]!);
        Dual_sub_m(f[0]!, t[1]!, f[0]!);
        Dual_copy(j[0]!, i[0]!);
        Dual_set(i[1]!, 0);
        Dual_set(i[2]!, 0);
    }
}
