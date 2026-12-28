# Functions

## monkeypatch

### `monkeypatch`
```ts
monkeypatch<T, K>(obj: T, key: K, cb: (getOriginal: () => T[K], setOriginal: (value: T[K]) => void) => { get: any; set: any }): () => void
```
**Parameters:**
- `obj: T`
- `key: K`
- `cb: (getOriginal: () => T[K], setOriginal: (value: T[K]) => void) => { get: any; set: any }`
**Returns:** `() => void`

### `watch`
```ts
watch<T, K>(obj: T, key: K, cb: (newValue: T[K], oldValue: T[K]) => void): () => void
```
**Parameters:**
- `obj: T`
- `key: K`
- `cb: (newValue: T[K], oldValue: T[K]) => void`
**Returns:** `() => void`
