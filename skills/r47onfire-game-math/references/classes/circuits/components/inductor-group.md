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
- `stamp(ctx: StampContext, group: Inductor[]): void` — Stamp the theta-method companion model for a group of coupled
inductors.
- `update(voltage: (n: PropertyKey) => number): void` — Advance the group's inductor currents from the solved node
voltages.
