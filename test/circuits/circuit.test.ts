import { expect, test } from "bun:test";
import {
    Capacitor,
    Circuit,
    Diode,
    GROUND,
    Inductor,
    Resistor,
    VCVS,
    VoltageSource,
} from "../../src/circuits";

test("voltage divider", () => {
    const c = new Circuit();
    c.add(new VoltageSource(GROUND, "vcc", 10));
    c.add(new Resistor("vcc", "mid", 1000));
    c.add(new Resistor("mid", GROUND, 1000));
    c.step(1e-3);
    expect(c.voltage("mid")).toBeCloseTo(5, 3);
});

test("voltage source loop solves finite via parasitics", () => {
    const c = new Circuit();
    const a = c.add(new VoltageSource(GROUND, "n", 5));
    c.add(new VoltageSource(GROUND, "n", 3));
    c.step(1e-3);
    expect(c.voltage("n")).toBeCloseTo(4);
    expect(Math.abs(a.current)).toBeGreaterThan(1e5);
});

test("floating subcircuit does not singular-matrix", () => {
    const c = new Circuit();
    c.add(new VoltageSource("x", "y", 5));
    c.add(new Resistor("y", "x", 100));
    c.step(1e-3);
    expect(c.voltage("y") - c.voltage("x")).toBeCloseTo(5, 2);
});

test("RC charging follows exponential", () => {
    const c = new Circuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    c.add(new Resistor("vcc", "cap", 1000));
    c.add(new Capacitor("cap", GROUND, 1e-6));
    // tau = 1ms; after 1 tau, ~63% of 5V.
    for (let i = 0; i < 100; i++) c.step(1e-5);
    expect(c.voltage("cap")).toBeGreaterThan(2.9);
    expect(c.voltage("cap")).toBeLessThan(3.3);
    for (let i = 0; i < 500; i++) c.step(1e-5);
    expect(c.voltage("cap")).toBeCloseTo(5, 1);
});

test("RL current ramp", () => {
    const c = new Circuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    const l = c.add(new Inductor("vcc", "n", 1e-3));
    c.add(new Resistor("n", GROUND, 10));
    for (let i = 0; i < 1000; i++) c.step(1e-6);
    // tau = L/R = 0.1ms; after 1ms current ~ 5/10 = 0.5A.
    expect(l.current).toBeCloseTo(0.5, 1);
});

test("op-amp follower via VCVS", () => {
    const c = new Circuit();
    c.add(new VoltageSource(GROUND, "in", 2.5));
    // out = 1e5 * (in - out)  =>  out ~= in
    c.add(new VCVS(GROUND, "out", "out", "in", 1e5));
    c.add(new Resistor("out", GROUND, 1000));
    c.step(1e-3);
    expect(c.voltage("out")).toBeCloseTo(2.5, 2);
});

test("diode drop", () => {
    const c = new Circuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    c.add(new Resistor("vcc", "d", 1000));
    const d = c.add(new Diode("d", GROUND));
    for (let i = 0; i < 10; i++) c.step(1e-3);
    expect(c.voltage("d")).toBeGreaterThan(0.5);
    expect(c.voltage("d")).toBeLessThan(0.9);
    expect(d.current).toBeGreaterThan(0.003);
});

test("capacitor across voltage source ringing decays via ESR", () => {
    const c = new Circuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    const cap = c.add(new Capacitor("vcc", GROUND, 1e-6));
    let first = 0;
    let last = 0;
    for (let i = 0; i < 200; i++) {
        c.step(1e-5);
        if (i === 0) first = Math.abs(cap.current);
        last = Math.abs(cap.current);
    }
    expect(first).toBeGreaterThan(0.5);
    expect(last).toBeLessThan(first * 0.1);
});

test("0-ohm resistor wire solves finite", () => {
    const c = new Circuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    c.add(new Resistor("vcc", "n", 0));
    c.add(new Resistor("n", GROUND, 1000));
    c.step(1e-3);
    expect(c.voltage("n")).toBeCloseTo(5, 2);
});

test("preset capacitor voltage is honored", () => {
    const c = new Circuit();
    const cap = c.add(new Capacitor("cap", GROUND, 1e-6));
    cap.voltageAcross = 5;
    c.add(new Resistor("cap", GROUND, 1000));
    c.step(1e-6);
    expect(c.voltage("cap")).toBeGreaterThan(4.9);
});

test("VCVS current reads back", () => {
    const c = new Circuit();
    c.add(new VoltageSource(GROUND, "in", 2.5));
    const amp = c.add(new VCVS(GROUND, "out", "out", "in", 1e5));
    c.add(new Resistor("out", GROUND, 1000));
    c.step(1e-3);
    expect(Math.abs(amp.current)).toBeCloseTo(0.0025, 3);
});
