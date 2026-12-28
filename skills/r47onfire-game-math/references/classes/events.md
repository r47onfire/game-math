# Classes

## events

### `RemovableSet`
A Set whose push() returns a function that removes the pushed value.
*extends `Set<T>`*
```ts
constructor<T>(values?: readonly T[] | null): RemovableSet<T>
```
**Methods:**
- `push(value: T): () => void` — Adds value and returns a function that removes it again.

### `EventSubscriptionController`
Handle for temporarily pausing, or permanently cancelling, an event listener
being called.
```ts
constructor<O>(stop: () => void): EventSubscriptionController<O>
```
**Properties:**
- `paused: boolean` — If true, the event handler will not be called, but this can be set to
false again to resume.
- `owner: O | null` — Optional owner of this subscription; while the dispatcher's
isOwnerPaused(owner) returns true, the handler is skipped. Set it after
subscribing.
- `stop: () => void` — Call to permanently stop the event handler being called and clean up
all of the memory.

### `SingleEvent`
Dispatcher for a single (unnamed) event.
```ts
constructor<T, O>(isOwnerPaused?: (owner: O) => boolean): SingleEvent<T, O>
```
**Methods:**
- `add(callback: EventCallback<T>): EventSubscriptionController<O>` — Subscribes callback and returns its controller (pause it, set its owner,
or stop() it to unsubscribe). Returning STOP_EVENT from callback
also unsubscribes it.
- `addF(filter: T extends [K, any] ? K | K[] : never, callback: T extends [any, A] ? EventCallback<A> : never): EventSubscriptionController<O>` — Subscribes to events whose argument is a [key, payload] pair, calling
callback with the payload only when key equals filter (or is included in
it, if filter is an array). Returns the subscription controller.
- `addP(predicate: T extends [K, any] ? (x: K) => boolean : never, callback: T extends [any, A] ? EventCallback<A> : never): EventSubscriptionController<O>` — Subscribes to events whose argument is a [key, payload] pair, calling
callback with the payload only when predicate(key) is true. Returns the
subscription controller.
- `add1(callback: (arg: T) => void): EventSubscriptionController<O>` — Subscribes callback for a single firing: it is unsubscribed just before
callback runs. Returns the subscription controller.
- `next(): Promise<T>` — A promise resolving with the argument of the next firing.
- `clear(): void` — Removes every subscribed handler.
- `fire(arg: T): void` — Triggers the event

### `EventDispatcher`
Dispatcher for named events
```ts
constructor<E, O>(isOwnerPaused?: (owner: O) => boolean): EventDispatcher<E, O>
```
**Methods:**
- `on<N>(name: N, action: (arg: E[N]) => void): EventSubscriptionController<O>` — Subscribes action to the named event; returns the subscription controller
(pause/stop/owner). Returning STOP_EVENT from action also
unsubscribes it.
- `onF<N>(name: N, filter: E[N] extends [X, any] ? X | X[] : never, action: E[N] extends [any, Y] ? EventCallback<Y> : never): EventSubscriptionController<O>` — Like on, for events whose argument is a [key, payload] pair: action
receives the payload only when key equals filter (or is included in it,
if filter is an array).
- `onP<N>(name: N, predicate: E[N] extends [X, any] ? (x: X) => boolean : never, action: E[N] extends [any, Y] ? EventCallback<Y> : never): EventSubscriptionController<O>` — Like on, for events whose argument is a [key, payload] pair: action
receives the payload only when predicate(key) is true.
- `once<N>(name: N, action: (arg: E[N]) => void): EventSubscriptionController<O>` — Subscribes action to the named event for a single firing; returns the
subscription controller.
- `next<N>(name: N): Promise<E[N]>` — A promise resolving with the argument of the next (unpaused) firing of
the named event.
- `emit<N>(name: N & (E[N] extends void ? N : never)): void` — Fires the named event with arg (omitted for void events), calling its
handlers in subscription order.
- `off(name: keyof E): void` — Removes all the handlers for a given event name
- `clear(): void` — Removes the handlers for every event
- `numListeners(name: keyof E): number` — How many handlers are subscribed to the named event.
