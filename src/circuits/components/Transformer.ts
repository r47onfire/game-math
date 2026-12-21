import { max, sqrt } from "lib0/math";
import { clamp } from "../../misc";
import { NodeName, StampContext } from "../Circuit";
import { Component } from "../Component";
import { Inductor } from "./Inductor";

/**
 * Higher-order pseudo-component coupling two existing Inductors, like
 * CoupledJoint couples two joints: v1 = L1 di1/dt + M di2/dt, v2 = M di1/dt +
 * L2 di2/dt with M = k sqrt(L1 L2). The inductors keep their own terminals and
 * parasitics; this stamps the coupled companion model between their ideal
 * elements. coupling is a plain mutable field, so an external system can
 * auto-couple nearby inductors by proximity and update k as they move. Add
 * after both inductors. |k| is clamped below 1 (k = 1 is singular); negative k
 * reverses the dot convention.
 */
export class Transformer extends Component {
    #g11 = 0;
    #g22 = 0;
    #g12 = 0;
    #hist = 0;
    constructor(
        public inductor1: Inductor,
        public inductor2: Inductor,
        public coupling = 0.999,
    ) {
        super();
        inductor1.transformer = this;
        inductor2.transformer = this;
    }
    /** Turns ratio sqrt(L2/L1). */
    get turnsRatio() {
        return sqrt(this.inductor2.inductance / this.inductor1.inductance);
    }
    getSimNodes() {
        return [
            this.inductor1.idealNodeA,
            this.inductor1.b,
            this.inductor2.idealNodeA,
            this.inductor2.b,
        ];
    }
    stamp(ctx: StampContext) {
        const l1 = max(this.inductor1.inductance, 1e-12);
        const l2 = max(this.inductor2.inductance, 1e-12);
        const k = clamp(this.coupling, -0.999999, 0.999999);
        const m = k * sqrt(l1 * l2);
        const det = l1 * l2 - m * m;
        const scale = (ctx.theta * ctx.dt) / det;
        const g11 = (this.#g11 = scale * l2);
        const g22 = (this.#g22 = scale * l1);
        const g12 = (this.#g12 = -scale * m);
        const hist = (this.#hist = (1 - ctx.theta) / ctx.theta);
        const a1 = this.inductor1.idealNodeA;
        const b1 = this.inductor1.b;
        const a2 = this.inductor2.idealNodeA;
        const b2 = this.inductor2.b;
        ctx.conductance(a1, b1, g11);
        ctx.conductance(a2, b2, g22);
        const ia1 = ctx.nodeIndex(a1);
        const ib1 = ctx.nodeIndex(b1);
        const ia2 = ctx.nodeIndex(a2);
        const ib2 = ctx.nodeIndex(b2);
        ctx.matrixEntry(ia1, ia2, g12);
        ctx.matrixEntry(ia1, ib2, -g12);
        ctx.matrixEntry(ib1, ia2, -g12);
        ctx.matrixEntry(ib1, ib2, g12);
        ctx.matrixEntry(ia2, ia1, g12);
        ctx.matrixEntry(ia2, ib1, -g12);
        ctx.matrixEntry(ib2, ia1, -g12);
        ctx.matrixEntry(ib2, ib1, g12);
        ctx.currentSource(
            a1,
            b1,
            this.inductor1.current +
                hist *
                    (g11 * this.inductor1.prevVoltage +
                        g12 * this.inductor2.prevVoltage),
        );
        ctx.currentSource(
            a2,
            b2,
            this.inductor2.current +
                hist *
                    (g12 * this.inductor1.prevVoltage +
                        g22 * this.inductor2.prevVoltage),
        );
    }
    updateState(voltage: (n: NodeName) => number) {
        const v1 =
            voltage(this.inductor1.idealNodeA) - voltage(this.inductor1.b);
        const v2 =
            voltage(this.inductor2.idealNodeA) - voltage(this.inductor2.b);
        const h1 =
            this.inductor1.current +
            this.#hist *
                (this.#g11 * this.inductor1.prevVoltage +
                    this.#g12 * this.inductor2.prevVoltage);
        const h2 =
            this.inductor2.current +
            this.#hist *
                (this.#g12 * this.inductor1.prevVoltage +
                    this.#g22 * this.inductor2.prevVoltage);
        this.inductor1.current = h1 + this.#g11 * v1 + this.#g12 * v2;
        this.inductor2.current = h2 + this.#g12 * v1 + this.#g22 * v2;
        this.inductor1.prevVoltage = v1;
        this.inductor2.prevVoltage = v2;
    }
}
