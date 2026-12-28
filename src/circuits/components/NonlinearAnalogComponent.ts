import { NodeName, StampContext } from "../AnalogCircuit";
import { AnalogComponent } from "../AnalogComponent";
import { Dual } from "../dual";
import { clamp } from "../../misc";

/**
 * Generic nonlinear component via dual-number automatic differentiation.
 * Subclasses write one eval(): terminal voltages (Dual) in, currents INTO each
 * terminal (Dual) out. The Jacobian di/dv comes from the output gradients,
 * exact to float precision, and stamps as a conductance matrix plus offset
 * currents each Newton iteration. Branching on .val is allowed (piecewise
 * models); state lives outside eval and updates in updateState.
 */
export abstract class NonlinearAnalogComponent extends AnalogComponent {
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
    /** Terminal nodes, in the order eval() receives them. */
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

    /** @internal First branch row from the last stamp, or -1 if none. */
    get row() {
        return this.#firstBranchRow;
    }

    /**
     * @internal Clamp operating-point movement per Newton iteration and record
     * the branch current.
     */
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

    /**
     * @internal Evaluate eval() with dual numbers and stamp the linearized
     * Jacobian plus offset currents.
     */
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
