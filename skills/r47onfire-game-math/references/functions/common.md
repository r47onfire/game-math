# Functions

## common

### `issubclass`
```ts
issubclass<A, B>(sub: (args: any[]) => A, super_: (args: any[]) => B): A extends B ? true : B extends A ? false : boolean
```
**Parameters:**
- `sub: (args: any[]) => A`
- `super_: (args: any[]) => B`
**Returns:** `A extends B ? true : B extends A ? false : boolean`

### `id`
```ts
id(obj: object): number
```
**Parameters:**
- `obj: object`
**Returns:** `number`

### `rotate32`
```ts
rotate32(x: number, shr: number): number
```
**Parameters:**
- `x: number`
- `shr: number`
**Returns:** `number`
