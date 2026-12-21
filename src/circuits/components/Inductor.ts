import { NodeName, StampContext } from "../Circuit";
import { Parasitics } from "../Component";
import { TwoTerminal } from "./TwoTerminal";

/** Inductor, trapezoidal companion model. current is real state. */
export class Inductor extends TwoTerminal {
    #prevVoltage = 0;
    #g = 0;
    constructor(
        a: NodeName,
        b: NodeName,
        public inductance: number,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { esr: 0.01, epc: 1e-12, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        const g = (ctx.theta * ctx.dt) / this.inductance;
        ctx.conductance(a, b, g);
        ctx.currentSource(
            a,
            b,
            this.current +
                ((g * (1 - ctx.theta)) / ctx.theta) * this.#prevVoltage,
        );
        this.#g = g;
    }
    protected updateIdealState(
        voltage: (n: NodeName) => number,
        _dt: number,
        a: NodeName,
        b: NodeName,
    ) {
        const v = voltage(a) - voltage(b);
        if (this.esr === 0 && this.esl === 0) {
            // dt/L * (theta*v + (1-theta)*vPrev); g is theta*dt/L.
            this.current +=
                this.#g * v +
                ((this.#g * (1 - this.theta)) / this.theta) * this.#prevVoltage;
        }
        this.#prevVoltage = v;
    }
}
