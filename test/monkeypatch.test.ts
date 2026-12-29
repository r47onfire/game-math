import { describe, expect, test } from "bun:test";
import { monkeypatch, watch } from "../src/monkeypatch";

describe("monkeypatch/watch", () => {
    test("watch on own data property, restore deletes patch", () => {
        const o = { x: 1 };
        const seen: number[] = [];
        const restore = watch(o, "x", (v) => seen.push(v));
        o.x = 2;
        expect(o.x).toBe(2);
        expect(seen).toEqual([2]);
        restore();
        o.x = 3;
        expect(seen).toEqual([2]);
    });
    test("watch on prototype accessor does not recurse; restore re-exposes it", () => {
        class C {
            #v = 1;
            get v() {
                return this.#v;
            }
            set v(x: number) {
                this.#v = x;
            }
        }
        const c = new C();
        const seen: number[] = [];
        const restore = watch(c, "v", (v) => seen.push(v));
        c.v = 5;
        expect(c.v).toBe(5);
        expect(seen).toEqual([5]);
        restore();
        c.v = 6;
        expect(c.v).toBe(6);
        expect(seen).toEqual([5]);
    });
    test("monkeypatch can transform values and restore own descriptor", () => {
        const o = { x: 10 };
        const restore = monkeypatch(o, "x", (get, set) => ({
            get: () => get() * 2,
            set: (v) => set(v / 2),
        }));
        expect(o.x).toBe(20);
        o.x = 30;
        expect(o.x).toBe(30);
        restore();
        expect(o.x).toBe(15);
    });
});
