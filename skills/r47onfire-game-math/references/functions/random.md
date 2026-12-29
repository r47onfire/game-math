# Functions

## random

### `alea`
Create an Alea pseudorandom source. The same seeds always produce the same
sequence.

The algorithm is originally by Johannes Baagøe. The original article isn't
online anymore, but there is a snapshot on internet archive:
http://web.archive.org/web/20110928000343/http://baagoe.com/en/RandomMusings/javascript/
This is the slim TypeScript variant of this implementation:
https://github.com/coverslide/node-alea
```ts
alea(seeds: string[]): RandomSource
```
**Parameters:**
- `seeds: string[]` — Seed strings; if none are given, random seeds are used.
**Returns:** `RandomSource`

### `LCG`
Create a linear congruential pseudorandom source (the ANSI C constants
1103515245, 12345 and 0x80000000).
```ts
LCG(seed: number): RandomSource
```
**Parameters:**
- `seed: number` — The initial state.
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
Generate a random integer between two values: the floor of a random float
between them, so integer bounds a &lt; b give a result in [a, b).
```ts
Random_intBetween(random: RandomSource, a: number, b: number): number
```
**Parameters:**
- `random: RandomSource` — The random source.
- `a: number` — The minimum value.
- `b: number` — The maximum value (exclusive for integer bounds).
**Returns:** `number` — The floored random value.

### `Random_floatBelow`
Generate a random float below a bound.
```ts
Random_floatBelow(random: RandomSource, a: number): number
```
**Parameters:**
- `random: RandomSource` — The random source.
- `a: number` — The bound.
**Returns:** `number` — A number in [0, a) for a positive a.

### `Random_intBelow`
Generate a random integer below a bound.
```ts
Random_intBelow(random: RandomSource, a: number): number
```
**Parameters:**
- `random: RandomSource` — The random source.
- `a: number` — The bound (exclusive).
**Returns:** `number` — An integer in [0, a) for a positive integer a.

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
```ts
const rng = ...;
    const vec = Random_vec2(rng, new Vec2(0, 0), new Vec2(100, 100));
```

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
```ts
const rng = ...;
    const color = Random_color(rng, new Color(0,0,0), new Color(255,255,255))
```

### `Random_chance`
Roll against a probability.
```ts
Random_chance(random: RandomSource, p: number): boolean
```
**Parameters:**
- `random: RandomSource` — The random source.
- `p: number` — The probability of success, 0-1.
**Returns:** `boolean` — True with probability p (the roll succeeds on random() &lt;= p).

### `Random_shuffle_inPlace`
Shuffle a list in place (Fisher-Yates).
```ts
Random_shuffle_inPlace<T>(random: RandomSource, list: T[]): T[]
```
**Parameters:**
- `random: RandomSource` — The random source.
- `list: T[]` — The list to shuffle; it is mutated.
**Returns:** `T[]` — The same list, shuffled.

### `Random_sample`
Pick a random subset of a list, without modifying the list. If count is at
least the list length, a copy of the whole list is returned unshuffled.
```ts
Random_sample<T>(random: RandomSource, list: T[], count: number): T[]
```
**Parameters:**
- `random: RandomSource` — The random source.
- `list: T[]` — The list to sample from.
- `count: number` — How many items to pick.
**Returns:** `T[]` — Up to count items from the list, in random order.

### `Random_choice`
Pick a random item from a list.
```ts
Random_choice<T>(random: RandomSource, list: T[]): T
```
**Parameters:**
- `random: RandomSource` — The random source.
- `list: T[]` — The list to pick from; must not be empty.
**Returns:** `T` — One item of the list, chosen uniformly.

### `Random_indexWeighted`
Pick an index with probability proportional to its weight.
```ts
Random_indexWeighted(random: RandomSource, probabilities: number[]): number
```
**Parameters:**
- `random: RandomSource` — The random source.
- `probabilities: number[]` — The weight of each index; must not be empty.
**Returns:** `number` — An index into probabilities.

### `Random_chooseWeighted`
Pick an item with probability proportional to its weight.
```ts
Random_chooseWeighted<T>(random: RandomSource, items: Map<T, number> | Record<string, number> | [T, number][]): T
```
**Parameters:**
- `random: RandomSource` — The random source.
- `items: Map<T, number> | Record<string, number> | [T, number][]` — The items and their weights, as [item, weight] pairs, a Map
  from item to weight, or a record from item name to weight.
**Returns:** `T` — One of the items.

### `xorshift32`
Create a xorshift32 pseudorandom source.
```ts
xorshift32(seed: number): RandomSource
```
**Parameters:**
- `seed: number` — The initial 32-bit state; 0 is replaced by 1.
**Returns:** `RandomSource`
