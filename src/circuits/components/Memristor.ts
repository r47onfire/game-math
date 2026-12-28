import { NodeName } from "../AnalogCircuit";
import { Dual, Dual_divS_m, Dual_neg_m, Dual_sub_m } from "../dual";
import { NonlinearAnalogComponent } from "./NonlinearAnalogComponent";
import { clamp } from "../../misc";

/** Memristor: resistance interpolates with state w in [0,1]. */
export class Memristor extends NonlinearAnalogComponent {
    /** State in 0..1: 0 is rOff, 1 is rOn. @default 0.5 */
    w = 0.5;
    constructor(
        /** First terminal node; positive current (a to b) drives w toward 1. */
        public a: NodeName,
        /** Second terminal node. */
        public b: NodeName,
        /** Resistance at w = 1, ohms. @default 100 */
        public rOn = 100,
        /** Resistance at w = 0, ohms. @default 16000 */
        public rOff = 16000,
        /**
         * State rate: dw/dt = switchingRate * current, per amp-second. @default
         * 1e4
         */
        public switchingRate = 1e4,
    ) {
        super();
    }
    /** Terminal nodes: a, b. */
    getSimNodes() {
        return [this.a, this.b];
    }
    /** Current resistance, ohms, interpolated from state w. */
    get resistance() {
        return this.rOn * this.w + this.rOff * (1 - this.w);
    }
    /** @internal Ohmic current at the current resistance. */
    eval(v: Dual[], _j: Dual[], out: Dual[]) {
        Dual_sub_m(v[0]!, v[1]!, out[0]!);
        Dual_divS_m(out[0]!, this.resistance, out[0]!);
        Dual_neg_m(out[0]!, out[1]!);
    }
    /**
     * @internal Record current and advance state w over dt seconds (clamped to
     * 0..1).
     */
    updateState(voltage: (n: NodeName) => number, dt: number) {
        const i = (voltage(this.a) - voltage(this.b)) / this.resistance;
        this.current = i;
        this.w = clamp(this.w + this.switchingRate * i * dt, 0, 1);
    }
}
