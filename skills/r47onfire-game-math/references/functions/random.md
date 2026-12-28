# Functions

## random

### `alea`
```ts
alea(seeds: string[]): RandomSource
```
**Parameters:**
- `seeds: string[]`
**Returns:** `RandomSource`

### `LCG`
```ts
LCG(seed: number): RandomSource
```
**Parameters:**
- `seed: number`
**Returns:** `RandomSource`

### `Random_floatBetween`
Generate a random number between two values.
```ts
Random_floatBetween(random: RandomSource, a: number, b: number): number
```
**Parameters:**
- `random: RandomSource`
- `a: number` — The minimum value.
- `b: number` — The maximum value.
**Returns:** `number` — A number between a and b.
```js
    const rng = ...;
    const value = Random_floatBetween(rng, 10, 20) // Returns number between 10-20
    ```;

### `Random_intBetween`
```ts
Random_intBetween(random: RandomSource, a: number, b: number): number
```
**Parameters:**
- `random: RandomSource`
- `a: number`
- `b: number`
**Returns:** `number`

### `Random_floatBelow`
```ts
Random_floatBelow(random: RandomSource, a: number): number
```
**Parameters:**
- `random: RandomSource`
- `a: number`
**Returns:** `number`

### `Random_intBelow`
```ts
Random_intBelow(random: RandomSource, a: number): number
```
**Parameters:**
- `random: RandomSource`
- `a: number`
**Returns:** `number`

### `Random_vec2`
Generate a random 2D vector between two vectors.
```ts
Random_vec2(random: RandomSource, a: Vec2, b: Vec2): Vec2
```
**Parameters:**
- `random: RandomSource`
- `a: Vec2` — The minimum vector.
- `b: Vec2` — The maximum vector.
**Returns:** `Vec2` — A vector between vectors a and b.
```js
    const rng = new RNG(Date.now());
    const vec = Random_vec2(rng, vec2(0, 0), vec2(100, 100));
    ```;

### `Random_color`
Generate a random color between two colors.
```ts
Random_color(random: RandomSource, a: Color, b: Color): Color
```
**Parameters:**
- `random: RandomSource`
- `a: Color` — The first color.
- `b: Color` — The second color.
**Returns:** `Color` — A color between colors a and b.
```js
    const rng = ...;
    const color = Random_color(rng, new Color(0,0,0), new Color(255,255,255))
    ```;

### `Random_chance`
```ts
Random_chance(random: RandomSource, p: number): boolean
```
**Parameters:**
- `random: RandomSource`
- `p: number`
**Returns:** `boolean`

### `Random_shuffle_inPlace`
```ts
Random_shuffle_inPlace<T>(random: RandomSource, list: T[]): T[]
```
**Parameters:**
- `random: RandomSource`
- `list: T[]`
**Returns:** `T[]`

### `Random_sample`
```ts
Random_sample<T>(random: RandomSource, list: T[], count: number): T[]
```
**Parameters:**
- `random: RandomSource`
- `list: T[]`
- `count: number`
**Returns:** `T[]`

### `Random_choice`
```ts
Random_choice<T>(random: RandomSource, list: T[]): T
```
**Parameters:**
- `random: RandomSource`
- `list: T[]`
**Returns:** `T`

### `Random_indexWeighted`
```ts
Random_indexWeighted(random: RandomSource, probabilities: number[]): number
```
**Parameters:**
- `random: RandomSource`
- `probabilities: number[]`
**Returns:** `number`

### `Random_chooseWeighted`
```ts
Random_chooseWeighted<T>(random: RandomSource, items: Map<T, number> | Record<string, number> | [T, number][]): T
```
**Parameters:**
- `random: RandomSource`
- `items: Map<T, number> | Record<string, number> | [T, number][]`
**Returns:** `T`

### `xorshift32`
```ts
xorshift32(seed: number): RandomSource
```
**Parameters:**
- `seed: number`
**Returns:** `RandomSource`
