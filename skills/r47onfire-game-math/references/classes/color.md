# Classes

## color

### `Color`
An RGB color. Channels are clamped to 0-255 by the constructor but are not
rounded.
```ts
constructor(r: number, g: number, b: number): Color
```
**Properties:**
- `r: number` — Red (0-255).
- `g: number` — Green (0-255).
- `b: number` — Blue (0-255).
