import { pow, sqrt, log } from "lib0/math";

const { exp, tanh } = Math;

/**
 * Forward-mode automatic differentiation with dual numbers: a value plus its
 * gradient with respect to N seeded inputs. Designed for analog electronics
 * simulation: seed terminal voltages with basis gradients, evaluate a
 * component's current equations once, and the output gradients are the exact
 * Jacobian di/dv -- no CAS, no finite differences, no hand-derived stamps.
 */
export class Dual {
    constructor(
        public val = 0,
        public grad: Float64Array = new Float64Array(0),
    ) {}
}

/** A new Dual with all-zeros gradient */
export const Dual_constant = (val: number, n: number): Dual => {
    return new Dual(val, new Float64Array(n));
};

/** Seeded input: value with gradient = basis vector i. */
export const Dual_variable = (val: number, i: number, n: number): Dual => {
    const grad = new Float64Array(n);
    grad[i] = 1;
    return new Dual(val, grad);
};

export const Dual_set = (out: Dual, val: number): Dual => {
    out.val = val;
    out.grad.fill(0);
    return out;
};

export const Dual_copy = (a: Dual, out: Dual): Dual => {
    out.val = a.val;
    out.grad.set(a.grad);
    return out;
};

const binary_m = (
    a: Dual,
    b: Dual | number,
    val: number,
    dA: number,
    dB: number,
    out: Dual,
): Dual => {
    const grad = out.grad;
    if (typeof b === "number") {
        for (let i = 0; i < grad.length; i++) {
            grad[i] = dA * a.grad[i]!;
        }
    } else {
        for (let i = 0; i < grad.length; i++) {
            grad[i] = dA * a.grad[i]! + dB * b.grad[i]!;
        }
    }
    out.val = val;
    return out;
};

const copyOfSize = (a: Dual): Dual =>
    new Dual(0, new Float64Array(a.grad.length));

export const Dual_add_m = (a: Dual, b: Dual, out: Dual): Dual =>
    binary_m(a, b, a.val + b.val, 1, 1, out);
export const Dual_add = (a: Dual, b: Dual): Dual =>
    Dual_add_m(a, b, copyOfSize(a));
export const Dual_addS_m = (a: Dual, s: number, out: Dual): Dual =>
    binary_m(a, s, a.val + s, 1, 0, out);
export const Dual_addS = (a: Dual, s: number): Dual =>
    Dual_addS_m(a, s, copyOfSize(a));

export const Dual_sub_m = (a: Dual, b: Dual, out: Dual): Dual =>
    binary_m(a, b, a.val - b.val, 1, -1, out);
export const Dual_sub = (a: Dual, b: Dual): Dual =>
    Dual_sub_m(a, b, copyOfSize(a));
export const Dual_subS_m = (a: Dual, s: number, out: Dual): Dual =>
    binary_m(a, s, a.val - s, 1, 0, out);
export const Dual_subS = (a: Dual, s: number): Dual =>
    Dual_subS_m(a, s, copyOfSize(a));

export const Dual_mul_m = (a: Dual, b: Dual, out: Dual): Dual =>
    binary_m(a, b, a.val * b.val, b.val, a.val, out);
export const Dual_mul = (a: Dual, b: Dual): Dual =>
    Dual_mul_m(a, b, copyOfSize(a));
export const Dual_mulS_m = (a: Dual, s: number, out: Dual): Dual =>
    binary_m(a, s, a.val * s, s, 0, out);
export const Dual_mulS = (a: Dual, s: number): Dual =>
    Dual_mulS_m(a, s, copyOfSize(a));

export const Dual_div_m = (a: Dual, b: Dual, out: Dual): Dual =>
    binary_m(a, b, a.val / b.val, 1 / b.val, -a.val / (b.val * b.val), out);
export const Dual_div = (a: Dual, b: Dual): Dual =>
    Dual_div_m(a, b, copyOfSize(a));
export const Dual_divS_m = (a: Dual, s: number, out: Dual): Dual =>
    binary_m(a, s, a.val / s, 1 / s, 0, out);
export const Dual_divS = (a: Dual, s: number): Dual =>
    Dual_divS_m(a, s, copyOfSize(a));

export const Dual_neg_m = (a: Dual, out: Dual): Dual =>
    binary_m(a, 0, -a.val, -1, 0, out);
export const Dual_neg = (a: Dual): Dual => Dual_neg_m(a, copyOfSize(a));

export const Dual_exp_m = (a: Dual, out: Dual): Dual => {
    const e = exp(a.val);
    return binary_m(a, 0, e, e, 0, out);
};
export const Dual_exp = (a: Dual): Dual => Dual_exp_m(a, copyOfSize(a));

/** Exp with argument clamping, for diode-like exponentials in eval. */
export const Dual_expClamped_m = (a: Dual, out: Dual, maxArg = 80): Dual => {
    if (a.val > maxArg) {
        // Linearize past the clamp so Newton's method still sees a slope.
        const e = exp(maxArg);
        return binary_m(a, 0, e + (a.val - maxArg) * e, e, 0, out);
    }
    return Dual_exp_m(a, out);
};
export const Dual_expClamped = (a: Dual, maxArg = 80): Dual =>
    Dual_expClamped_m(a, copyOfSize(a), maxArg);

export const Dual_log_m = (a: Dual, out: Dual): Dual =>
    binary_m(a, 0, log(a.val), 1 / a.val, 0, out);
export const Dual_log = (a: Dual): Dual => Dual_log_m(a, copyOfSize(a));

export const Dual_sqrt_m = (a: Dual, out: Dual): Dual => {
    const s = sqrt(a.val);
    return binary_m(a, 0, s, 0.5 / s, 0, out);
};
export const Dual_sqrt = (a: Dual): Dual => Dual_sqrt_m(a, copyOfSize(a));

export const Dual_tanh_m = (a: Dual, out: Dual): Dual => {
    const t = tanh(a.val);
    return binary_m(a, 0, t, 1 - t * t, 0, out);
};
export const Dual_tanh = (a: Dual): Dual => Dual_tanh_m(a, copyOfSize(a));

/** Constant power. */
export const Dual_powS_m = (a: Dual, p: number, out: Dual): Dual =>
    binary_m(a, 0, pow(a.val, p), p * pow(a.val, p - 1), 0, out);
export const Dual_powS = (a: Dual, p: number): Dual =>
    Dual_powS_m(a, p, copyOfSize(a));
