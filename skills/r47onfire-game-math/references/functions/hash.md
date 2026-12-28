# Functions

## hash

### `javaHash`
Java string hash (hash = 31 * hash + charCode per character), as a signed
32-bit integer; the empty string hashes to 0.
```ts
javaHash(s: string): number
```
**Parameters:**
- `s: string`
**Returns:** `number`

### `szudzikPair`
Szudzik pairing: maps a pair of non-negative integers (x, y) to a unique
non-negative integer. From http://szudzik.com/ElegantPairing.pdf.
```ts
szudzikPair(x: number, y: number): number
```
**Parameters:**
- `x: number`
- `y: number`
**Returns:** `number`

### `unszudzik`
Inverse of szudzikPair: unpacks a paired key back into its [x, y] pair.
```ts
unszudzik(key: number): [number, number]
```
**Parameters:**
- `key: number`
**Returns:** `[number, number]`

### `szudzikPairSigned`
Szudzik pairing for signed integers. From
https://www.vertexfragment.com/ramblings/cantor-szudzik-pairing-functions/
(variant B).
```ts
szudzikPairSigned(x: number, y: number): number
```
**Parameters:**
- `x: number`
- `y: number`
**Returns:** `number`

### `mashToPoint`
Deterministic pseudo-random point derived from t, with both components in
[-1, 1). Returns a new Vec2.
```ts
mashToPoint(t: number): Vec2
```
**Parameters:**
- `t: number`
**Returns:** `Vec2`

### `mashPoint`
Deterministic pseudo-random number in [0, 1) derived from the (integer)
coordinates of p.
```ts
mashPoint(p: Vec2): number
```
**Parameters:**
- `p: Vec2`
**Returns:** `number`
