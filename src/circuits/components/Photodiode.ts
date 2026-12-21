import { max } from "lib0/math";
import { NodeName } from "../Circuit";
import { Parasitics } from "../Component";
import { CurrentSource } from "./CurrentSource";

/**
 * Photodiode: reverse current proportional to light (0..1). It assumes it will
 * always be properly reverse-biased as it's modeled as a current source. If the
 * circuit would (in real life) forward-bias the diode at any time, this
 * approximation won't work anymore.
 */
export class Photodiode extends CurrentSource {
    #light = 0;
    constructor(
        a: NodeName,
        b: NodeName,
        public maxCurrent = 1e-3,
        parasitics: Parasitics = {},
    ) {
        super(a, b, 0, parasitics);
    }
    get light() {
        return this.#light;
    }
    set light(value: number) {
        this.#light = max(0, value);
        this.amps = -this.#light * this.maxCurrent;
    }
}
