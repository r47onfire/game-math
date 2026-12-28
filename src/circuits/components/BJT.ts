import { NodeName } from "../AnalogCircuit";
import {
    Dual,
    Dual_add_m,
    Dual_expClamped_m,
    Dual_mulS_m,
    Dual_sub_m,
    Dual_subS_m,
} from "../dual";
import { NonlinearAnalogComponent } from "./NonlinearAnalogComponent";

/** BJT, Ebers-Moll transport model. Terminals: collector, base, emitter. */
export class BJT extends NonlinearAnalogComponent {
    constructor(
        /** Collector terminal node. */
        public collector: NodeName,
        /** Base terminal node. */
        public base: NodeName,
        /** Emitter terminal node. */
        public emitter: NodeName,
        /** Saturation current Is, amps. @default 1e-16 */
        public saturationCurrent = 1e-16,
        /** Forward current gain. @default 100 */
        public betaForward = 100,
        /** Reverse current gain. @default 1 */
        public betaReverse = 1,
        /** True for PNP (all signs flipped); false is NPN. @default false */
        public pnp = false,
    ) {
        super();
    }
    /** Terminal nodes: collector, base, emitter. */
    getSimNodes() {
        return [this.collector, this.base, this.emitter];
    }
    /** @internal Ebers-Moll currents into collector, base, and emitter. */
    eval(v: Dual[], _j: Dual[], out: Dual[], _f: Dual[], t: Dual[]) {
        const s = this.pnp ? -1 : 1;
        const vt = 0.02585;
        const is = this.saturationCurrent;
        // t0 = ebe-1, t1 = ebc-1
        Dual_sub_m(v[1]!, v[2]!, t[0]!);
        Dual_mulS_m(t[0]!, s / vt, t[0]!);
        Dual_expClamped_m(t[0]!, t[0]!);
        Dual_subS_m(t[0]!, 1, t[0]!);
        Dual_sub_m(v[1]!, v[0]!, t[1]!);
        Dual_mulS_m(t[1]!, s / vt, t[1]!);
        Dual_expClamped_m(t[1]!, t[1]!);
        Dual_subS_m(t[1]!, 1, t[1]!);
        // ic into out[0], ib into out[1]
        Dual_mulS_m(t[1]!, is / this.betaReverse, t[2]!);
        Dual_mulS_m(t[0]!, is, out[0]!);
        Dual_sub_m(out[0]!, t[2]!, out[0]!);
        Dual_mulS_m(t[0]!, is / this.betaForward, out[1]!);
        Dual_add_m(out[1]!, t[2]!, out[1]!);
        Dual_add_m(out[0]!, out[1]!, out[2]!);
        Dual_mulS_m(out[2]!, -s, out[2]!);
        Dual_mulS_m(out[0]!, s, out[0]!);
        Dual_mulS_m(out[1]!, s, out[1]!);
    }
}
