# Classes

## events

### `RemovableSet`
*extends `Set<T>`*
```ts
constructor<T>(values?: readonly T[] | null): RemovableSet<T>
```
**Methods:**
- `push(value: T): () => void`

### `EventSubscriptionController`
Handle for temporarily pausing, or permanently cancelling, an event listener
being called.
```ts
constructor<O>(stop: () => void): EventSubscriptionController<O>
```
**Properties:**
- `paused: boolean` — If true, the event handler will not be called, but this can be set to
false again to resume.
- `owner: O | null`
- `stop: () => void` — Call to permanently stop the event handler being called and clean up
all of the memory.

### `SingleEvent`
Dispatcher for a single (unnamed) event.
```ts
constructor<T, O>(isOwnerPaused?: (owner: O) => boolean): SingleEvent<T, O>
```
**Methods:**
- `add(callback: EventCallback<T>): EventSubscriptionController<O>`
- `addF(filter: T extends [K, any] ? K | K[] : never, callback: T extends [any, A] ? EventCallback<A> : never): EventSubscriptionController<O>`
- `addP(predicate: T extends [K, any] ? (x: K) => boolean : never, callback: T extends [any, A] ? EventCallback<A> : never): EventSubscriptionController<O>`
- `add1(callback: (arg: T) => void): EventSubscriptionController<O>`
- `next(): Promise<T>`
- `clear(): void`
- `fire(arg: T): void` — Triggers the event

### `EventDispatcher`
Dispatcher for named events
```ts
constructor<E, O>(isOwnerPaused?: (owner: O) => boolean): EventDispatcher<E, O>
```
**Methods:**
- `on<N>(name: N, action: (arg: E[N]) => void): EventSubscriptionController<O>`
- `onF<N>(name: N, filter: E[N] extends [X, any] ? X | X[] : never, action: E[N] extends [any, Y] ? EventCallback<Y> : never): EventSubscriptionController<O>`
- `onP<N>(name: N, predicate: E[N] extends [X, any] ? (x: X) => boolean : never, action: E[N] extends [any, Y] ? EventCallback<Y> : never): EventSubscriptionController<O>`
- `once<N>(name: N, action: (arg: E[N]) => void): EventSubscriptionController<O>`
- `next<N>(name: N): Promise<E[N]>`
- `emit<N>(name: N & (E[N] extends void ? N : never)): void`
- `off(name: keyof E): void` — Removes all the handlers for a given event name
- `clear(): void` — Removes the handlers for every event
- `numListeners(name: keyof E): number`
