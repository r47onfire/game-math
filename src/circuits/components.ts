import { abs, log, max, min } from "lib0/math";
import { Component, NodeName, StampContext } from "./Circuit";

/**
 * Parasitic elements every real component has, modeled explicitly: ESR
 * (equivalent series resistance), ESL (equivalent series inductance), EPC
 * (equivalent parallel capacitance), plus parallel leakage. These are also the
 * simulator's damping/regularization mechanism: a capacitor that gets a
 * low-impedance voltage source step change rings through its ESL and dissipates
 * in its ESR instead of trapezoidal ringing forever, and loops/shorts solve
 * finite.
 */
export interface Parasitics {
    /** Equivalent series resistance, ohms. */
    esr?: number;
    /** Equivalent series inductance, henries. */
    esl?: number;
    /** Equivalent parallel capacitance, farads. */
    epc?: number;
    /** Parallel leakage conductance, mhos. */
    leakage?: number;
}

let componentCount = 0;

/**
 * Two-terminal base. The ideal element sits between internal nodes: a
 * --[ESL]--[ESR]-- ideal -- b, with EPC across the ideal element. Subclasses
 * implement stampIdeal between the internal nodes.
 */
export abstract class TwoTerminal extends Component {
    /** Equivalent series resistance, ohms. */
    esr: number;
    /** Equivalent series inductance, henries. */
    esl: number;
    /** Equivalent parallel capacitance, farads. */
    epc: number;
    /** Parallel leakage conductance, mhos. */
    leakage: number;
    #id = componentCount++;
    #nodeA: NodeName;
    #nodeB: NodeName;
    #nodeMid: NodeName;
    #eslCurrent = 0;
    #eslVoltage = 0;
    #epcVoltage = 0;
    #epcCurrent = 0;

    constructor(
        public a: NodeName,
        public b: NodeName,
        parasitics: Parasitics = {},
    ) {
        super();
        this.esr = parasitics.esr ?? 0;
        this.esl = parasitics.esl ?? 0;
        this.epc = parasitics.epc ?? 0;
        this.leakage = parasitics.leakage ?? 0;
        this.#nodeA = this.esr > 0 || this.esl > 0 ? `comp#${this.#id}a` : a;
        this.#nodeMid = this.esl > 0 ? `comp#${this.#id}m` : a;
        this.#nodeB = b;
    }

    getSimNodes() {
        const nodes = [this.a, this.b];
        if (this.#nodeA !== this.a) nodes.push(this.#nodeA);
        if (this.#nodeMid !== this.a) nodes.push(this.#nodeMid);
        return nodes;
    }

    protected abstract stampIdeal(
        ctx: StampContext,
        a: NodeName,
        b: NodeName,
    ): void;

    stamp(ctx: StampContext) {
        this.theta = ctx.theta;
        if (this.leakage > 0) ctx.conductance(this.a, this.b, this.leakage);
        if (this.esl > 0) {
            // a --[ESL]--> mid --[ESR]--> ideal
            const g = (ctx.theta * ctx.dt) / this.esl;
            ctx.conductance(this.a, this.#nodeMid, g);
            ctx.currentSource(
                this.a,
                this.#nodeMid,
                this.#eslCurrent +
                    ((g * (1 - ctx.theta)) / ctx.theta) * this.#eslVoltage,
            );
            this.#seriesG = g;
            ctx.conductance(
                this.#nodeMid,
                this.#nodeA,
                1 / Math.max(this.esr, 1e-12),
            );
        } else if (this.esr > 0) {
            ctx.conductance(this.a, this.#nodeA, 1 / this.esr);
        }
        if (this.epc > 0) {
            const g = this.epc / (ctx.theta * ctx.dt);
            ctx.conductance(this.#nodeA, this.#nodeB, g);
            ctx.currentSource(
                this.#nodeB,
                this.#nodeA,
                g * this.#epcVoltage +
                    ((1 - ctx.theta) / ctx.theta) * this.#epcCurrent,
            );
            this.#epcG = g;
        }
        this.stampIdeal(ctx, this.#nodeA, this.#nodeB);
    }
    #seriesG = 0;
    #epcG = 0;
    protected theta = 0.6;

    updateState(voltage: (n: NodeName) => number, dt: number) {
        if (this.esl > 0) {
            const v = voltage(this.a) - voltage(this.#nodeMid);
            this.#eslCurrent =
                this.#seriesG * v +
                this.#eslCurrent +
                ((this.#seriesG * (1 - this.theta)) / this.theta) *
                    this.#eslVoltage;
            this.#eslVoltage = v;
            this.current = this.#eslCurrent;
        } else if (this.esr > 0) {
            this.current = (voltage(this.a) - voltage(this.#nodeA)) / this.esr;
        }
        if (this.epc > 0) {
            const v = voltage(this.#nodeA) - voltage(this.#nodeB);
            this.#epcCurrent =
                this.#epcG * v -
                (this.#epcG * this.#epcVoltage + this.#epcCurrent);
            this.#epcVoltage = v;
        }
        this.updateIdealState(voltage, dt, this.#nodeA, this.#nodeB);
    }

    protected updateIdealState(
        _voltage: (n: NodeName) => number,
        _dt: number,
        _a: NodeName,
        _b: NodeName,
    ): void {}
}

export class Resistor extends TwoTerminal {
    constructor(
        a: NodeName,
        b: NodeName,
        public resistance: number,
        parasitics: Parasitics = {},
    ) {
        // A wire (0 ohms) is a micro-ohm, not infinite conductance.
        super(a, b, { esr: 1e-6, esl: 1e-9, epc: 1e-13, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        ctx.conductance(a, b, 1 / max(this.resistance, 1e-12));
    }
    protected updateIdealState(voltage: (n: NodeName) => number) {
        if (this.esr === 0 && this.esl === 0) {
            this.current =
                (voltage(this.a) - voltage(this.b)) /
                max(this.resistance, 1e-12);
        }
    }
}

export class VoltageSource extends TwoTerminal {
    constructor(
        a: NodeName,
        b: NodeName,
        public volts: number,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { esr: 1e-6, esl: 1e-9, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        ctx.voltageSource(ctx.branchRow(), a, b, this.volts);
    }
}

export class CurrentSource extends TwoTerminal {
    constructor(
        a: NodeName,
        b: NodeName,
        public amps: number,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { leakage: 1e-12, epc: 1e-13, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        ctx.currentSource(a, b, this.amps);
        this.current = this.amps;
    }
}

/**
 * Capacitor, trapezoidal companion model. voltageAcross is real state: preset
 * it before stepping for a pre-charged capacitor.
 */
export class Capacitor extends TwoTerminal {
    voltageAcross = 0;
    #prevCurrent = 0;
    #g = 0;
    constructor(
        a: NodeName,
        b: NodeName,
        public capacitance: number,
        parasitics: Parasitics = {},
    ) {
        // ESR/ESL of a typical electrolytic-ish part; the ESR is what
        // dissipates trapezoidal ringing across stiff sources.
        super(a, b, { esr: 0.05, esl: 1e-8, leakage: 1e-9, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        const g = this.capacitance / (ctx.theta * ctx.dt);
        ctx.conductance(a, b, g);
        ctx.currentSource(
            b,
            a,
            g * this.voltageAcross +
                ((1 - ctx.theta) / ctx.theta) * this.#prevCurrent,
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
        const i =
            this.#g * v - (this.#g * this.voltageAcross + this.#prevCurrent);
        this.#prevCurrent = i;
        this.voltageAcross = v;
        if (this.esr === 0 && this.esl === 0) this.current = i;
    }
}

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
            this.current += this.#g * (v + this.#prevVoltage);
        }
        this.#prevVoltage = v;
    }
}

/** Voltage-controlled voltage source: V(b)-V(a) = gain * (V(ctrlB)-V(ctrlA)). */
export class VCVS extends Component {
    esr: number;
    #row = -1;
    constructor(
        public a: NodeName,
        public b: NodeName,
        public ctrlA: NodeName,
        public ctrlB: NodeName,
        public gain: number,
        parasitics: Parasitics = {},
    ) {
        super();
        this.esr = parasitics.esr ?? 1e-6;
        this.parallelConductance = parasitics.leakage ?? 0;
    }
    getSimNodes() {
        return [this.a, this.b, this.ctrlA, this.ctrlB];
    }
    stamp(ctx: StampContext) {
        if (this.parallelConductance > 0) {
            ctx.conductance(this.a, this.b, this.parallelConductance);
        }
        const row = (this.#row = ctx.branchRow());
        ctx.voltageSource(row, this.a, this.b, 0);
        ctx.matrixEntry(row, row, this.esr);
        const ia = ctx.nodeIndex(this.ctrlA);
        const ib = ctx.nodeIndex(this.ctrlB);
        if (ia >= 0) ctx.matrixEntry(row, ia, this.gain);
        if (ib >= 0) ctx.matrixEntry(row, ib, -this.gain);
    }
    get row() {
        return this.#row;
    }
    updateState(_v: (n: NodeName) => number, _dt: number, branch?: number) {
        if (branch !== undefined) this.current = branch;
    }
}

/** Voltage-controlled current source: I(a->b) = gm * (V(ctrlB)-V(ctrlA)). */
export class VCCS extends Component {
    constructor(
        public a: NodeName,
        public b: NodeName,
        public ctrlA: NodeName,
        public ctrlB: NodeName,
        public transconductance: number,
        parasitics: Parasitics = {},
    ) {
        super();
        this.parallelConductance = parasitics.leakage ?? 1e-12;
    }
    getSimNodes() {
        return [this.a, this.b, this.ctrlA, this.ctrlB];
    }
    stamp(ctx: StampContext) {
        if (this.parallelConductance > 0) {
            ctx.conductance(this.a, this.b, this.parallelConductance);
        }
        const ia = ctx.nodeIndex(this.a);
        const ib = ctx.nodeIndex(this.b);
        const ca = ctx.nodeIndex(this.ctrlA);
        const cb = ctx.nodeIndex(this.ctrlB);
        const g = this.transconductance;
        if (ia >= 0 && cb >= 0) ctx.matrixEntry(ia, cb, -g);
        if (ia >= 0 && ca >= 0) ctx.matrixEntry(ia, ca, g);
        if (ib >= 0 && cb >= 0) ctx.matrixEntry(ib, cb, g);
        if (ib >= 0 && ca >= 0) ctx.matrixEntry(ib, ca, -g);
    }
    updateState(voltage: (n: NodeName) => number) {
        this.current =
            this.transconductance * (voltage(this.ctrlB) - voltage(this.ctrlA));
    }
}

/**
 * Diode, Shockley model linearized each Newton iteration, junction on an
 * internal node behind its series resistance.
 */
export class Diode extends TwoTerminal {
    #operatingVoltage = 0.6;
    #internalA: NodeName = "";
    #internalB: NodeName = "";
    constructor(
        a: NodeName,
        b: NodeName,
        public saturationCurrent = 1e-14,
        public thermalVoltage = 0.02585,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { esr: 0.1, esl: 1e-9, epc: 1e-12, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        this.#internalA = a;
        this.#internalB = b;
        const v = this.#operatingVoltage;
        const expTerm = Math.exp(min(v / this.thermalVoltage, 80));
        const i = this.saturationCurrent * (expTerm - 1);
        const g = (this.saturationCurrent * expTerm) / this.thermalVoltage;
        ctx.conductance(a, b, g);
        ctx.currentSource(a, b, i - g * v);
    }
    prepareIteration(voltage: (n: NodeName) => number) {
        // SPICE pn-junction voltage limiting.
        const v = this.#internalA
            ? voltage(this.#internalA) - voltage(this.#internalB)
            : 0;
        const vt = this.thermalVoltage;
        const vOld = this.#operatingVoltage;
        const vCrit = vt * log(vt / (Math.SQRT2 * this.saturationCurrent));
        if (v > vCrit && abs(v - vOld) > 2 * vt) {
            this.#operatingVoltage =
                vOld > 0
                    ? vOld + vt * (2 + log((v - vOld) / vt - 1))
                    : vt * log(v / vt);
        } else {
            this.#operatingVoltage = v;
        }
    }
    protected updateIdealState(
        voltage: (n: NodeName) => number,
        _dt: number,
        a: NodeName,
        b: NodeName,
    ) {
        this.#operatingVoltage = voltage(a) - voltage(b);
        const v = this.#operatingVoltage;
        this.current =
            this.saturationCurrent *
            (Math.exp(min(v / this.thermalVoltage, 80)) - 1);
    }
}
