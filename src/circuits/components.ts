import { abs, log, max, min } from "lib0/math";
import { clamp } from "../misc";
import { Component, NodeName, StampContext } from "./Circuit";
import {
    Dual,
    Dual_add_m,
    Dual_addS_m,
    Dual_copy,
    Dual_divS_m,
    Dual_expClamped_m,
    Dual_mul_m,
    Dual_mulS_m,
    Dual_neg_m,
    Dual_set,
    Dual_sub_m,
    Dual_subS_m,
    Dual_tanh_m,
} from "./dual";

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
    }

    // Internal nodes are derived from the current terminals/parasitics, not
    // frozen at construction, so rewiring a/b or tweaking esr/esl between
    // steps takes effect instead of silently keeping the old topology.
    #symA: symbol | undefined;
    #symMid: symbol | undefined;
    #nodeA(): NodeName {
        return this.esr > 0 || this.esl > 0
            ? (this.#symA ??= Symbol(`comp#${this.#id}a`))
            : this.a;
    }
    #nodeMid(): NodeName {
        return this.esl > 0
            ? (this.#symMid ??= Symbol(`comp#${this.#id}m`))
            : this.a;
    }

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
    #row = -1;
    constructor(
        a: NodeName,
        b: NodeName,
        public volts: number,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { esr: 1e-6, esl: 1e-9, ...parasitics });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        ctx.voltageSource((this.#row = ctx.branchRow()), a, b, this.volts);
    }
    get row() {
        return this.#row;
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
        // Must match the stamp's history term: i = g*(v - vPrev)
        // - ((1-theta)/theta)*iPrev. The trapezoidal form (coefficient 1)
        // is only correct at theta = 0.5.
        const i =
            this.#g * (v - this.voltageAcross) -
            ((1 - this.theta) / this.theta) * this.#prevCurrent;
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
            // dt/L * (theta*v + (1-theta)*vPrev); g is theta*dt/L.
            this.current +=
                this.#g * v +
                ((this.#g * (1 - this.theta)) / this.theta) * this.#prevVoltage;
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

/**
 * Generic nonlinear component via dual-number automatic differentiation.
 * Subclasses write one eval(): terminal voltages (Dual) in, currents INTO each
 * terminal (Dual) out. The Jacobian di/dv comes from the output gradients,
 * exact to float precision, and stamps as a conductance matrix plus offset
 * currents each Newton iteration. Branching on .val is allowed (piecewise
 * models); state lives outside eval and updates in updateState.
 */
export abstract class NonlinearComponent extends Component {
    #operatingVoltages = new Float64Array(0);
    #operatingCurrents = new Float64Array(0);
    #seededV: Dual[] = [];
    #seededJ: Dual[] = [];
    #currents: Dual[] = [];
    #residuals: Dual[] = [];
    #temps: Dual[] = [];
    #firstBranchRow = -1;
    /**
     * Extra constraint rows (voltage-defined behavior: op-amp output,
     * multiplier output, wire). Each adds a branch-current unknown j.
     */
    branchCount = 0;
    abstract override getSimNodes(): NodeName[];
    /**
     * Write currents INTO each terminal into i and constraint residuals into f
     * (f = 0 at the solution), using temps as scratch. v is terminal voltages,
     * j is branch currents for the extra rows. All Duals are preallocated with
     * gradient length = terminals + branches; using the Dual_*_m functions
     * makes eval allocate nothing.
     */
    abstract eval(
        v: Dual[],
        j: Dual[],
        i: Dual[],
        f: Dual[],
        temps: Dual[],
    ): void;

    get row() {
        return this.#firstBranchRow;
    }

    prepareIteration(voltage: (n: NodeName) => number, branchCurrent?: number) {
        const nodes = this.getSimNodes();
        if (this.#operatingVoltages.length !== nodes.length) {
            this.#operatingVoltages = new Float64Array(nodes.length);
            this.#operatingCurrents = new Float64Array(this.branchCount);
        }
        for (let i = 0; i < nodes.length; i++) {
            // Limit operating-point movement per Newton iteration;
            // exponential devices otherwise overshoot catastrophically.
            const target = voltage(nodes[i]!);
            const delta = target - this.#operatingVoltages[i]!;
            this.#operatingVoltages[i]! += clamp(delta, -0.5, 0.5);
        }
        if (branchCurrent !== undefined && this.branchCount > 0) {
            this.#operatingCurrents[0] = branchCurrent;
        }
    }

    stamp(ctx: StampContext) {
        const nodes = this.getSimNodes();
        const n = nodes.length;
        const m = this.branchCount;
        const total = n + m;
        if (this.#operatingVoltages.length !== n) {
            this.#operatingVoltages = new Float64Array(n);
            this.#operatingCurrents = new Float64Array(m);
        }
        if (this.#seededV.length !== n) {
            this.#seededV = [];
            this.#seededJ = [];
            this.#currents = [];
            this.#residuals = [];
            this.#temps = [];
            for (let i = 0; i < n; i++) {
                this.#seededV.push(new Dual(0, new Float64Array(total)));
                this.#currents.push(new Dual(0, new Float64Array(total)));
            }
            for (let i = 0; i < m; i++) {
                this.#seededJ.push(new Dual(0, new Float64Array(total)));
                this.#residuals.push(new Dual(0, new Float64Array(total)));
            }
            for (let i = 0; i < 8; i++) {
                this.#temps.push(new Dual(0, new Float64Array(total)));
            }
        }
        const v = this.#seededV;
        for (let i = 0; i < n; i++) {
            v[i]!.val = this.#operatingVoltages[i]!;
            v[i]!.grad.fill(0);
            v[i]!.grad[i] = 1;
        }
        const branchRows: number[] = [];
        for (let i = 0; i < m; i++) {
            const row = ctx.branchRow();
            branchRows.push(row);
            if (i === 0) this.#firstBranchRow = row;
            const j = this.#seededJ[i]!;
            j.val = this.#operatingCurrents[i]!;
            j.grad.fill(0);
            j.grad[n + i] = 1;
        }
        const currents = this.#currents;
        const residuals = this.#residuals;
        this.eval(v, this.#seededJ, currents, residuals, this.#temps);
        // Column index in the MNA matrix for gradient slot s.
        const columnOf = (slot: number): number =>
            slot < n ? ctx.nodeIndex(nodes[slot]!) : branchRows[slot - n]!;
        const operatingOf = (slot: number): number =>
            slot < n
                ? this.#operatingVoltages[slot]!
                : this.#operatingCurrents[slot - n]!;
        for (let k = 0; k < n; k++) {
            const nodeK = ctx.nodeIndex(nodes[k]!);
            if (nodeK < 0) continue;
            const ik = currents[k]!;
            // Linearized KCL row: J x = J x0 - I_k(x0), where I_k is
            // current into terminal k and J = dI_k/dx from the duals.
            let rhs = -ik.val;
            for (let slot = 0; slot < total; slot++) {
                const jacobian = ik.grad[slot]!;
                rhs += jacobian * operatingOf(slot);
                const col = columnOf(slot);
                if (col >= 0) ctx.matrixEntry(nodeK, col, jacobian);
            }
            ctx.rhsEntry(nodeK, rhs);
        }
        for (let r = 0; r < m; r++) {
            const fr = residuals[r]!;
            // Constraint row: J x = J x0 - f_r(x0).
            let rhs = -fr.val;
            for (let slot = 0; slot < total; slot++) {
                const jacobian = fr.grad[slot]!;
                rhs += jacobian * operatingOf(slot);
                const col = columnOf(slot);
                if (col >= 0) {
                    ctx.matrixEntry(branchRows[r]!, col, jacobian);
                }
            }
            ctx.rhsEntry(branchRows[r]!, rhs);
        }
        this.current = currents[0]?.val ?? 0;
    }
}

/** BJT, Ebers-Moll transport model. Terminals: collector, base, emitter. */
export class BJT extends NonlinearComponent {
    constructor(
        public collector: NodeName,
        public base: NodeName,
        public emitter: NodeName,
        public saturationCurrent = 1e-16,
        public betaForward = 100,
        public betaReverse = 1,
        public pnp = false,
    ) {
        super();
    }
    getSimNodes() {
        return [this.collector, this.base, this.emitter];
    }
    eval(v: Dual[], _j: Dual[], out: Dual[], _f: Dual[], t: Dual[]) {
        const s = this.pnp ? -1 : 1;
        const vt = 0.02585;
        const is = this.saturationCurrent;
        // t0 = ebe-1, t1 = ebc-1
        Dual_sub_m(v[1]!, v[2]!, t[0]!);
        Dual_mulS_m(t[0]!, s / vt, t[0]!);
        Dual_expClamped_m(t[0]!, t[0]!);
        Dual_subS_m(t[0]!, 1, t[0]!);
        Dual_sub_m(v[1]!, v[0]!, t[1]!);
        Dual_mulS_m(t[1]!, s / vt, t[1]!);
        Dual_expClamped_m(t[1]!, t[1]!);
        Dual_subS_m(t[1]!, 1, t[1]!);
        // ic into out[0], ib into out[1]
        Dual_mulS_m(t[1]!, is / this.betaReverse, t[2]!);
        Dual_mulS_m(t[0]!, is, out[0]!);
        Dual_sub_m(out[0]!, t[2]!, out[0]!);
        Dual_mulS_m(t[0]!, is / this.betaForward, out[1]!);
        Dual_add_m(out[1]!, t[2]!, out[1]!);
        Dual_add_m(out[0]!, out[1]!, out[2]!);
        Dual_mulS_m(out[2]!, -s, out[2]!);
        Dual_mulS_m(out[0]!, s, out[0]!);
        Dual_mulS_m(out[1]!, s, out[1]!);
    }
}

/** MOSFET, level-1 square law. Terminals: drain, gate, source. */
export class MOSFET extends NonlinearComponent {
    constructor(
        public drain: NodeName,
        public gate: NodeName,
        public source: NodeName,
        public thresholdVoltage = 1,
        public transconductance = 1e-4,
        public lambda = 0.02,
        public pmos = false,
    ) {
        super();
    }
    getSimNodes() {
        return [this.drain, this.gate, this.source];
    }
    eval(v: Dual[], _j: Dual[], out: Dual[], _f: Dual[], t: Dual[]) {
        const s = this.pmos ? -1 : 1;
        // t0 = vgs, t1 = vds, t2 = overdrive
        Dual_sub_m(v[1]!, v[2]!, t[0]!);
        Dual_mulS_m(t[0]!, s, t[0]!);
        Dual_sub_m(v[0]!, v[2]!, t[1]!);
        Dual_mulS_m(t[1]!, s, t[1]!);
        Dual_subS_m(t[0]!, this.thresholdVoltage, t[2]!);
        const id = out[0]!;
        if (t[2]!.val <= 0) {
            Dual_set(id, 0);
        } else if (t[1]!.val < t[2]!.val) {
            // Linear: Kp*(2*over*vds - vds^2)*(1+lambda*vds)
            Dual_mul_m(t[2]!, t[1]!, t[3]!);
            Dual_mulS_m(t[3]!, 2, t[3]!);
            Dual_mul_m(t[1]!, t[1]!, t[4]!);
            Dual_sub_m(t[3]!, t[4]!, id);
            Dual_mulS_m(id, this.transconductance, id);
            Dual_mulS_m(t[1]!, this.lambda, t[3]!);
            Dual_addS_m(t[3]!, 1, t[3]!);
            Dual_mul_m(id, t[3]!, id);
        } else {
            // Saturation: Kp*over^2*(1+lambda*vds)
            Dual_mul_m(t[2]!, t[2]!, id);
            Dual_mulS_m(id, this.transconductance, id);
            Dual_mulS_m(t[1]!, this.lambda, t[3]!);
            Dual_addS_m(t[3]!, 1, t[3]!);
            Dual_mul_m(id, t[3]!, id);
        }
        Dual_set(out[1]!, 0);
        Dual_mulS_m(id, -s, out[2]!);
        Dual_mulS_m(id, s, id);
    }
}

/** Zener diode: forward Shockley plus reverse breakdown. */
export class ZenerDiode extends NonlinearComponent {
    constructor(
        public anode: NodeName,
        public cathode: NodeName,
        public breakdownVoltage = 5.1,
        public breakdownCurrent = 1e-3,
        public zenerResistance = 10,
        public saturationCurrent = 1e-14,
    ) {
        super();
    }
    getSimNodes() {
        return [this.anode, this.cathode];
    }
    eval(v: Dual[], _j: Dual[], out: Dual[], _f: Dual[], t: Dual[]) {
        const vt = 0.02585;
        Dual_sub_m(v[0]!, v[1]!, t[0]!);
        const vdVal = t[0]!.val;
        Dual_divS_m(t[0]!, vt, out[0]!);
        Dual_expClamped_m(out[0]!, out[0]!);
        Dual_subS_m(out[0]!, 1, out[0]!);
        Dual_mulS_m(out[0]!, this.saturationCurrent, out[0]!);
        if (vdVal < -this.breakdownVoltage) {
            Dual_subS_m(out[0]!, this.breakdownCurrent, out[0]!);
            Dual_addS_m(t[0]!, this.breakdownVoltage, t[1]!);
            Dual_divS_m(t[1]!, this.zenerResistance, t[1]!);
            Dual_add_m(out[0]!, t[1]!, out[0]!);
        }
        Dual_neg_m(out[0]!, out[1]!);
    }
}

/** Memristor: resistance interpolates with state w in [0,1]. */
export class Memristor extends NonlinearComponent {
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

/**
 * Op-amp with finite gain, output resistance, and smooth saturation: f = Vout +
 * Iout_Rout - Vsat_tanh(gain*(V+ - V-)/Vsat) = 0, where Iout is current into
 * the output terminal (branch unknown j[0]). Inputs draw no current (add
 * leakage resistors externally if wanted). Terminals: out, inPlus, inMinus.
 */
export class OpAmp extends NonlinearComponent {
    override branchCount = 1;
    constructor(
        public out: NodeName,
        public inPlus: NodeName,
        public inMinus: NodeName,
        /** Open-loop gain */
        public gain = 1e5,
        /** Supply voltage (+/- this) */
        public v = 15,
        /** Output resistance */
        public outR = 100,
    ) {
        super();
    }
    getSimNodes() {
        return [this.out, this.inPlus, this.inMinus];
    }
    eval(v: Dual[], j: Dual[], i: Dual[], f: Dual[], t: Dual[]) {
        // t0 = gain*(V+ - V-)/Vsat, tanh into t1
        Dual_sub_m(v[1]!, v[2]!, t[0]!);
        Dual_mulS_m(t[0]!, this.gain / this.v, t[0]!);
        Dual_tanh_m(t[0]!, t[1]!);
        Dual_mulS_m(t[1]!, this.v, t[1]!);
        // f = Vout + j*Rout - saturated target
        Dual_mulS_m(j[0]!, this.outR, f[0]!);
        Dual_add_m(f[0]!, v[0]!, f[0]!);
        Dual_sub_m(f[0]!, t[1]!, f[0]!);
        Dual_copy(j[0]!, i[0]!);
        Dual_set(i[1]!, 0);
        Dual_set(i[2]!, 0);
    }
}

/**
 * Analog multiplier, AD633-style: W = (X1-X2)(Y1-Y2)/scale + Z, with output
 * resistance. Terminals: x1, x2, y1, y2, z, w.
 */
export class Multiplier extends NonlinearComponent {
    override branchCount = 1;
    constructor(
        public x1: NodeName,
        public x2: NodeName,
        public y1: NodeName,
        public y2: NodeName,
        public z: NodeName,
        public w: NodeName,
        public scale = 10,
        public outputResistance = 0.1,
    ) {
        super();
    }
    getSimNodes() {
        return [this.x1, this.x2, this.y1, this.y2, this.z, this.w];
    }
    eval(v: Dual[], j: Dual[], i: Dual[], f: Dual[], t: Dual[]) {
        Dual_sub_m(v[0]!, v[1]!, t[0]!);
        Dual_sub_m(v[2]!, v[3]!, t[1]!);
        Dual_mul_m(t[0]!, t[1]!, t[2]!);
        Dual_divS_m(t[2]!, this.scale, t[2]!);
        Dual_add_m(t[2]!, v[4]!, t[2]!);
        // f = Vw + j*Rout - ((X diff)(Y diff)/scale + Z)
        Dual_mulS_m(j[0]!, this.outputResistance, f[0]!);
        Dual_add_m(f[0]!, v[5]!, f[0]!);
        Dual_sub_m(f[0]!, t[2]!, f[0]!);
        for (let k = 0; k < 5; k++) Dual_set(i[k]!, 0);
        Dual_copy(j[0]!, i[5]!);
    }
}
