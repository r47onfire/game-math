# Functions

## color

### `Color_fromArray`
Create a color from an [r, g, b] array.
```ts
Color_fromArray(arr: [number, number, number]): Color
```
**Parameters:**
- `arr: [number, number, number]` — The red, green and blue channels, in that order (each clamped to
  0-255).
**Returns:** `Color` — The new color.

### `Color_fromHexN`
Create color from hex literal.
```ts
Color_fromHexN(hex: number): Color
```
**Parameters:**
- `hex: number`
**Returns:** `Color`
```ts
Color_fromHexN(0xfcef8d);
```

### `Color_fromHexStr`
Create color from hex string.
```ts
Color_fromHexStr(hex: string): Color
```
**Parameters:**
- `hex: string`
**Returns:** `Color`
**Throws:** If the format is not recognized
```ts
Color_fromHexStr("#5ba675");
    Color_fromHexStr("d46eb3");
```

### `Color_fromHSL`
Create a color from HSL values, each in the range 0-1 (hue is a fraction of a
full turn, so 0 and 1 are both red).
```ts
Color_fromHSL(h: number, s: number, l: number): Color
```
**Parameters:**
- `h: number` — Hue, 0-1.
- `s: number` — Saturation, 0-1.
- `l: number` — Lightness, 0-1.
**Returns:** `Color` — The new color, with channels rounded to integers.

### `Color_fromCSS`
Create a color from a CSS color name
```ts
Color_fromCSS(cssColor: "black" | "silver" | "gray" | "white" | "maroon" | "red" | "purple" | "fuchsia" | "green" | "lime" | "olive" | "yellow" | "navy" | "blue" | "teal" | "aqua" | "aliceblue" | "antiquewhite" | "aquamarine" | "azure" | "beige" | "bisque" | "blanchedalmond" | "blueviolet" | "brown" | "burlywood" | "cadetblue" | "chartreuse" | "chocolate" | "coral" | "cornflowerblue" | "cornsilk" | "crimson" | "cyan" | "darkblue" | "darkcyan" | "darkgoldenrod" | "darkgray" | "darkgreen" | "darkkhaki" | "darkmagenta" | "darkolivegreen" | "darkorange" | "darkorchid" | "darkred" | "darksalmon" | "darkseagreen" | "darkslateblue" | "darkslategray" | "darkturquoise" | "darkviolet" | "deeppink" | "deepskyblue" | "dimgray" | "dodgerblue" | "firebrick" | "floralwhite" | "forestgreen" | "gainsboro" | "ghostwhite" | "gold" | "goldenrod" | "greenyellow" | "honeydew" | "hotpink" | "indianred" | "indigo" | "ivory" | "khaki" | "lavender" | "lavenderblush" | "lawngreen" | "lemonchiffon" | "lightblue" | "lightcoral" | "lightcyan" | "lightgoldenrodyellow" | "lightgray" | "lightgreen" | "lightpink" | "lightsalmon" | "lightseagreen" | "lightskyblue" | "lightslategray" | "lightsteelblue" | "lightyellow" | "limegreen" | "linen" | "magenta" | "mediumaquamarine" | "mediumblue" | "mediumorchid" | "mediumpurple" | "mediumseagreen" | "mediumslateblue" | "mediumspringgreen" | "mediumturquoise" | "mediumvioletred" | "midnightblue" | "mintcream" | "mistyrose" | "moccasin" | "navajowhite" | "oldlace" | "olivedrab" | "orange" | "orangered" | "orchid" | "palegoldenrod" | "palegreen" | "paleturquoise" | "palevioletred" | "papayawhip" | "peachpuff" | "peru" | "pink" | "plum" | "powderblue" | "rebeccapurple" | "rosybrown" | "royalblue" | "saddlebrown" | "salmon" | "sandybrown" | "seagreen" | "seashell" | "sienna" | "skyblue" | "slateblue" | "slategray" | "snow" | "springgreen" | "steelblue" | "tan" | "thistle" | "tomato" | "turquoise" | "violet" | "wheat" | "whitesmoke" | "yellowgreen"): Color
```
**Parameters:**
- `cssColor: "black" | "silver" | "gray" | "white" | "maroon" | "red" | "purple" | "fuchsia" | "green" | "lime" | "olive" | "yellow" | "navy" | "blue" | "teal" | "aqua" | "aliceblue" | "antiquewhite" | "aquamarine" | "azure" | "beige" | "bisque" | "blanchedalmond" | "blueviolet" | "brown" | "burlywood" | "cadetblue" | "chartreuse" | "chocolate" | "coral" | "cornflowerblue" | "cornsilk" | "crimson" | "cyan" | "darkblue" | "darkcyan" | "darkgoldenrod" | "darkgray" | "darkgreen" | "darkkhaki" | "darkmagenta" | "darkolivegreen" | "darkorange" | "darkorchid" | "darkred" | "darksalmon" | "darkseagreen" | "darkslateblue" | "darkslategray" | "darkturquoise" | "darkviolet" | "deeppink" | "deepskyblue" | "dimgray" | "dodgerblue" | "firebrick" | "floralwhite" | "forestgreen" | "gainsboro" | "ghostwhite" | "gold" | "goldenrod" | "greenyellow" | "honeydew" | "hotpink" | "indianred" | "indigo" | "ivory" | "khaki" | "lavender" | "lavenderblush" | "lawngreen" | "lemonchiffon" | "lightblue" | "lightcoral" | "lightcyan" | "lightgoldenrodyellow" | "lightgray" | "lightgreen" | "lightpink" | "lightsalmon" | "lightseagreen" | "lightskyblue" | "lightslategray" | "lightsteelblue" | "lightyellow" | "limegreen" | "linen" | "magenta" | "mediumaquamarine" | "mediumblue" | "mediumorchid" | "mediumpurple" | "mediumseagreen" | "mediumslateblue" | "mediumspringgreen" | "mediumturquoise" | "mediumvioletred" | "midnightblue" | "mintcream" | "mistyrose" | "moccasin" | "navajowhite" | "oldlace" | "olivedrab" | "orange" | "orangered" | "orchid" | "palegoldenrod" | "palegreen" | "paleturquoise" | "palevioletred" | "papayawhip" | "peachpuff" | "peru" | "pink" | "plum" | "powderblue" | "rebeccapurple" | "rosybrown" | "royalblue" | "saddlebrown" | "salmon" | "sandybrown" | "seagreen" | "seashell" | "sienna" | "skyblue" | "slateblue" | "slategray" | "snow" | "springgreen" | "steelblue" | "tan" | "thistle" | "tomato" | "turquoise" | "violet" | "wheat" | "whitesmoke" | "yellowgreen"` — The color name.
**Returns:** `Color` — The color.

### `Color_clone`
Copy a color.
```ts
Color_clone(c: Color): Color
```
**Parameters:**
- `c: Color` — The color to copy.
**Returns:** `Color` — A new object with the same channels.

### `Color_lighten`
Lighten the color (adds RGB by n).
```ts
Color_lighten(c: Color, a: number): Color
```
**Parameters:**
- `c: Color`
- `a: number`
**Returns:** `Color`

### `Color_darken`
Darkens the color (subtracts RGB by n).
```ts
Color_darken(c: Color, a: number): Color
```
**Parameters:**
- `c: Color`
- `a: number`
**Returns:** `Color`

### `Color_inverse`
Invert a color (each channel becomes 255 minus itself).
```ts
Color_inverse(c: Color): Color
```
**Parameters:**
- `c: Color` — The color to invert.
**Returns:** `Color` — The inverted color.

### `Color_mul`
Multiply two colors channel by channel, scaling each product by 1/255 (so
white is the identity).
```ts
Color_mul(c: Color, other: Color): Color
```
**Parameters:**
- `c: Color` — The first color.
- `other: Color` — The second color.
**Returns:** `Color` — The multiplied color.

### `Color_lerp`
Linear interpolate to a destination color in RGB space.
```ts
Color_lerp(from: Color, to: Color, t: number): Color
```
**Parameters:**
- `from: Color`
- `to: Color`
- `t: number`
**Returns:** `Color`

### `Color_toHSL`
Convert color into HSL format.
```ts
Color_toHSL(c: Color): [h: number, s: number, l: number]
```
**Parameters:**
- `c: Color`
**Returns:** `[h: number, s: number, l: number]`

### `Color_eq`
Check whether two colors have exactly equal channels.
```ts
Color_eq(c: Color, other: Color): boolean
```
**Parameters:**
- `c: Color` — The first color.
- `other: Color` — The second color.
**Returns:** `boolean` — True if all three channels are equal.

### `Color_toHex`
Return the hex string of color.
```ts
Color_toHex(c: Color): string
```
**Parameters:**
- `c: Color`
**Returns:** `string`

### `Color_toArray`
Return the color converted to an array.
```ts
Color_toArray(c: Color): [r: number, g: number, b: number]
```
**Parameters:**
- `c: Color`
**Returns:** `[r: number, g: number, b: number]`

### `Color_fromWavelengthNm`
Approximate RGB (0..1 channels into out) for a visible wavelength in nm,
after Dan Bruton's piecewise approximation. Outside 380..780 returns black.
```ts
Color_fromWavelengthNm(w: number, out?: Color): Color
```
**Parameters:**
- `w: number`
- `out: Color` (optional)
**Returns:** `Color`
