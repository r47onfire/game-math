import { abs, max, sqrt } from "lib0/math";
import { clamp } from "../../misc";
import { NodeName, StampContext } from "../Circuit";
import { Component } from "../Component";
import { Inductor } from "./Inductor";

/**
 * Pairwise coupling between two Inductors: v1 = L1 di1/dt + M di2/dt with M = k
 * sqrt(L1 L2). Couplings compose: an inductor may appear in many pairs, and the
 * connected group (found by graph walk at stamp time) is stamped as one coupled
 * system, so adding a pair never breaks existing ones and no monolithic group
 * needs to be declared up front. coupling is mutable, so proximity systems can
 * update k as inductors move. |k| is clamped below 1; negative k reverses the
 * dot convention. The coupling matrix of a group must be positive-semidefinite
 * to be physical. If you couple an inductor to itself, or the same pair of
 * inductors twice, the simulation will explode, so don't do that.
 */
export class CoupledInductors extends Component {
    constructor(
        public inductor1: Inductor,
        public inductor2: Inductor,
        public coupling = 0.999,
    ) {
        super();
        inductor1.couplings.push(this);
        inductor2.couplings.push(this);
    }
    /** The other inductor of the pair. */
    other(inductor: Inductor) {
        return inductor === this.inductor1 ? this.inductor2 : this.inductor1;
    }
    getSimNodes() {
        return [
            this.inductor1.idealNodeA,
            this.inductor1.b,
            this.inductor2.idealNodeA,
            this.inductor2.b,
        ];
    }
    /** Connected group containing this pair, in deterministic order. */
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
    stamp(ctx: StampContext) {
        const group = this.#group();
        // Only the pair touching the group's first inductor stamps the
        // whole group; other pairs in the group skip.
        if (group[0]!.couplings[0] !== this) return;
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
        const hist = (1 - ctx.theta) / ctx.theta;
        this.#groupCache = group;
        this.#g = new Float64Array(n * n);
        this.#hist = hist;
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
                history += hist * g * indJ.prevVoltage;
            }
            ctx.currentSource(indI.idealNodeA, indI.b, history);
        }
    }
    #groupCache: Inductor[] = [];
    #g = new Float64Array(0);
    #hist = 0;
    updateState(voltage: (n: NodeName) => number) {
        if (this.#groupCache.length === 0) return;
        const group = this.#groupCache;
        const n = group.length;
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
        this.#groupCache = [];
    }
}
