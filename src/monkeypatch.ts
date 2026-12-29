/**
 * Replaces obj[key] with the accessor returned by cb(getOriginal, setOriginal),
 * where getOriginal/setOriginal read and write through the property's original
 * descriptor (its getter/setter if it had one). Returns a function that
 * restores the original descriptor, or deletes the property if there was none.
 */
export const monkeypatch = <T extends object, K extends keyof T>(
    obj: T,
    key: K,
    cb: (
        getOriginal: () => T[K],
        setOriginal: (value: T[K]) => void,
    ) => { get(): T[K]; set(value: T[K]): void },
): (() => void) => {
    const ownDescriptor = Object.getOwnPropertyDescriptor(
        obj,
        key as PropertyKey,
    );
    // The effective descriptor may live on the prototype (class accessors
    // like GameObj.pos); patching must read/write through that, not
    // re-enter the accessor being installed.
    let descriptor = ownDescriptor;
    let proto: object | null = Reflect.getPrototypeOf(obj);
    while (!descriptor && proto) {
        descriptor = Reflect.getOwnPropertyDescriptor(proto, key);
        proto = Reflect.getPrototypeOf(proto);
    }
    let value: T[K] =
        descriptor && "value" in descriptor ? descriptor.value : obj[key];
    const getOriginal = (): T[K] =>
        descriptor?.get ? descriptor.get.call(obj) : value;
    const setOriginal = (v: T[K]) => {
        if (descriptor?.set) descriptor.set.call(obj, v);
        else value = v;
    };
    const getset = cb(getOriginal, setOriginal);
    Reflect.defineProperty(obj, key, {
        ...getset,
        configurable: true,
        enumerable: descriptor?.enumerable ?? true,
    });
    return () => {
        if (ownDescriptor) {
            Reflect.defineProperty(obj, key, {
                ...ownDescriptor,
                ...("value" in ownDescriptor ? { value } : {}),
            });
        } else {
            delete (obj as any)[key];
        }
    };
};

/**
 * Calls cb(newValue, oldValue) whenever obj[key] is assigned, before the new
 * value is stored (so a throwing cb prevents the assignment). Returns a
 * function that removes the watch and restores the original property.
 */
export const watch = <T extends object, K extends keyof T>(
    obj: T,
    key: K,
    cb: (newValue: T[K], oldValue: T[K]) => void,
) =>
    monkeypatch(obj, key, (get, set) => ({
        get,
        set(value) {
            cb(value, get());
            set(value);
        },
    }));
