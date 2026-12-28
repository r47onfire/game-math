import { isArray } from "lib0/array";

/** Return this from an event handler to unsubscribe that handler after it runs. */
export const STOP_EVENT = Symbol("__stop__");

/** A Set whose push() returns a function that removes the pushed value. */
export class RemovableSet<T> extends Set<T> {
    /** Adds value and returns a function that removes it again. */
    push(value: T): () => void {
        this.add(value);
        return () => this.delete(value);
    }
}

/**
 * Handle for temporarily pausing, or permanently cancelling, an event listener
 * being called.
 */
export class EventSubscriptionController<O = unknown> {
    /**
     * If true, the event handler will not be called, but this can be set to
     * false again to resume.
     */
    paused = false;
    /**
     * Optional owner of this subscription; while the dispatcher's
     * isOwnerPaused(owner) returns true, the handler is skipped. Set it after
     * subscribing.
     */
    owner: O | null = null;
    constructor(
        /**
         * Call to permanently stop the event handler being called and clean up
         * all of the memory.
         */
        public stop: () => void,
    ) {}
}

type EventCallback<T> = (arg: T) => void | typeof STOP_EVENT;

/** Dispatcher for a single (unnamed) event. */
export class SingleEvent<T, O = unknown> {
    #cancelers = new WeakMap<EventCallback<T>, () => void>();
    #handlers = new RemovableSet<EventCallback<T>>();
    #isOwnerPaused?: (owner: O) => boolean;
    /**
     * @param isOwnerPaused - If given, is consulted with each subscription's
     *   owner before its handler runs; a paused owner skips the handler.
     */
    constructor(isOwnerPaused?: (owner: O) => boolean) {
        this.#isOwnerPaused = isOwnerPaused;
    }
    /**
     * Subscribes callback and returns its controller (pause it, set its owner,
     * or stop() it to unsubscribe). Returning {@link STOP_EVENT} from callback
     * also unsubscribes it.
     */
    add(callback: EventCallback<T>) {
        const wrappedCallback = (arg: T) => {
            if (controller.paused) return;
            if (
                controller.owner !== null &&
                this.#isOwnerPaused?.(controller.owner)
            )
                return;
            return callback(arg);
        };
        const cancel = this.#handlers.push(wrappedCallback);
        const controller = new EventSubscriptionController<O>(cancel);
        this.#cancelers.set(wrappedCallback, cancel);
        return controller;
    }
    /**
     * Subscribes to events whose argument is a [key, payload] pair, calling
     * callback with the payload only when key equals filter (or is included in
     * it, if filter is an array). Returns the subscription controller.
     */
    addF(
        filter: T extends [infer K, any] ? K | K[] : never,
        callback: T extends [any, infer A] ? EventCallback<A> : never,
    ) {
        return this.addP(
            ((x: any) => equalOrIncludes(filter, x)) as any,
            callback,
        );
    }
    /**
     * Subscribes to events whose argument is a [key, payload] pair, calling
     * callback with the payload only when predicate(key) is true. Returns the
     * subscription controller.
     */
    addP(
        predicate: T extends [infer K, any] ? (x: K) => boolean : never,
        callback: T extends [any, infer A] ? EventCallback<A> : never,
    ) {
        return this.add((arg: any) => {
            if (predicate(arg[0])) return callback(arg[1]);
        });
    }
    /**
     * Subscribes callback for a single firing: it is unsubscribed just before
     * callback runs. Returns the subscription controller.
     */
    add1(callback: (arg: T) => void) {
        const controller = this.add((arg) => {
            controller.stop();
            return callback(arg);
        });
        return controller;
    }
    /** A promise resolving with the argument of the next firing. */
    next(): Promise<T> {
        return new Promise((resolve) => this.add1(resolve));
    }
    /** How many handlers are currently subscribed. */
    get numListeners() {
        return this.#handlers.size;
    }
    /** Removes every subscribed handler. */
    clear() {
        this.#handlers.clear();
    }
    /** Triggers the event */
    fire(arg: T) {
        this.#handlers.forEach((callback) => {
            const result = callback(arg);
            if (result === STOP_EVENT) this.#cancelers.get(callback)?.();
        });
    }
}

/** Dispatcher for named events */
export class EventDispatcher<E extends Record<string, any>, O = unknown> {
    #handlers: Partial<{ [N in keyof E]: SingleEvent<E[N], O> }> = {};
    #isOwnerPaused?: (owner: O) => boolean;
    /**
     * @param isOwnerPaused - If given, is passed to each named event; a
     *   subscription whose owner is paused is skipped.
     */
    constructor(isOwnerPaused?: (owner: O) => boolean) {
        this.#isOwnerPaused = isOwnerPaused;
    }
    #getSingleEvent<N extends keyof E>(name: N) {
        return (this.#handlers[name] ??= new SingleEvent(this.#isOwnerPaused));
    }
    /**
     * Subscribes action to the named event; returns the subscription controller
     * (pause/stop/owner). Returning {@link STOP_EVENT} from action also
     * unsubscribes it.
     */
    on<N extends keyof E>(name: N, action: (arg: E[N]) => void) {
        return this.#getSingleEvent(name).add(action);
    }
    /**
     * Like on, for events whose argument is a [key, payload] pair: action
     * receives the payload only when key equals filter (or is included in it,
     * if filter is an array).
     */
    onF<N extends keyof E>(
        name: N,
        filter: E[N] extends [infer X, any] ? X | X[] : never,
        action: E[N] extends [any, infer Y] ? EventCallback<Y> : never,
    ) {
        return this.#getSingleEvent(name).addF(filter, action);
    }
    /**
     * Like on, for events whose argument is a [key, payload] pair: action
     * receives the payload only when predicate(key) is true.
     */
    onP<N extends keyof E>(
        name: N,
        predicate: E[N] extends [infer X, any] ? (x: X) => boolean : never,
        action: E[N] extends [any, infer Y] ? EventCallback<Y> : never,
    ) {
        return this.#getSingleEvent(name).addP(predicate, action);
    }
    /**
     * Subscribes action to the named event for a single firing; returns the
     * subscription controller.
     */
    once<N extends keyof E>(name: N, action: (arg: E[N]) => void) {
        return this.#getSingleEvent(name).add1(action);
    }
    /**
     * A promise resolving with the argument of the next (unpaused) firing of
     * the named event.
     */
    next<N extends keyof E>(name: N): Promise<E[N]> {
        return this.#getSingleEvent(name).next();
    }
    /**
     * Fires the named event with arg (omitted for void events), calling its
     * handlers in subscription order.
     */
    emit<N extends keyof E>(name: N & (E[N] extends void ? N : never)): void;
    emit<N extends keyof E>(name: N, arg: E[N]): void;
    emit(name: string, arg?: any) {
        this.#handlers[name]?.fire(arg);
    }
    /** Removes all the handlers for a given event name */
    off(name: keyof E) {
        delete this.#handlers[name];
    }
    /** Removes the handlers for every event */
    clear() {
        this.#handlers = {};
    }
    /** How many handlers are subscribed to the named event. */
    numListeners(name: keyof E) {
        return this.#handlers[name]?.numListeners ?? 0;
    }
}

const equalOrIncludes = <T>(list: T | T[], value: any): boolean => {
    return isArray(list)
        ? list.some((e) => equalOrIncludes(e, value))
        : list === value;
};
