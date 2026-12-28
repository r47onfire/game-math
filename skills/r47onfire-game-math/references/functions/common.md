# Functions

## common

### `issubclass`
Whether sub is a strict subclass of super_ (sub.prototype instanceof super_);
a class is not a subclass of itself.
```ts
issubclass<A, B>(sub: (args: any[]) => A, super_: (args: any[]) => B): A extends B ? true : B extends A ? false : boolean
```
**Parameters:**
- `sub: (args: any[]) => A`
- `super_: (args: any[]) => B`
**Returns:** `A extends B ? true : B extends A ? false : boolean`

### `id`
A stable numeric id for an object identity, assigned incrementally from 0 on
first sight; the object is held weakly.
```ts
id(obj: object): number
```
**Parameters:**
- `obj: object`
**Returns:** `number`

### `rotate32`
Computes (x &lt;&lt; shr) | (x &gt;&gt; (32 - shr)) in signed 32-bit arithmetic.
```ts
rotate32(x: number, shr: number): number
```
**Parameters:**
- `x: number`
- `shr: number`
**Returns:** `number`
