import { NodeName } from "../AnalogCircuit";
import { Dual, Dual_divS_m, Dual_neg_m, Dual_sub_m } from "../dual";
import { NonlinearAnalogComponent } from "./NonlinearAnalogComponent";
import { clamp } from "../../misc";

/** Memristor: resistance interpolates with state w in [0,1]. */
export class Memristor extends NonlinearAnalogComponent {
    w = 0.5;
    constructor(
        public a: NodeName,
        public b: NodeName,
        public rOn = 100,
        public rOff = 16000,
        public switchingRate = 1e4,
    ) {
        super();
    }
    getSimNodes() {
        return [this.a, this.b];
    }
    get resistance() {
        return this.rOn * this.w + this.rOff * (1 - this.w);
    }
    eval(v: Dual[], _j: Dual[], out: Dual[]) {
        Dual_sub_m(v[0]!, v[1]!, out[0]!);
        Dual_divS_m(out[0]!, this.resistance, out[0]!);
        Dual_neg_m(out[0]!, out[1]!);
    }
    updateState(voltage: (n: NodeName) => number, dt: number) {
        const i = (voltage(this.a) - voltage(this.b)) / this.resistance;
        this.current = i;
        this.w = clamp(this.w + this.switchingRate * i * dt, 0, 1);
    }
}
