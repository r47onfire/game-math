import { NodeName } from "../AnalogCircuit";
import {
    Dual,
    Dual_add_m,
    Dual_addS_m,
    Dual_divS_m,
    Dual_expClamped_m,
    Dual_mulS_m,
    Dual_neg_m,
    Dual_sub_m,
    Dual_subS_m,
} from "../dual";
import { NonlinearAnalogComponent } from "./NonlinearAnalogComponent";

/** Zener diode: forward Shockley plus reverse breakdown. */
export class ZenerDiode extends NonlinearAnalogComponent {
    constructor(
        public anode: NodeName,
        public cathode: NodeName,
        public breakdownVoltage = 5.1,
        public breakdownCurrent = 1e-3,
        public zenerResistance = 10,
        public saturationCurrent = 1e-14,
    ) {
        super();
    }
    getSimNodes() {
        return [this.anode, this.cathode];
    }
    eval(v: Dual[], _j: Dual[], out: Dual[], _f: Dual[], t: Dual[]) {
        const vt = 0.02585;
        Dual_sub_m(v[0]!, v[1]!, t[0]!);
        const vdVal = t[0]!.val;
        Dual_divS_m(t[0]!, vt, out[0]!);
        Dual_expClamped_m(out[0]!, out[0]!);
        Dual_subS_m(out[0]!, 1, out[0]!);
        Dual_mulS_m(out[0]!, this.saturationCurrent, out[0]!);
        if (vdVal < -this.breakdownVoltage) {
            Dual_subS_m(out[0]!, this.breakdownCurrent, out[0]!);
            Dual_addS_m(t[0]!, this.breakdownVoltage, t[1]!);
            Dual_divS_m(t[1]!, this.zenerResistance, t[1]!);
            Dual_add_m(out[0]!, t[1]!, out[0]!);
        }
        Dual_neg_m(out[0]!, out[1]!);
    }
}
