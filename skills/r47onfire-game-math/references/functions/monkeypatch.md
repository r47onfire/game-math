# Functions

## monkeypatch

### `monkeypatch`
Replaces obj[key] with the accessor returned by cb(getOriginal, setOriginal),
where getOriginal/setOriginal read and write through the property's original
descriptor (its getter/setter if it had one). Returns a function that
restores the original descriptor, or deletes the property if there was none.
```ts
monkeypatch<T, K>(obj: T, key: K, cb: (getOriginal: () => T[K], setOriginal: (value: T[K]) => void) => { get: any; set: any }): () => void
```
**Parameters:**
- `obj: T`
- `key: K`
- `cb: (getOriginal: () => T[K], setOriginal: (value: T[K]) => void) => { get: any; set: any }`
**Returns:** `() => void`

### `watch`
Calls cb(newValue, oldValue) whenever obj[key] is assigned, before the new
value is stored (so a throwing cb prevents the assignment). Returns a
function that removes the watch and restores the original property.
```ts
watch<T, K>(obj: T, key: K, cb: (newValue: T[K], oldValue: T[K]) => void): () => void
```
**Parameters:**
- `obj: T`
- `key: K`
- `cb: (newValue: T[K], oldValue: T[K]) => void`
**Returns:** `() => void`
