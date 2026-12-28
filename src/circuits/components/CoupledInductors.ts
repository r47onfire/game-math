import { abs, max, sqrt } from "lib0/math";
import { clamp } from "../../misc";
import { NodeName, StampContext } from "../AnalogCircuit";
import { AnalogComponent } from "../AnalogComponent";
import { Inductor } from "./Inductor";

/**
 * Shared companion model for a group of inductors (a lone inductor is a group
 * of one): v = L di/dt, theta method, stamped as G = theta_dt_L^-1 plus history
 * current sources.
 *
 * @internal
 */
export class InductorGroup {
    #group: Inductor[] = [];
    #g = new Float64Array(0);
    #hist = 0;
    /**
     * @internal Stamp the theta-method companion model for a group of coupled
     * inductors.
     */
    stamp(ctx: StampContext, group: Inductor[]) {
        const n = group.length;
        const a = new Float64Array(n * 2 * n);
        for (let i = 0; i < n; i++) {
            a[i * 2 * n + i] = max(group[i]!.inductance, 1e-12) * (1 + 1e-6);
            a[i * 2 * n + n + i] = 1;
        }
        for (let i = 0; i < n; i++) {
            const ind = group[i]!;
            for (let c = 0; c < ind.couplings.length; c++) {
                const pair = ind.couplings[c]!;
                const j = group.indexOf(pair.other(ind));
                if (j < 0 || j === i) continue;
                const k = clamp(pair.coupling, -0.999999, 0.999999);
                a[i * 2 * n + j] =
                    k *
                    sqrt(
                        max(ind.inductance, 1e-12) *
                            max(group[j]!.inductance, 1e-12),
                    );
            }
        }
        for (let col = 0; col < n; col++) {
            let pivot = col;
            for (let r = col + 1; r < n; r++) {
                if (abs(a[r * 2 * n + col]!) > abs(a[pivot * 2 * n + col]!)) {
                    pivot = r;
                }
            }
            if (pivot !== col) {
                for (let c = 0; c < 2 * n; c++) {
                    const tmp = a[col * 2 * n + c]!;
                    a[col * 2 * n + c] = a[pivot * 2 * n + c]!;
                    a[pivot * 2 * n + c] = tmp;
                }
            }
            const piv = a[col * 2 * n + col]!;
            for (let r = 0; r < n; r++) {
                if (r === col) continue;
                const f = a[r * 2 * n + col]! / piv;
                if (f === 0) continue;
                for (let c = col; c < 2 * n; c++) {
                    a[r * 2 * n + c]! -= f * a[col * 2 * n + c]!;
                }
            }
        }
        const scale = ctx.theta * ctx.dt;
        this.#hist = (1 - ctx.theta) / ctx.theta;
        this.#group = group;
        if (this.#g.length < n * n) this.#g = new Float64Array(n * n);
        for (let i = 0; i < n; i++) {
            const piv = a[i * 2 * n + i]!;
            for (let j = 0; j < n; j++) {
                this.#g[i * n + j] = (scale * a[i * 2 * n + n + j]!) / piv;
            }
        }
        for (let i = 0; i < n; i++) {
            const indI = group[i]!;
            const ia = ctx.nodeIndex(indI.idealNodeA);
            const ib = ctx.nodeIndex(indI.b);
            let history = indI.current;
            for (let j = 0; j < n; j++) {
                const g = this.#g[i * n + j]!;
                const indJ = group[j]!;
                const ja = ctx.nodeIndex(indJ.idealNodeA);
                const jb = ctx.nodeIndex(indJ.b);
                ctx.matrixEntry(ia, ja, g);
                ctx.matrixEntry(ia, jb, -g);
                ctx.matrixEntry(ib, ja, -g);
                ctx.matrixEntry(ib, jb, g);
                history += this.#hist * g * indJ.prevVoltage;
            }
            ctx.currentSource(indI.idealNodeA, indI.b, history);
        }
    }
    /**
     * @internal Advance the group's inductor currents from the solved node
     * voltages.
     */
    update(voltage: (n: NodeName) => number) {
        const group = this.#group;
        const n = group.length;
        if (n === 0) return;
        const voltages = new Float64Array(n);
        for (let i = 0; i < n; i++) {
            voltages[i] = voltage(group[i]!.idealNodeA) - voltage(group[i]!.b);
        }
        for (let i = 0; i < n; i++) {
            let current = group[i]!.current;
            for (let j = 0; j < n; j++) {
                current +=
                    this.#g[i * n + j]! *
                    (voltages[j]! + this.#hist * group[j]!.prevVoltage);
            }
            group[i]!.current = current;
        }
        for (let i = 0; i < n; i++) {
            group[i]!.prevVoltage = voltages[i]!;
        }
        this.#group = [];
    }
}

/**
 * Pairwise coupling between two Inductors: v1 = L1 di1/dt + M di2/dt with M = k
 * sqrt(L1 L2). Couplings compose: an inductor may appear in many pairs, and the
 * connected group (found by graph walk at stamp time) is stamped as one coupled
 * system. coupling is mutable for proximity systems. |k| is clamped below 1;
 * negative k reverses the dot. Coupling an inductor to itself is a no-op, and
 * coupling the same pair twice forwards to the existing pair instead of
 * double-registering. Removing this component unregisters the coupling.
 */
export class CoupledInductors extends AnalogComponent {
    #model = new InductorGroup();
    constructor(
        /** First coupled inductor. */
        public inductor1: Inductor,
        /** Second coupled inductor. */
        public inductor2: Inductor,
        /**
         * Coupling coefficient k in -1..1 (clamped inside); negative reverses
         * the dot. @default 0.999
         */
        public coupling = 0.999,
    ) {
        super();
        if (inductor1 === inductor2) {
            throw new Error("Cannot couple an inductor to itself.");
        }
        for (let i = 0; i < inductor1.couplings.length; i++) {
            const existing = inductor1.couplings[i]!;
            if (existing.other(inductor1) === inductor2) {
                throw new Error("Already coupled those 2 inductors.");
            }
        }
        inductor1.couplings.push(this);
        inductor2.couplings.push(this);
    }
    /** @internal Unregister this coupling from both inductors. */
    onRemove() {
        for (const ind of [this.inductor1, this.inductor2]) {
            const i = ind.couplings.indexOf(this);
            if (i >= 0) ind.couplings.splice(i, 1);
        }
    }
    /** The inductor at the other end of this coupling. */
    other(inductor: Inductor) {
        return inductor === this.inductor1 ? this.inductor2 : this.inductor1;
    }
    /** Ideal-element nodes of both coupled inductors. */
    getSimNodes() {
        return [
            this.inductor1.idealNodeA,
            this.inductor1.b,
            this.inductor2.idealNodeA,
            this.inductor2.b,
        ];
    }
    #group(): Inductor[] {
        const group: Inductor[] = [];
        const stack = [this.inductor1];
        while (stack.length > 0) {
            const ind = stack.pop()!;
            if (group.indexOf(ind) >= 0) continue;
            group.push(ind);
            for (let i = 0; i < ind.couplings.length; i++) {
                stack.push(ind.couplings[i]!.other(ind));
            }
        }
        return group;
    }
    /**
     * @internal Stamp the whole connected inductor group, once, from its first
     * coupling.
     */
    stamp(ctx: StampContext) {
        const group = this.#group();
        if (group[0]!.couplings[0] !== this) return;
        this.#model.stamp(ctx, group);
    }
    /** @internal Advance the coupled group's inductor currents after a solve. */
    updateState(voltage: (n: NodeName) => number) {
        this.#model.update(voltage);
    }
}
