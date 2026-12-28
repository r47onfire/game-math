import { abs, floor, sqrt } from "lib0/math";
import { szudzikPair } from "../hash";

/**
 * Solve A x = rhs for dense row-major A (n x n) into out, by Gaussian
 * elimination with partial pivoting. A and rhs are mutated (scratch). Returns
 * false if singular. Shared by SparseMatrix and physics joints.
 */
export const solveLinear = (
    a: Float64Array,
    n: number,
    rhs: Float64Array,
    out: Float64Array,
): boolean => {
    for (let col = 0; col < n; col++) {
        let pivot = col;
        let pivotAbs = abs(a[col * n + col]!);
        for (let r = col + 1; r < n; r++) {
            const v = abs(a[r * n + col]!);
            if (v > pivotAbs) {
                pivot = r;
                pivotAbs = v;
            }
        }
        if (pivotAbs < 1e-300) return false;
        if (pivot !== col) {
            for (let c = col; c < n; c++) {
                const tmp = a[col * n + c]!;
                a[col * n + c] = a[pivot * n + c]!;
                a[pivot * n + c] = tmp;
            }
            const tmp = rhs[col]!;
            rhs[col] = rhs[pivot]!;
            rhs[pivot] = tmp;
        }
        const piv = a[col * n + col]!;
        for (let r = col + 1; r < n; r++) {
            const f = a[r * n + col]! / piv;
            if (f === 0) continue;
            a[r * n + col] = 0;
            for (let c = col + 1; c < n; c++) {
                a[r * n + c]! -= f * a[col * n + c]!;
            }
            rhs[r]! -= f * rhs[col]!;
        }
    }
    for (let r = n - 1; r >= 0; r--) {
        let sum = rhs[r]!;
        for (let c = r + 1; c < n; c++) sum -= a[r * n + c]! * out[c]!;
        out[r] = sum / a[r * n + r]!;
    }
    return true;
};

/**
 * Solve A x = rhs for n <= 3 via Cramer's rule into out; false if singular.
 * Straight-line arithmetic beats Gaussian elimination's loops and pivot search
 * at this size; use {@link solveLinear} for anything larger. A and rhs are
 * _not_ mutated (unlike {@link solveLinear}).
 */
export const solveLinearSmall = (
    a: Float64Array,
    n: number,
    rhs: Float64Array,
    out: Float64Array,
): boolean => {
    if (n === 1) {
        if (a[0] === 0) return false;
        out[0] = rhs[0]! / a[0]!;
        return true;
    }
    if (n === 2) {
        const det = a[0]! * a[3]! - a[1]! * a[2]!;
        if (det === 0) return false;
        out[0] = (rhs[0]! * a[3]! - a[1]! * rhs[1]!) / det;
        out[1] = (a[0]! * rhs[1]! - rhs[0]! * a[2]!) / det;
        return true;
    }
    const det =
        a[0]! * (a[4]! * a[8]! - a[5]! * a[7]!) -
        a[1]! * (a[3]! * a[8]! - a[5]! * a[6]!) +
        a[2]! * (a[3]! * a[7]! - a[4]! * a[6]!);
    if (det === 0) return false;
    const invDet = 1 / det;
    out[0] =
        (rhs[0]! * (a[4]! * a[8]! - a[5]! * a[7]!) -
            a[1]! * (rhs[1]! * a[8]! - a[5]! * rhs[2]!) +
            a[2]! * (rhs[1]! * a[7]! - a[4]! * rhs[2]!)) *
        invDet;
    out[1] =
        (a[0]! * (rhs[1]! * a[8]! - a[5]! * rhs[2]!) -
            rhs[0]! * (a[3]! * a[8]! - a[5]! * a[6]!) +
            a[2]! * (a[3]! * rhs[2]! - rhs[1]! * a[6]!)) *
        invDet;
    out[2] =
        (a[0]! * (a[4]! * rhs[2]! - rhs[1]! * a[7]!) -
            a[1]! * (a[3]! * rhs[2]! - rhs[1]! * a[6]!) +
            rhs[0]! * (a[3]! * a[7]! - a[4]! * a[6]!)) *
        invDet;
    return true;
};

/**
 * Sparse square matrix in dictionary-of-keys form: only nonzero entries are
 * stored, so stamping a mostly-empty system (circuit MNA with parasitic
 * internal nodes, say) allocates nothing per zero. Size grows on demand as
 * entries are added.
 */
export class SparseMatrix {
    #index = new Map<number, number>();
    #keys: number[] = [];
    #values: number[] = [];
    #dense = new Float64Array(0);
    #rows: Map<number, number>[] = [];
    #patternHash = 0;
    #patternSize = -1;
    #steps: [pivotRow: number, pivotCol: number, targets: number[]][] = [];
    // Ordering scratch, pooled at the largest extent seen: circuit size only
    // changes while editing, so these stop allocating once running.
    #pattern: Set<number>[] = [];
    #colCounts = new Int32Array(0);
    #active: boolean[] = [];
    /**
     * Current dimension: the matrix is always square. It grows as entries are
     * added and resets to 0 on clear().
     */
    size = 0;

    /**
     * Drops all entries and resets size to 0, keeping internal scratch for
     * reuse.
     */
    clear(): void {
        this.#index.clear();
        this.#keys.length = 0;
        this.#values.length = 0;
        this.size = 0;
    }

    /** Add value to entry (row, col), growing size to fit. */
    add(row: number, col: number, value: number): void {
        if (value === 0) return;
        if (row >= this.size) this.size = row + 1;
        if (col >= this.size) this.size = col + 1;
        const key = szudzikPair(row, col);
        const i = this.#index.get(key);
        if (i === undefined) {
            this.#index.set(key, this.#keys.length);
            this.#keys.push(key);
            this.#values.push(value);
        } else {
            this.#values[i]! += value;
        }
    }

    /** Entry (row, col), or 0 if nothing was stored there. */
    get(row: number, col: number): number {
        const i = this.#index.get(szudzikPair(row, col));
        return i === undefined ? 0 : this.#values[i]!;
    }

    /**
     * How many entries are currently stored (an entry that accumulated back to
     * 0 still counts).
     */
    get entryCount(): number {
        return this.#keys.length;
    }

    /**
     * Solve this * x = rhs into out. rhs is mutated (scratch); out must hold at
     * least size entries. Returns false if singular. Small systems densify into
     * reused scratch (dense Float64 beats sparse bookkeeping there); larger
     * ones use sparse elimination with a Markowitz ordering computed once per
     * sparsity pattern and cached, so repeated solves with the same topology
     * (circuit Newton iterations) only replay the numeric phase.
     */
    solve(rhs: Float64Array, out: Float64Array): boolean {
        const n = this.size;
        if (n < 64) {
            if (this.#dense.length < n * n) {
                this.#dense = new Float64Array(n * n);
            }
            const dense = this.#dense;
            dense.fill(0, 0, n * n);
            for (let i = 0; i < this.#keys.length; i++) {
                const key = this.#keys[i]!;
                const root = floor(sqrt(key));
                const rest = key - root * root;
                const row = rest < root ? rest : root;
                const col = rest < root ? root : rest - root;
                dense[row * n + col] = this.#values[i]!;
            }
            return solveLinear(dense, n, rhs, out);
        }
        this.#ensureOrdering(n);
        while (this.#rows.length < n) this.#rows.push(new Map());
        const rows = this.#rows;
        for (let r = 0; r < n; r++) rows[r]!.clear();
        for (let i = 0; i < this.#keys.length; i++) {
            const key = this.#keys[i]!;
            const root = floor(sqrt(key));
            const rest = key - root * root;
            const row = rest < root ? rest : root;
            const col = rest < root ? root : rest - root;
            rows[row]!.set(col, this.#values[i]!);
        }
        for (let s = 0; s < this.#steps.length; s++) {
            const { 0: pivotRow, 1: pivotCol, 2: targets } = this.#steps[s]!;
            const prow = rows[pivotRow]!;
            const pivot = prow.get(pivotCol)!;
            if (abs(pivot) < 1e-300) return false;
            for (let t = 0; t < targets.length; t++) {
                const r = targets[t]!;
                const row = rows[r]!;
                const factor = row.get(pivotCol)! / pivot;
                row.delete(pivotCol);
                for (const [c, v] of prow) {
                    if (c === pivotCol) continue;
                    const existing = row.get(c);
                    row.set(
                        c,
                        existing === undefined
                            ? -factor * v
                            : existing - factor * v,
                    );
                }
                rhs[r]! -= factor * rhs[pivotRow]!;
            }
        }
        for (let s = this.#steps.length - 1; s >= 0; s--) {
            const { 0: pivotRow, 1: pivotCol } = this.#steps[s]!;
            let sum = rhs[pivotRow]!;
            for (const [col, v] of rows[pivotRow]!) {
                if (col !== pivotCol) sum -= v * out[col]!;
            }
            out[pivotCol] = sum / rows[pivotRow]!.get(pivotCol)!;
        }
        return true;
    }

    /** Markowitz ordering for the current sparsity pattern, cached by hash. */
    #ensureOrdering(n: number): void {
        let hash = n;
        for (let i = 0; i < this.#keys.length; i++) {
            hash = (hash * 31 + this.#keys[i]!) | 0;
        }
        if (hash === this.#patternHash && n === this.#patternSize) return;
        this.#patternHash = hash;
        this.#patternSize = n;
        while (this.#pattern.length < n) this.#pattern.push(new Set());
        if (this.#colCounts.length < n) this.#colCounts = new Int32Array(n);
        const pattern = this.#pattern;
        const colCounts = this.#colCounts;
        colCounts.fill(0, 0, n);
        for (let r = 0; r < n; r++) pattern[r]!.clear();
        for (let i = 0; i < this.#keys.length; i++) {
            const key = this.#keys[i]!;
            const root = floor(sqrt(key));
            const rest = key - root * root;
            const row = rest < root ? rest : root;
            const col = rest < root ? root : rest - root;
            pattern[row]!.add(col);
            colCounts[col]!++;
        }
        const active = this.#active;
        for (let r = 0; r < n; r++) active[r] = true;
        for (let step = 0; step < n; step++) {
            let bestRow = -1;
            let bestCol = -1;
            let bestCost = Infinity;
            for (let r = 0; r < n; r++) {
                if (!active[r]) continue;
                const rowCost = pattern[r]!.size - 1;
                for (const c of pattern[r]!) {
                    const cost = rowCost * (colCounts[c]! - 1);
                    if (cost < bestCost) {
                        bestCost = cost;
                        bestRow = r;
                        bestCol = c;
                    }
                }
            }
            // Reuse the previous ordering's step tuple and targets array.
            let entry = this.#steps[step];
            if (!entry) {
                entry = [0, 0, []];
                this.#steps[step] = entry;
            }
            const targets = entry[2];
            targets.length = 0;
            for (let r = 0; r < n; r++) {
                if (!active[r] || r === bestRow) continue;
                if (!pattern[r]!.has(bestCol)) continue;
                targets.push(r);
                pattern[r]!.delete(bestCol);
                colCounts[bestCol]!--;
                for (const c of pattern[bestRow]!) {
                    if (c === bestCol || pattern[r]!.has(c)) continue;
                    pattern[r]!.add(c);
                    colCounts[c]!++;
                }
            }
            colCounts[bestCol] = 0;
            active[bestRow] = false;
            entry[0] = bestRow;
            entry[1] = bestCol;
        }
        this.#steps.length = n;
    }
}
