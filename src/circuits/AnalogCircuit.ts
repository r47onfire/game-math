import { abs, max } from "lib0/math";
import { SparseMatrix } from "../linearAlgebra";
import { AnalogComponent } from "./AnalogComponent";

/**
 * Name identifying a circuit node (string, number, or symbol); equal names
 * anywhere are the same node.
 */
export type NodeName = PropertyKey;
/** Ground node name, held at 0 volts. Node 0 by convention. */
export const GROUND = 0;

/**
 * Stamp context handed to components during matrix assembly. One reused
 * instance per circuit, so stamping allocates no closures.
 */
export class StampContext {
    /** Timestep of the current solve, seconds. */
    dt = 0;
    /** Theta-method integration parameter: 0.5 trapezoidal, 1 backward Euler. */
    theta = 0.6;
    /** @internal */
    matrix = new SparseMatrix();
    /** @internal */
    rhs = new Float64Array(0);
    /** @internal */
    nodeIndices = new Map<NodeName, number>();
    /** @internal */
    nodeCount = 0;
    /** @internal */
    branchCount = 0;

    /** Index of a node in x, or -1 for ground. */
    nodeIndex(node: NodeName): number {
        return node === GROUND ? -1 : this.nodeIndices.get(node)!;
    }

    /** Add conductance g between nodes a and b. */
    conductance(a: NodeName, b: NodeName, g: number): void {
        const ia = this.nodeIndex(a);
        const ib = this.nodeIndex(b);
        if (ia >= 0) this.matrix.add(ia, ia, g);
        if (ib >= 0) this.matrix.add(ib, ib, g);
        if (ia >= 0 && ib >= 0) {
            this.matrix.add(ia, ib, -g);
            this.matrix.add(ib, ia, -g);
        }
    }

    /** Inject current i flowing from a to b. */
    currentSource(a: NodeName, b: NodeName, i: number): void {
        const ia = this.nodeIndex(a);
        const ib = this.nodeIndex(b);
        if (ia >= 0) this.rhs[ia]! -= i;
        if (ib >= 0) this.rhs[ib]! += i;
    }

    /**
     * Reserve a branch-current row for a voltage-source-like component. Returns
     * the row index; call voltageSource() to stamp it.
     */
    branchRow(): number {
        const row = this.nodeCount + this.branchCount++;
        if (row >= this.rhs.length) {
            const grown = new Float64Array(row + 16);
            grown.set(this.rhs);
            this.rhs = grown;
        }
        if (row >= this.matrix.size) this.matrix.size = row + 1;
        return row;
    }

    /** Stamp V(b) - V(a) = volts, branch current flowing a -> b. */
    voltageSource(row: number, a: NodeName, b: NodeName, volts: number): void {
        const ia = this.nodeIndex(a);
        const ib = this.nodeIndex(b);
        // KCL: branch current flows a -> b.
        if (ia >= 0) this.matrix.add(ia, row, -1);
        if (ib >= 0) this.matrix.add(ib, row, 1);
        // Constraint: V(b) - V(a) = volts.
        if (ia >= 0) this.matrix.add(row, ia, -1);
        if (ib >= 0) this.matrix.add(row, ib, 1);
        this.rhs[row]! += volts;
    }

    /** Direct matrix entry, for dependent sources. */
    matrixEntry(row: number, col: number, value: number): void {
        if (row >= 0 && col >= 0) this.matrix.add(row, col, value);
    }

    /** Direct right-hand-side entry. */
    rhsEntry(row: number, value: number): void {
        if (row >= 0) this.rhs[row]! += value;
    }
}

/** Options for AnalogCircuit. */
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

/**
 * Electric circuit simulator backend, modeled on Paul Falstad's modified nodal
 * analysis (MNA) but with a game-friendly twist: there are no error states.
 * Floating subcircuits get a tiny leakage conductance to ground (SPICE's gmin),
 * and every component can carry parasitic series resistance / parallel leakage,
 * so voltage-source loops, capacitor loops, and shorted outputs always solve to
 * finite (if large) currents instead of a singular matrix.
 *
 * Nodes are named with strings, numbers, or Symbols; the same name anywhere is
 * the same node, which gives nonlocal information transmission for free. By
 * convention, node 0 is ground.
 *
 * Each step assembles A x = b where x is node voltages plus one branch current
 * per voltage-source-like component, then solves the matrix. Nonlinear
 * components (diode) re-linearize and iterate (Newton) until node voltages stop
 * moving.
 */
export class AnalogCircuit {
    #components: AnalogComponent[] = [];
    #voltages = new Map<NodeName, number>();
    #gmin: number;
    #maxIterations: number;
    #theta: number;
    #ctx = new StampContext();
    #x = new Float64Array(0);
    #solved = new Float64Array(0);
    #nodeNames: NodeName[] = [];

    constructor(options: CircuitOptions = {}) {
        this.#gmin = options.gmin ?? 1e-12;
        this.#maxIterations = options.maxIterations ?? 50;
        this.#theta = options.theta ?? 0.6;
    }

    /** All components currently in the circuit (read-only view). */
    get components(): readonly AnalogComponent[] {
        return this.#components;
    }

    /** Add a component to the circuit and return it. */
    add<T extends AnalogComponent>(component: T): T {
        this.#components.push(component);
        return component;
    }

    /** Remove a component (no-op if absent) and call its onRemove(). */
    remove(component: AnalogComponent): void {
        const i = this.#components.indexOf(component);
        if (i >= 0) {
            this.#components.splice(i, 1);
            component.onRemove();
        }
    }

    // instance closure so it can be passed as a value
    /**
     * Node voltage in volts from the last solve (0 for ground or unknown
     * nodes). An instance closure, passable as a value.
     */
    voltage = (node: NodeName): number => {
        if (node === GROUND) return 0;
        return this.#voltages.get(node) ?? 0;
    };

    /** Solve one timestep of length dt (seconds). */
    step(dt: number): void {
        const ctx = this.#ctx;
        const nodeIndex = ctx.nodeIndices;
        const components = this.#components;
        // Reuse last step's node numbering when the node set is unchanged
        // (the common case); rewiring/add/remove triggers a rebuild.
        let nodeSetSame = nodeIndex.size === this.#nodeNames.length;
        if (nodeSetSame) {
            let seen = 0;
            for (let i = 0; i < components.length && nodeSetSame; i++) {
                const nodes = components[i]!.getSimNodes();
                for (let j = 0; j < nodes.length; j++) {
                    const t = nodes[j]!;
                    if (t !== GROUND && !nodeIndex.has(t)) {
                        nodeSetSame = false;
                        break;
                    }
                    seen++;
                }
            }
            // Same nodes but possibly fewer: count distinct via names.
            if (nodeSetSame && seen === 0 && nodeIndex.size > 0) {
                nodeSetSame = false;
            }
        }
        if (!nodeSetSame) {
            nodeIndex.clear();
            this.#nodeNames.length = 0;
            for (let i = 0; i < components.length; i++) {
                const nodes = components[i]!.getSimNodes();
                for (let j = 0; j < nodes.length; j++) {
                    const t = nodes[j]!;
                    if (t !== GROUND && !nodeIndex.has(t)) {
                        nodeIndex.set(t, nodeIndex.size);
                        this.#nodeNames.push(t);
                    }
                }
            }
        }
        const nodeCount = nodeIndex.size;
        ctx.nodeCount = nodeCount;
        ctx.dt = dt;
        ctx.theta = this.#theta;
        if (ctx.rhs.length < nodeCount) {
            ctx.rhs = new Float64Array(nodeCount + 16);
        }
        if (this.#x.length < nodeCount + 16) {
            this.#x = new Float64Array(nodeCount + 16);
            this.#solved = new Float64Array(nodeCount + 16);
        }
        const x = this.#x;
        const solved = this.#solved;
        // Seed Newton with last step's voltages.
        for (let i = 0; i < nodeCount; i++) {
            x[i] = this.#voltages.get(this.#nodeNames[i]!) ?? 0;
        }
        const iterVoltage = (node: NodeName) =>
            node === GROUND ? 0 : x[nodeIndex.get(node)!]!;

        for (let iter = 0; iter < this.#maxIterations; iter++) {
            ctx.matrix.clear();
            ctx.matrix.size = nodeCount;
            ctx.branchCount = 0;
            ctx.rhs.fill(0);
            // gmin: every node leaks to ground, so floating subcircuits
            // have a defined (near-zero-current) solution instead of a
            // singular matrix.
            for (let i = 0; i < nodeCount; i++) {
                ctx.matrix.add(i, i, this.#gmin);
            }
            for (let i = 0; i < components.length; i++) {
                const c = components[i]!;
                const row = c.row;
                c.prepareIteration(iterVoltage, x[row]);
            }
            for (let i = 0; i < components.length; i++) {
                components[i]!.stamp(ctx);
            }
            const size = ctx.matrix.size;
            if (solved.length < size) {
                this.#solved = new Float64Array(size + 16);
            }
            if (!ctx.matrix.solve(ctx.rhs, this.#solved)) break;
            let maxDelta = 0;
            for (let i = 0; i < nodeCount; i++) {
                maxDelta = max(maxDelta, abs(this.#solved[i]! - x[i]!));
                x[i] = this.#solved[i]!;
            }
            // Branch currents live past nodeCount in the solution.
            for (let i = nodeCount; i < size; i++) {
                x[i] = this.#solved[i]!;
            }
            if (maxDelta < 1e-9) break;
        }

        for (let i = 0; i < nodeCount; i++) {
            this.#voltages.set(this.#nodeNames[i]!, x[i]!);
        }
        for (let i = 0; i < components.length; i++) {
            const c = components[i]!;
            const row = (c as { row?: number }).row;
            c.updateState(
                this.voltage,
                dt,
                row !== undefined && row >= 0 ? x[row] : undefined,
            );
        }
    }
}
