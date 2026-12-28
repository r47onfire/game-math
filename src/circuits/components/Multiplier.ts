import { NodeName } from "../AnalogCircuit";
import {
    Dual,
    Dual_add_m,
    Dual_copy,
    Dual_divS_m,
    Dual_mul_m,
    Dual_mulS_m,
    Dual_set,
    Dual_sub_m,
} from "../dual";
import { NonlinearAnalogComponent } from "./NonlinearAnalogComponent";

/**
 * Analog multiplier, AD633-style: W = (X1-X2)(Y1-Y2)/scale + Z, with output
 * resistance. Terminals: x1, x2, y1, y2, z, w.
 */
export class Multiplier extends NonlinearAnalogComponent {
    /** @internal One branch row for the output constraint. */
    override branchCount = 1;
    constructor(
        /** X differential input, positive node. */
        public x1: NodeName,
        /** X differential input, negative node. */
        public x2: NodeName,
        /** Y differential input, positive node. */
        public y1: NodeName,
        /** Y differential input, negative node. */
        public y2: NodeName,
        /** Summing input node, added to the product. */
        public z: NodeName,
        /** Output node. */
        public w: NodeName,
        /** Scale voltage dividing the product, volts. @default 10 */
        public scale = 10,
        /** Output resistance, ohms. @default 100 */
        public outR = 100,
    ) {
        super();
    }
    /** Terminal nodes: x1, x2, y1, y2, z, w. */
    getSimNodes() {
        return [this.x1, this.x2, this.y1, this.y2, this.z, this.w];
    }
    /**
     * @internal Output constraint W = (X1-X2)(Y1-Y2)/scale + Z behind outR;
     * inputs draw no current.
     */
    eval(v: Dual[], j: Dual[], i: Dual[], f: Dual[], t: Dual[]) {
        Dual_sub_m(v[0]!, v[1]!, t[0]!);
        Dual_sub_m(v[2]!, v[3]!, t[1]!);
        Dual_mul_m(t[0]!, t[1]!, t[2]!);
        Dual_divS_m(t[2]!, this.scale, t[2]!);
        Dual_add_m(t[2]!, v[4]!, t[2]!);
        // f = Vw + j*Rout - ((X diff)(Y diff)/scale + Z)
        Dual_mulS_m(j[0]!, -this.outR, f[0]!);
        Dual_add_m(f[0]!, v[5]!, f[0]!);
        Dual_sub_m(f[0]!, t[2]!, f[0]!);
        for (let k = 0; k < 5; k++) Dual_set(i[k]!, 0);
        Dual_copy(j[0]!, i[5]!);
    }
}
