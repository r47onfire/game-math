# Classes

## circuits/components

### `InductorGroup`
Shared companion model for a group of inductors (a lone inductor is a group
of one): v = L di/dt, theta method, stamped as G = theta_dt_L^-1 plus history
current sources.
```ts
constructor(): InductorGroup
```
**Methods:**
- `stamp(ctx: StampContext, group: Inductor[]): void`
- `update(voltage: (n: PropertyKey) => number): void`
