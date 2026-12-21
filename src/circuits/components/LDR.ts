import { NodeName } from "../Circuit";
import { Parasitics } from "../Component";
import { Resistor } from "./Resistor";

/** Light-dependent resistor: resistance falls as light (0..1) rises. */
export class LDR extends Resistor {
    #light = 0;
    constructor(
        a: NodeName,
        b: NodeName,
        public darkResistance = 1e6,
        public litResistance = 100,
        parasitics: Parasitics = {},
    ) {
        super(a, b, darkResistance, parasitics);
    }
    get light() {
        return this.#light;
    }
    set light(value: number) {
        this.#light = value;
        // Log interpolation: decades of resistance per decade of light.
        this.resistance =
            this.darkResistance *
            Math.pow(this.litResistance / this.darkResistance, value);
    }
}
