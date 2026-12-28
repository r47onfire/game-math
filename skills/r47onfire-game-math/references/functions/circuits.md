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
```ts
Dual_set(out: Dual, val: number): Dual
```
**Parameters:**
- `out: Dual`
- `val: number`
**Returns:** `Dual`

### `Dual_copy`
```ts
Dual_copy(a: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_add_m`
```ts
Dual_add_m(a: Dual, b: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_add`
```ts
Dual_add(a: Dual, b: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
**Returns:** `Dual`

### `Dual_addS_m`
```ts
Dual_addS_m(a: Dual, s: number, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
- `out: Dual`
**Returns:** `Dual`

### `Dual_addS`
```ts
Dual_addS(a: Dual, s: number): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
**Returns:** `Dual`

### `Dual_sub_m`
```ts
Dual_sub_m(a: Dual, b: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_sub`
```ts
Dual_sub(a: Dual, b: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
**Returns:** `Dual`

### `Dual_subS_m`
```ts
Dual_subS_m(a: Dual, s: number, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
- `out: Dual`
**Returns:** `Dual`

### `Dual_subS`
```ts
Dual_subS(a: Dual, s: number): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
**Returns:** `Dual`

### `Dual_mul_m`
```ts
Dual_mul_m(a: Dual, b: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_mul`
```ts
Dual_mul(a: Dual, b: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
**Returns:** `Dual`

### `Dual_mulS_m`
```ts
Dual_mulS_m(a: Dual, s: number, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
- `out: Dual`
**Returns:** `Dual`

### `Dual_mulS`
```ts
Dual_mulS(a: Dual, s: number): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
**Returns:** `Dual`

### `Dual_div_m`
```ts
Dual_div_m(a: Dual, b: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_div`
```ts
Dual_div(a: Dual, b: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `b: Dual`
**Returns:** `Dual`

### `Dual_divS_m`
```ts
Dual_divS_m(a: Dual, s: number, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
- `out: Dual`
**Returns:** `Dual`

### `Dual_divS`
```ts
Dual_divS(a: Dual, s: number): Dual
```
**Parameters:**
- `a: Dual`
- `s: number`
**Returns:** `Dual`

### `Dual_neg_m`
```ts
Dual_neg_m(a: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_neg`
```ts
Dual_neg(a: Dual): Dual
```
**Parameters:**
- `a: Dual`
**Returns:** `Dual`

### `Dual_exp_m`
```ts
Dual_exp_m(a: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_exp`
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
```ts
Dual_expClamped(a: Dual, maxArg: number): Dual
```
**Parameters:**
- `a: Dual`
- `maxArg: number` — default: `80`
**Returns:** `Dual`

### `Dual_log_m`
```ts
Dual_log_m(a: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_log`
```ts
Dual_log(a: Dual): Dual
```
**Parameters:**
- `a: Dual`
**Returns:** `Dual`

### `Dual_sqrt_m`
```ts
Dual_sqrt_m(a: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_sqrt`
```ts
Dual_sqrt(a: Dual): Dual
```
**Parameters:**
- `a: Dual`
**Returns:** `Dual`

### `Dual_tanh_m`
```ts
Dual_tanh_m(a: Dual, out: Dual): Dual
```
**Parameters:**
- `a: Dual`
- `out: Dual`
**Returns:** `Dual`

### `Dual_tanh`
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
```ts
Dual_powS(a: Dual, p: number): Dual
```
**Parameters:**
- `a: Dual`
- `p: number`
**Returns:** `Dual`
