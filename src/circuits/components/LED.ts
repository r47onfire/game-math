import { NodeName } from "../Circuit";
import { Parasitics } from "../Component";
import { Diode } from "./Diode";

/** LED: a diode with a higher forward voltage; brightness follows current. */
export class LED extends Diode {
    constructor(
        a: NodeName,
        b: NodeName,
        public forwardVoltage = 2,
        parasitics: Parasitics = {},
    ) {
        // Is chosen so Shockley current is ~10mA at forwardVoltage.
        super(a, b, 0.01 * Math.exp(-forwardVoltage / 0.02585), 0.02585, {
            esr: 5,
            ...parasitics,
        });
    }
    /** 0..1-ish brightness from current (10mA = 1). Read after step. */
    get brightness() {
        return this.current / 0.01;
    }
}
