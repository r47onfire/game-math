import { max } from "lib0/math";

/**
 * A dense rows x cols matrix, zero-filled on creation; rows and cols both
 * default to 1.
 */
export class Matrix {
    /**
     * Zero-indexed and stored in row-major order, the element at row `i` and
     * column `j` is at index `i * cols + j`
     */
    data: Float64Array;
    constructor(
        public rows = 1,
        public cols = 1,
    ) {
        this.data = new Float64Array(rows * cols);
    }
}
/** Whether m is 1x1. */
export const Matrix_isScalar = (m: Matrix) => {
    return m.rows == 1 && m.cols == 1;
};
/** The single entry of a 1x1 matrix; throws if m is not 1x1. */
export const Matrix_toScalar = (m: Matrix): number => {
    if (!Matrix_isScalar(m))
        throw new Error(`Cannot convert ${m.rows}x${m.cols} matrix to scalar`);
    return m.data[0]!;
};
/**
 * M as a column vector: a row vector is transposed in place and a column vector
 * is returned as-is (either way the same object); throws for a matrix that is
 * neither.
 */
export const Matrix_asColumn = (m: Matrix): Matrix => {
    if (m.rows == 1) return Matrix_transpose_i(m);
    if (m.cols != 1)
        throw new Error("expected a column vector, but got a matrix");
    return m;
};
/** Whether m and other have the same dimensions and equal entries. */
export const Matrix_equals = (m: Matrix, other: Matrix) => {
    const r = other.rows,
        c = other.cols;
    if (r != m.rows || c != m.cols) return false;
    for (let i = 0; i < r; i++)
        for (let j = 0; j < c; j++)
            if (Matrix_get(m, i, j) != Matrix_get(other, i, j)) return false;
    return true;
};
/**
 * Resizes m to rows x cols in place, entries keep their flat row-major
 * positions and the backing array only ever grows (freshly allocated space is
 * zero). Throws if either dimension is below 1. Returns m.
 */
export const Matrix_resize_i = (
    m: Matrix,
    rows: number,
    cols: number,
): Matrix => {
    if (rows < 1 || cols < 1)
        throw new Error(`invalid dimensions: ${rows}x${cols}`);
    const newLen = rows * cols;
    if (m.data.length < newLen) {
        const newData = new Float64Array(newLen);
        newData.set(m.data);
        m.data = newData;
    }
    m.rows = rows;
    m.cols = cols;
    return m;
};
/** Sets every entry of m to value, in place; returns m. */
export const Matrix_fill_i = (m: Matrix, value: number): Matrix => {
    m.data.fill(value, 0, m.rows * m.cols);
    return m;
};
/**
 * Resizes m in place to rows x cols (null keeps the current dimension), filling
 * entries past the old end with m's previous last entry; returns m.
 */
export const Matrix_smear_i = (
    m: Matrix,
    rows: number | null,
    cols: number | null,
): Matrix => {
    const lastIndex = m.rows * m.cols;
    const last = m.data[lastIndex - 1]!;
    rows ??= m.rows;
    cols ??= m.cols;
    Matrix_resize_i(m, rows, cols);
    m.data.fill(last, lastIndex, rows * cols);
    return m;
};
/** Resizes m to 1x1 in place and sets its entry to value; returns m. */
export const Matrix_setScalar_i = (m: Matrix, value: number): Matrix => {
    Matrix_resize_i(m, 1, 1);
    m.data[0] = value;
    return m;
};
/** New 1x1 Matrix holding x. */
export const Matrix_fromScalar = (x: number): Matrix => {
    const m = new Matrix(1, 1);
    m.data[0] = x;
    return m;
};
/** New column Matrix (x.length x 1) holding the entries of x. */
export const Matrix_fromVector = (x: number[]) => {
    const m = new Matrix(x.length, 1);
    m.data.set(x);
    return m;
};
/**
 * New Matrix from a list of rows; short rows are zero-padded to the longest
 * row's length.
 */
export const Matrix_from2DList = (xs: number[][]) => {
    const rows = xs.length;
    const cols = xs.reduce((m, r) => (r.length > m ? r.length : m), 0);
    const m = new Matrix(rows, cols);
    for (let r = 0; r < rows; r++) {
        m.data.set(xs[r]!, r * cols);
    }
    return m;
};
/** Copies from's dimensions and entries into m, mutating m; returns m. */
export const Matrix_copyFrom = (m: Matrix, from: Matrix) => {
    Matrix_resize_i(m, from.rows, from.cols);
    m.data.set(from.data);
    return m;
};
/** Sets m[row][col] to data; throws if row or col is past the matrix bounds. */
export const Matrix_put = (
    m: Matrix,
    row: number,
    col: number,
    data: number,
) => {
    if (row >= m.rows || col >= m.cols)
        throw new Error(
            `row ${row}, col ${col} out of range for ${m.rows}x${m.cols} matrix`,
        );
    m.data[row * m.cols + col] = data;
};
/** Returns m[row][col]; throws if row or col is past the matrix bounds. */
export const Matrix_get = (m: Matrix, row: number, col: number) => {
    if (row >= m.rows || col >= m.cols)
        throw new Error(
            `row ${row}, col ${col} out of range for ${m.rows}x${m.cols} matrix`,
        );
    return m.data[row * m.cols + col]!;
};
/**
 * Copies the clipboard-sized block of source whose top-left corner is (top,
 * left) into clipboard, mutating clipboard; throws if that block does not fit
 * in source.
 */
export const Matrix_cut = (
    clipboard: Matrix,
    top: number,
    left: number,
    source: Matrix,
) => {
    if (
        source.cols < left + clipboard.cols ||
        source.rows < top + clipboard.rows
    )
        throw new Error(
            `not enough room to cut from ${clipboard.rows}x${clipboard.cols} matrix into ${source.rows}x${source.cols} at ${top},${left}`,
        );
    for (
        let selfRow = 0, sourceRow = top;
        selfRow < clipboard.rows;
        selfRow++, sourceRow++
    )
        for (
            let selfCol = 0, sourceCol = left;
            selfCol < clipboard.cols;
            selfCol++, sourceCol++
        )
            Matrix_put(
                clipboard,
                selfRow,
                selfCol,
                Matrix_get(source, sourceRow, sourceCol),
            );
};
/**
 * Copies clipboard into target with its top-left corner at (top, left),
 * mutating target; throws if clipboard does not fit there.
 */
export const Matrix_paste = (
    clipboard: Matrix,
    top: number,
    left: number,
    target: Matrix,
) => {
    if (
        target.cols < left + clipboard.cols ||
        target.rows < top + clipboard.rows
    )
        throw new Error(
            `not enough room to paste ${clipboard.rows}x${clipboard.cols} matrix into ${target.rows}x${target.cols} at ${top},${left}`,
        );
    for (
        let selfRow = 0, targetRow = top;
        selfRow < clipboard.rows;
        selfRow++, targetRow++
    )
        for (
            let selfCol = 0, targetCol = left;
            selfCol < clipboard.cols;
            selfCol++, targetCol++
        )
            Matrix_put(
                target,
                targetRow,
                targetCol,
                Matrix_get(clipboard, selfRow, selfCol),
            );
};
/** New Matrix with the same dimensions and entries as m. */
export const Matrix_clone = (m: Matrix) =>
    Matrix_copyFrom(new Matrix(m.rows, m.cols), m);
/** Replaces each entry of m with op(entry, row, col), in place; returns m. */
export const Matrix_applyUnary = (
    m: Matrix,
    op: (x: number, row: number, col: number) => number,
): Matrix => {
    for (let i = 0; i < m.rows; i++)
        for (let j = 0; j < m.cols; j++)
            Matrix_put(m, i, j, op(Matrix_get(m, i, j), i, j));
    return m;
};
/**
 * Replaces each entry of m with op(m entry, right entry, row, col), in place; a
 * 1x1 operand is first smeared to the other's size (mutating it). Returns m.
 */
export const Matrix_applyBinary = (
    m: Matrix,
    op: (x: number, y: number, row: number, col: number) => number,
    right: Matrix,
): Matrix => {
    zipsize(m, [right]);
    const rows = m.rows,
        cols = m.cols;
    for (let i = 0; i < rows; i++)
        for (let j = 0; j < cols; j++)
            Matrix_put(
                m,
                i,
                j,
                op(Matrix_get(m, i, j), Matrix_get(right, i, j), i, j),
            );
    return m;
};
/**
 * Replaces each entry of m with op(m entry, args, row, col), where args holds
 * the matching entries of rest, in place; 1x1 operands are first smeared to the
 * common size (mutating them), and argArray, if given, is reused as the args
 * scratch. Returns m.
 */
export const Matrix_applyMulti = <A extends number[]>(
    m: Matrix,
    op: (first: number, args: A, row: number, col: number) => number,
    rest: Matrix[],
    argArray?: A,
): Matrix => {
    zipsize(m, rest);
    argArray ??= rest.map((_) => 0) as A;
    for (let i = 0; i < m.rows; i++) {
        for (let j = 0; j < m.cols; j++) {
            for (let a = 0; a <= rest.length; a++) {
                argArray[a] = Matrix_get(rest[a]!, i, j);
            }
            Matrix_put(m, i, j, op(Matrix_get(m, i, j), argArray, i, j));
        }
    }
    return m;
};
/** New Matrix: the matrix product left * right; throws on a dimension mismatch. */
export const Matrix_mul_Matrix = (left: Matrix, right: Matrix): Matrix => {
    if (left.cols != right.rows) {
        throw new Error(
            `dimension mismatch for matrix multiply (${left.rows}x${left.cols} and ${right.rows}x${right.cols})`,
        );
    }
    const aNumRows = left.rows,
        aNumCols = left.cols,
        bNumCols = right.cols,
        out = new Matrix(aNumRows, bNumCols);
    for (let r = 0; r < aNumRows; r++) {
        for (let c = 0; c < bNumCols; c++) {
            let sum = 0;
            for (let i = 0; i < aNumCols; i++)
                sum += Matrix_get(left, r, i) * Matrix_get(right, i, c);
            Matrix_put(out, r, c, sum);
        }
    }
    return out;
};

const _transposePermutationCache: Map<
    number,
    Map<number, number[]>
> = new Map();
const _getPermuter = (r: number, c: number): number[] =>
    _transposePermutationCache
        .getOrInsertComputed(r, () => new Map())
        .getOrInsertComputed(c, () => {
            const n = r * c;
            const map = new Array(n);
            for (let ri = 0; ri < r; ri++)
                for (let ci = 0; ci < c; ci++) map[ci * r + ri] = ri * c + ci;
            return map;
        });
/** Transposes m in place and returns the same object. */
export const Matrix_transpose_i = (m: Matrix): Matrix => {
    const r = m.rows;
    const c = m.cols;
    const data = m.data;
    if (r == 1 || c == 1) {
        // special case for row / column vector: do nothing
    } else if (r == c) {
        // special case for square matrix
        for (let i = 0; i < r; i++) {
            for (let j = i + 1; j < r; j++) {
                const a = i * r + j;
                const b = j * r + i;
                const tmp = data[a]!;
                data[a] = data[b]!;
                data[b] = tmp;
            }
        }
    } else {
        const order = _getPermuter(r, c);
        const temp = new Float64Array(m.data);
        for (let i = 0; i < order.length; i++) {
            m.data[i] = temp[order[i]!]!;
        }
    }
    m.rows = c;
    m.cols = r;
    return m;
};
// For debugging
/** M as tab-separated rows joined by newlines, for debugging. */
export const Matrix_dump = (m: Matrix): string => {
    let out = "";
    for (let row = 0; row < m.rows; row++) {
        if (row > 0) out += "\n";
        out += m.data.subarray(row * m.cols, (row + 1) * m.cols).join("\t");
    }
    return out;
};

/** Ensures all of the matrices are all the same size or expands 1x1s to match */
const zipsize = (m1: Matrix, l: Matrix[]) => {
    let w = m1.cols,
        h = m1.rows,
        i = 0;
    const len1 = l.length;
    for (; i < len1; i++) {
        w = max(l[i]!.cols, w);
        h = max(l[i]!.rows, h);
    }
    const len = l.length;
    for (i = 0; i <= len; i++) {
        const m = i === len ? m1 : l[i]!;
        if (m.rows === 1 && m.cols === 1) Matrix_smear_i(m, h, w);
        else if (m.rows !== h && m.cols !== w) {
            throw new Error(
                `matrix size mismatch. expected ${h}x${w} or 1x1 but got ${m.rows}x${m.cols}`,
            );
        }
    }
};
