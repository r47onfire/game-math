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
 * entries are added. solve() densifies into reused scratch and runs solveLinear
 * -- for the small systems this library solves, dense elimination on the
 * densified matrix beats sparse LU bookkeeping; the win is in stamping/storage,
 * not the solve.
 */
export class SparseMatrix {
    #index = new Map<number, number>();
    #keys: number[] = [];
    #values: number[] = [];
    #dense = new Float64Array(0);
    size = 0;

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

    get(row: number, col: number): number {
        const i = this.#index.get(szudzikPair(row, col));
        return i === undefined ? 0 : this.#values[i]!;
    }

    get entryCount(): number {
        return this.#keys.length;
    }

    /**
     * Solve this * x = rhs into out. rhs is mutated (scratch); out must hold at
     * least size entries. Returns false if singular.
     */
    solve(rhs: Float64Array, out: Float64Array): boolean {
        const n = this.size;
        if (this.#dense.length < n * n) {
            this.#dense = new Float64Array(n * n);
        }
        const dense = this.#dense;
        dense.fill(0, 0, n * n);
        for (let i = 0; i < this.#keys.length; i++) {
            const key = this.#keys[i]!;
            // unszudzik, inlined to avoid the tuple allocation.
            const root = floor(sqrt(key));
            const rest = key - root * root;
            const row = rest < root ? rest : root;
            const col = rest < root ? root : rest - root;
            dense[row * n + col] = this.#values[i]!;
        }
        return solveLinear(dense, n, rhs, out);
    }
}
