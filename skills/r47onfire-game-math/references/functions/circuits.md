# Functions

## circuits

### `Dual_constant`
A new Dual with all-zeros gradient
```ts
Dual_constant(val: number, n: number): Dual
```
**Parameters:**
- `val: number`
- `n: number`
**Returns:** `Dual`

### `Dual_variable`
Seeded input: value with gradient = basis vector i.
```ts
Dual_variable(val: number, i: number, n: number): Dual
```
**Parameters:**
- `val: number`
- `i: number`
- `n: number`
**Returns:** `Dual`

### `Dual_set`
Set out to the constant val (zero gradient) and return out.
```ts
Dual_set(out: Dual, val: number): Dual
```
**Parameters:**
- `out: Dual`
- `val: number`
**Returns:** `Dual`

### `Dual_copy`
Copy a into out (value and gradient) and return out.
```ts
Dual_copy(a: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_add_m`
Out = a + b, value and gradient; returns out.
```ts
Dual_add_m(a: Dual, b: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_add`
New Dual holding a + b.
```ts
Dual_add(a: Dual, b: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
**Returns:** `Dual`

### `Dual_addS_m`
Out = a + s for scalar s; returns out.
```ts
Dual_addS_m(a: Dual, s: number, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
- `out: Dual`
**Returns:** `Dual`

### `Dual_addS`
New Dual holding a + s for scalar s.
```ts
Dual_addS(a: Dual, s: number): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
**Returns:** `Dual`

### `Dual_sub_m`
Out = a - b, value and gradient; returns out.
```ts
Dual_sub_m(a: Dual, b: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_sub`
New Dual holding a - b.
```ts
Dual_sub(a: Dual, b: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
**Returns:** `Dual`

### `Dual_subS_m`
Out = a - s for scalar s; returns out.
```ts
Dual_subS_m(a: Dual, s: number, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
- `out: Dual`
**Returns:** `Dual`

### `Dual_subS`
New Dual holding a - s for scalar s.
```ts
Dual_subS(a: Dual, s: number): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
**Returns:** `Dual`

### `Dual_mul_m`
Out = a * b, value and gradient; returns out.
```ts
Dual_mul_m(a: Dual, b: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_mul`
New Dual holding a * b.
```ts
Dual_mul(a: Dual, b: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
**Returns:** `Dual`

### `Dual_mulS_m`
Out = a * s for scalar s; returns out.
```ts
Dual_mulS_m(a: Dual, s: number, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
- `out: Dual`
**Returns:** `Dual`

### `Dual_mulS`
New Dual holding a * s for scalar s.
```ts
Dual_mulS(a: Dual, s: number): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
**Returns:** `Dual`

### `Dual_div_m`
Out = a / b, value and gradient; returns out.
```ts
Dual_div_m(a: Dual, b: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_div`
New Dual holding a / b.
```ts
Dual_div(a: Dual, b: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
**Returns:** `Dual`

### `Dual_divS_m`
Out = a / s for scalar s; returns out.
```ts
Dual_divS_m(a: Dual, s: number, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
- `out: Dual`
**Returns:** `Dual`

### `Dual_divS`
New Dual holding a / s for scalar s.
```ts
Dual_divS(a: Dual, s: number): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
**Returns:** `Dual`

### `Dual_neg_m`
Out = -a, value and gradient; returns out.
```ts
Dual_neg_m(a: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_neg`
New Dual holding -a.
```ts
Dual_neg(a: Dual): Dual
```
**Parameters:**
- `a: Dual`
**Returns:** `Dual`

### `Dual_exp_m`
Out = exp(a), value and gradient; returns out.
```ts
Dual_exp_m(a: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_exp`
New Dual holding exp(a).
```ts
Dual_exp(a: Dual): Dual
```
**Parameters:**
- `a: Dual`
**Returns:** `Dual`

### `Dual_expClamped_m`
Exp with argument clamping, for diode-like exponentials in eval.
```ts
Dual_expClamped_m(a: Dual, out: Dual, maxArg: number): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
- `maxArg: number` — default: `80`
**Returns:** `Dual`

### `Dual_expClamped`
New Dual holding exp(a) with argument clamping (see Dual_expClamped_m);
maxArg defaults to 80.
```ts
Dual_expClamped(a: Dual, maxArg: number): Dual
```
**Parameters:**
- `a: Dual`
- `maxArg: number` — default: `80`
**Returns:** `Dual`

### `Dual_log_m`
Out = log(a) (natural), value and gradient; returns out.
```ts
Dual_log_m(a: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_log`
New Dual holding log(a) (natural).
```ts
Dual_log(a: Dual): Dual
```
**Parameters:**
- `a: Dual`
**Returns:** `Dual`

### `Dual_sqrt_m`
Out = sqrt(a), value and gradient; returns out.
```ts
Dual_sqrt_m(a: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_sqrt`
New Dual holding sqrt(a).
```ts
Dual_sqrt(a: Dual): Dual
```
**Parameters:**
- `a: Dual`
**Returns:** `Dual`

### `Dual_tanh_m`
Out = tanh(a), value and gradient; returns out.
```ts
Dual_tanh_m(a: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_tanh`
New Dual holding tanh(a).
```ts
Dual_tanh(a: Dual): Dual
```
**Parameters:**
- `a: Dual`
**Returns:** `Dual`

### `Dual_powS_m`
Constant power.
```ts
Dual_powS_m(a: Dual, p: number, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `p: number`
- `out: Dual`
**Returns:** `Dual`

### `Dual_powS`
New Dual holding a raised to the constant power p.
```ts
Dual_powS(a: Dual, p: number): Dual
```
**Parameters:**
- `a: Dual`
- `p: number`
**Returns:** `Dual`
