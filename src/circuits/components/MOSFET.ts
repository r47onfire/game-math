import { NodeName } from "../AnalogCircuit";
import {
    Dual,
    Dual_addS_m,
    Dual_mul_m,
    Dual_mulS_m,
    Dual_set,
    Dual_sub_m,
    Dual_subS_m,
} from "../dual";
import { NonlinearAnalogComponent } from "./NonlinearAnalogComponent";

/** MOSFET, level-1 square law. Terminals: drain, gate, source. */
export class MOSFET extends NonlinearAnalogComponent {
    constructor(
        /** Drain terminal node. */
        public drain: NodeName,
        /** Gate terminal node (draws no current). */
        public gate: NodeName,
        /** Source terminal node. */
        public source: NodeName,
        /** Threshold voltage magnitude, volts. @default 1 */
        public thresholdVoltage = 1,
        /** Square-law coefficient Kp, amps per volt squared. @default 1e-4 */
        public transconductance = 1e-4,
        /** Channel-length modulation lambda, per volt. @default 0.02 */
        public lambda = 0.02,
        /** True for PMOS (all signs flipped); false is NMOS. @default false */
        public pmos = false,
    ) {
        super();
    }
    /** Terminal nodes: drain, gate, source. */
    getSimNodes() {
        return [this.drain, this.gate, this.source];
    }
    /** @internal Level-1 square-law drain current; gate current is zero. */
    eval(v: Dual[], _j: Dual[], out: Dual[], _f: Dual[], t: Dual[]) {
        const s = this.pmos ? -1 : 1;
        // t0 = vgs, t1 = vds, t2 = overdrive
        Dual_sub_m(v[1]!, v[2]!, t[0]!);
        Dual_mulS_m(t[0]!, s, t[0]!);
        Dual_sub_m(v[0]!, v[2]!, t[1]!);
        Dual_mulS_m(t[1]!, s, t[1]!);
        Dual_subS_m(t[0]!, this.thresholdVoltage, t[2]!);
        const id = out[0]!;
        if (t[2]!.val <= 0) {
            Dual_set(id, 0);
        } else if (t[1]!.val < t[2]!.val) {
            // Linear: Kp*(2*over*vds - vds^2)*(1+lambda*vds)
            Dual_mul_m(t[2]!, t[1]!, t[3]!);
            Dual_mulS_m(t[3]!, 2, t[3]!);
            Dual_mul_m(t[1]!, t[1]!, t[4]!);
            Dual_sub_m(t[3]!, t[4]!, id);
            Dual_mulS_m(id, this.transconductance, id);
            Dual_mulS_m(t[1]!, this.lambda, t[3]!);
            Dual_addS_m(t[3]!, 1, t[3]!);
            Dual_mul_m(id, t[3]!, id);
        } else {
            // Saturation: Kp*over^2*(1+lambda*vds)
            Dual_mul_m(t[2]!, t[2]!, id);
            Dual_mulS_m(id, this.transconductance, id);
            Dual_mulS_m(t[1]!, this.lambda, t[3]!);
            Dual_addS_m(t[3]!, 1, t[3]!);
            Dual_mul_m(id, t[3]!, id);
        }
        Dual_set(out[1]!, 0);
        Dual_mulS_m(id, -s, out[2]!);
        Dual_mulS_m(id, s, id);
    }
}
