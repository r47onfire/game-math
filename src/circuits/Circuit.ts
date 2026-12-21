/**
 * Electric circuit simulator backend, modeled on Paul Falstad's modified nodal
 * analysis (MNA) but with a game-friendly twist: there are no error states.
 * Floating subcircuits get a tiny leakage conductance to ground (SPICE's gmin),
 * and every component can carry parasitic series resistance / parallel leakage,
 * so voltage-source loops, capacitor loops, and shorted outputs always solve to
 * finite (if large) currents instead of a singular matrix.
 *
 * Nodes are named (strings); the same name anywhere is the same node, which
 * gives nonlocal information transmission for free. "gnd" is ground (0 V).
 *
 * Each step assembles A x = b where x is node voltages plus one branch current
 * per voltage-source-like component, then solves by Gaussian elimination.
 * Nonlinear components (diode) re-linearize and iterate (Newton) until node
 * voltages stop moving.
 */

import { abs, max } from "lib0/math";

export type NodeName = string;
export const GROUND: NodeName = "gnd";

/** Stamp context handed to components during matrix assembly. */
export interface StampContext {
    /** Index of a node in x, or -1 for ground. */
    nodeIndex(node: NodeName): number;
    /** Add conductance g between nodes a and b. */
    conductance(a: NodeName, b: NodeName, g: number): void;
    /** Inject current i flowing from a to b. */
    currentSource(a: NodeName, b: NodeName, i: number): void;
    /**
     * Reserve a branch-current row for a voltage-source-like component. Returns
     * the row index; call voltageSource() to stamp it.
     */
    branchRow(): number;
    /** Stamp V(b) - V(a) = volts, branch current flowing a -> b. */
    voltageSource(row: number, a: NodeName, b: NodeName, volts: number): void;
    /** Direct matrix entry, for dependent sources. */
    matrix(row: number, col: number, value: number): void;
    /** Direct right-hand-side entry. */
    rhs(row: number, value: number): void;
    dt: number;
    /** Theta-method integration parameter: 0.5 trapezoidal, 1 backward Euler. */
    theta: number;
}

export abstract class Component {
    /** Parasitic series resistance (ohms). Regularizes loops/shorts. */
    seriesResistance = 0;
    /** Parasitic parallel leakage conductance (siemens). */
    parallelConductance = 0;
    /** Current through the component from its first terminal, after a step. */
    current = 0;
    abstract getSimNodes(): NodeName[];
    /** @internal Stamp into the MNA matrix. */
    abstract stamp(ctx: StampContext): void;
    /** @internal Advance internal state after a successful solve. */
    updateState(
        _voltage: (node: NodeName) => number,
        _dt: number,
        _branchCurrent?: number,
    ): void {}
    /** @internal Newton hook: current node voltages before re-stamping. */
    prepareIteration(_voltage: (node: NodeName) => number): void {}
}

export interface CircuitOptions {
    /** Leakage conductance from every node to ground. @default 1e-12 */
    gmin?: number;
    /** Newton iteration cap for nonlinear components. @default 50 */
    maxIterations?: number;
    /**
     * Theta-method damping for reactive companions. 0.5 is pure trapezoidal
     * (accurate, rings on discontinuities); 1 is backward Euler (L-stable,
     * dissipative). Parasitic ESR alone cannot damp numerical ringing when dt >>
     * ESR*C, hence this knob.
     *
     * @default 0.6
     */
    theta?: number;
}

export class Circuit {
    #components: Component[] = [];
    #voltages = new Map<NodeName, number>();
    #gmin: number;
    #maxIterations: number;
    #theta: number;

    constructor(options: CircuitOptions = {}) {
        this.#gmin = options.gmin ?? 1e-12;
        this.#maxIterations = options.maxIterations ?? 50;
        this.#theta = options.theta ?? 0.6;
    }

    add<T extends Component>(component: T): T {
        this.#components.push(component);
        return component;
    }

    remove(component: Component): void {
        const i = this.#components.indexOf(component);
        if (i >= 0) this.#components.splice(i, 1);
    }

    voltage(node: NodeName): number {
        if (node === GROUND) return 0;
        return this.#voltages.get(node) ?? 0;
    }

    /** Solve one timestep of length dt (seconds). */
    step(dt: number): void {
        // Collect nodes.
        const nodeIndex = new Map<NodeName, number>();
        for (const c of this.#components) {
            for (const t of c.getSimNodes()) {
                if (t !== GROUND && !nodeIndex.has(t)) {
                    nodeIndex.set(t, nodeIndex.size);
                }
            }
        }
        const nodeCount = nodeIndex.size;

        // Branch rows are allocated during stamping; first pass counts them
        // by stamping into a throwaway context is wasteful, so components
        // declare via a counting stamp with size discovered iteratively:
        // we stamp with a growable matrix instead.
        let x: Float64Array = new Float64Array(nodeCount);
        // Seed Newton with last step's voltages.
        nodeIndex.forEach((i, name) => {
            x[i] = this.#voltages.get(name) ?? 0;
        });

        for (let iter = 0; iter < this.#maxIterations; iter++) {
            const rows: number[][] = [];
            const rhs: number[] = [];
            // Construct dense matrix.
            const ensure = (n: number) => {
                while (rows.length < n) {
                    rows.push(new Array(n).fill(0));
                    rhs.push(0);
                }
                for (const r of rows) while (r.length < n) r.push(0);
            };
            ensure(nodeCount);
            let branchCount = 0;
            const idx = (node: NodeName) =>
                node === GROUND ? -1 : nodeIndex.get(node)!;
            const ctx: StampContext = {
                dt,
                theta: this.#theta,
                nodeIndex: idx,
                conductance(a, b, g) {
                    const ia = idx(a);
                    const ib = idx(b);
                    if (ia >= 0) rows[ia]![ia]! += g;
                    if (ib >= 0) rows[ib]![ib]! += g;
                    if (ia >= 0 && ib >= 0) {
                        rows[ia]![ib]! -= g;
                        rows[ib]![ia]! -= g;
                    }
                },
                currentSource(a, b, i) {
                    const ia = idx(a);
                    const ib = idx(b);
                    if (ia >= 0) rhs[ia]! -= i;
                    if (ib >= 0) rhs[ib]! += i;
                },
                branchRow() {
                    const row = nodeCount + branchCount++;
                    ensure(row + 1);
                    return row;
                },
                voltageSource(row, a, b, volts) {
                    const ia = idx(a);
                    const ib = idx(b);
                    // KCL: branch current flows a -> b.
                    if (ia >= 0) rows[ia]![row]! -= 1;
                    if (ib >= 0) rows[ib]![row]! += 1;
                    // Constraint: V(b) - V(a) = volts.
                    if (ia >= 0) rows[row]![ia]! -= 1;
                    if (ib >= 0) rows[row]![ib]! += 1;
                    rhs[row]! += volts;
                },
                matrix(row, col, value) {
                    if (row >= 0 && col >= 0) rows[row]![col]! += value;
                },
                rhs(row, value) {
                    if (row >= 0) rhs[row]! += value;
                },
            };
            // gmin: every node leaks to ground, so floating subcircuits
            // have a defined (near-zero-current) solution instead of a
            // singular matrix.
            nodeIndex.forEach((i) => {
                rows[i]![i]! += this.#gmin;
            });
            const iterVoltage = (node: NodeName) =>
                node === GROUND ? 0 : x[nodeIndex.get(node)!]!;
            for (const c of this.#components) c.prepareIteration(iterVoltage);
            for (const c of this.#components) c.stamp(ctx);

            const solved = solveLinear(rows, rhs);
            if (!solved) break; // gmin + parasitics should prevent this
            let maxDelta = 0;
            for (let i = 0; i < nodeCount; i++) {
                maxDelta = max(maxDelta, abs(solved[i]! - x[i]!));
            }
            x = solved;
            if (maxDelta < 1e-9) break;
        }

        nodeIndex.forEach((i, name) => {
            this.#voltages.set(name, x[i]!);
        });
        const voltage = (node: NodeName) => this.voltage(node);
        for (const c of this.#components) {
            const row = (c as { row?: number }).row;
            c.updateState(
                voltage,
                dt,
                row !== undefined && row >= 0 ? x[row] : undefined,
            );
        }
    }
}

/** Dense Gaussian elimination with partial pivoting. */
const solveLinear = (a: number[][], b: number[]): Float64Array | undefined => {
    const n = b.length;
    const m = a.map((row, i) => [...row, b[i]!]);
    for (let col = 0; col < n; col++) {
        let pivot = col;
        for (let r = col + 1; r < n; r++) {
            if (abs(m[r]![col]!) > abs(m[pivot]![col]!)) pivot = r;
        }
        if (abs(m[pivot]![col]!) < 1e-300) return undefined;
        if (pivot !== col) [m[col], m[pivot]] = [m[pivot]!, m[col]!];
        const piv = m[col]![col]!;
        for (let r = col + 1; r < n; r++) {
            const f = m[r]![col]! / piv;
            if (f === 0) continue;
            for (let c = col; c <= n; c++) m[r]![c]! -= f * m[col]![c]!;
        }
    }
    const x = new Float64Array(n);
    for (let r = n - 1; r >= 0; r--) {
        let sum = m[r]![n]!;
        for (let c = r + 1; c < n; c++) sum -= m[r]![c]! * x[c]!;
        x[r] = sum / m[r]![r]!;
    }
    return x;
};
