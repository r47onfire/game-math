import { NodeName, StampContext } from "../AnalogCircuit";
import { AnalogComponent, Parasitics } from "../AnalogComponent";

/**
 * Two-terminal base. The ideal element sits between internal nodes: a
 * --[ESL]--[ESR]-- ideal -- b, with EPC across the ideal element. Subclasses
 * implement stampIdeal between the internal nodes.
 */
export abstract class TwoTerminal extends AnalogComponent {
    /** Equivalent series resistance, ohms. */
    esr: number;
    /** Equivalent series inductance, henries. */
    esl: number;
    /** Equivalent parallel capacitance, farads. */
    epc: number;
    /** Parallel leakage conductance, mhos. */
    leakage: number;
    #eslCurrent = 0;
    #eslVoltage = 0;
    #epcVoltage = 0;
    #epcCurrent = 0;

    constructor(
        /** First terminal node. */
        public a: NodeName,
        /** Second terminal node. */
        public b: NodeName,
        parasitics: Parasitics = {},
    ) {
        super();
        this.esr = parasitics.esr ?? 0;
        this.esl = parasitics.esl ?? 0;
        this.epc = parasitics.epc ?? 0;
        this.leakage = parasitics.leakage ?? 0;
    }

    // Internal nodes are derived from the current terminals/parasitics, not
    // frozen at construction, so rewiring a/b or tweaking esr/esl between
    // steps takes effect instead of silently keeping the old topology.
    #symA: symbol | undefined;
    #symMid: symbol | undefined;
    #nodeA(): NodeName {
        return this.esr > 0 || this.esl > 0
            ? (this.#symA ??= Symbol("$comp#a"))
            : this.a;
    }
    #nodeMid(): NodeName {
        return this.esl > 0 ? (this.#symMid ??= Symbol("$comp#m")) : this.a;
    }

    /** @internal Node on the ideal-element side of the series parasitics. */
    get idealNodeA(): NodeName {
        return this.#nodeA();
    }

    /** Terminal nodes, plus internal parasitic nodes when ESR/ESL are present. */
    getSimNodes() {
        const nodes = [this.a, this.b];
        const nodeA = this.#nodeA();
        const nodeMid = this.#nodeMid();
        if (nodeA !== this.a) nodes.push(nodeA);
        if (nodeMid !== this.a) nodes.push(nodeMid);
        return nodes;
    }

    protected abstract stampIdeal(
        ctx: StampContext,
        a: NodeName,
        b: NodeName,
    ): void;

    /**
     * @internal Stamp the parasitics and the ideal element between its internal
     * nodes.
     */
    stamp(ctx: StampContext) {
        this.theta = ctx.theta;
        const nodeA = this.#nodeA();
        const nodeMid = this.#nodeMid();
        if (this.leakage > 0) ctx.conductance(this.a, this.b, this.leakage);
        if (this.esl > 0) {
            // a --[ESL]--> mid --[ESR]--> ideal
            const g = (ctx.theta * ctx.dt) / this.esl;
            ctx.conductance(this.a, nodeMid, g);
            ctx.currentSource(
                this.a,
                nodeMid,
                this.#eslCurrent +
                    ((g * (1 - ctx.theta)) / ctx.theta) * this.#eslVoltage,
            );
            this.#seriesG = g;
            ctx.conductance(nodeMid, nodeA, 1 / Math.max(this.esr, 1e-12));
        } else if (this.esr > 0) {
            ctx.conductance(this.a, nodeA, 1 / this.esr);
        }
        if (this.epc > 0) {
            const g = this.epc / (ctx.theta * ctx.dt);
            ctx.conductance(nodeA, this.b, g);
            ctx.currentSource(
                this.b,
                nodeA,
                g * this.#epcVoltage +
                    ((1 - ctx.theta) / ctx.theta) * this.#epcCurrent,
            );
            this.#epcG = g;
        }
        this.stampIdeal(ctx, nodeA, this.b);
    }
    #seriesG = 0;
    #epcG = 0;
    protected theta = 0.6;

    /**
     * @internal Advance parasitic state, derive terminal current, and update
     * the ideal element.
     */
    updateState(
        voltage: (n: NodeName) => number,
        dt: number,
        branchCurrent?: number,
    ) {
        const nodeA = this.#nodeA();
        const nodeMid = this.#nodeMid();
        if (this.esl > 0) {
            const v = voltage(this.a) - voltage(nodeMid);
            this.#eslCurrent =
                this.#seriesG * v +
                this.#eslCurrent +
                ((this.#seriesG * (1 - this.theta)) / this.theta) *
                    this.#eslVoltage;
            this.#eslVoltage = v;
            this.current = this.#eslCurrent;
        } else if (this.esr > 0) {
            this.current = (voltage(this.a) - voltage(nodeA)) / this.esr;
        } else if (branchCurrent !== undefined) {
            // No series parasitic to derive current from; use the branch row.
            this.current = branchCurrent;
        }
        if (this.epc > 0) {
            const v = voltage(nodeA) - voltage(this.b);
            this.#epcCurrent =
                this.#epcG * (v - this.#epcVoltage) -
                ((1 - this.theta) / this.theta) * this.#epcCurrent;
            this.#epcVoltage = v;
        }
        this.updateIdealState(voltage, dt, nodeA, this.b);
    }

    protected updateIdealState(
        _voltage: (n: NodeName) => number,
        _dt: number,
        _a: NodeName,
        _b: NodeName,
    ): void {}
}
