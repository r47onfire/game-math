import { expect, test } from "bun:test";
import { RadiansPerSecond } from "../../src/angle";
import {
    BJT,
    Dual,
    Dual_add,
    Dual_exp,
    Dual_mul,
    Dual_variable,
    Memristor,
    MOSFET,
    Multiplier,
    OpAmp,
    ZenerDiode,
    Capacitor,
    CurrentSource,
    AnalogCircuit,
    Diode,
    GROUND,
    Inductor,
    Resistor,
    VCVS,
    VoltageSource,
    LED,
    LDR,
    CoupledInductors,
} from "../../src/circuits";
import { Color_fromWavelengthNm } from "../../src";
import { AnalogCircuitPlugin, DCMotor } from "../../src/circuits";
import { BVHTree } from "../../src/geometry/broadphase";
import { Circle } from "../../src/geometry/shape";
import { Vec2 } from "../../src/linearAlgebra";
import { Body, RevoluteJoint, World } from "../../src/physics";

test("voltage divider", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "vcc", 10));
    c.add(new Resistor("vcc", "mid", 1000));
    c.add(new Resistor("mid", GROUND, 1000));
    c.step(1e-3);
    expect(c.voltage("mid")).toBeCloseTo(5, 3);
});

test("voltage source loop solves finite via parasitics", () => {
    const c = new AnalogCircuit();
    const a = c.add(new VoltageSource(GROUND, "n", 5));
    c.add(new VoltageSource(GROUND, "n", 3));
    c.step(1e-3);
    expect(c.voltage("n")).toBeCloseTo(4);
    expect(Math.abs(a.current)).toBeGreaterThan(1e5);
});

test("floating subcircuit does not singular-matrix", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource("x", "y", 5));
    c.add(new Resistor("y", "x", 100));
    c.step(1e-3);
    expect(c.voltage("y") - c.voltage("x")).toBeCloseTo(5, 2);
});

test("RC charging follows exponential", () => {
    const c = new AnalogCircuit();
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
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    const l = c.add(new Inductor("vcc", "n", 1e-3));
    c.add(new Resistor("n", GROUND, 10));
    for (let i = 0; i < 1000; i++) c.step(1e-6);
    // tau = L/R = 0.1ms; after 1ms current ~ 5/10 = 0.5A.
    expect(l.current).toBeCloseTo(0.5, 1);
});

test("op-amp follower via VCVS", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "in", 2.5));
    // out = 1e5 * (in - out)  =>  out ~= in
    c.add(new VCVS(GROUND, "out", "out", "in", 1e5));
    c.add(new Resistor("out", GROUND, 1000));
    c.step(1e-3);
    expect(c.voltage("out")).toBeCloseTo(2.5, 2);
});

test("diode drop", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    c.add(new Resistor("vcc", "d", 1000));
    const d = c.add(new Diode("d", GROUND));
    for (let i = 0; i < 10; i++) c.step(1e-3);
    expect(c.voltage("d")).toBeGreaterThan(0.5);
    expect(c.voltage("d")).toBeLessThan(0.9);
    expect(d.current).toBeGreaterThan(0.003);
});

test("capacitor across voltage source ringing decays via ESR", () => {
    const c = new AnalogCircuit();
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
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    c.add(new Resistor("vcc", "n", 0));
    c.add(new Resistor("n", GROUND, 1000));
    c.step(1e-3);
    expect(c.voltage("n")).toBeCloseTo(5, 2);
});

test("preset capacitor voltage is honored", () => {
    const c = new AnalogCircuit();
    const cap = c.add(new Capacitor("cap", GROUND, 1e-6));
    cap.voltageAcross = 5;
    c.add(new Resistor("cap", GROUND, 1000));
    c.step(1e-6);
    expect(c.voltage("cap")).toBeGreaterThan(4.9);
});

test("VCVS current reads back", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "in", 2.5));
    const amp = c.add(new VCVS(GROUND, "out", "out", "in", 1e5));
    c.add(new Resistor("out", GROUND, 1000));
    c.step(1e-3);
    expect(Math.abs(amp.current)).toBeCloseTo(0.0025, 3);
});

test("theta companion state updates match stamps (constant current cap)", () => {
    // 1A into 1F: voltage rises exactly dt per step after the first,
    // at any theta.
    const c = new AnalogCircuit();
    const cap = c.add(
        new Capacitor("n", GROUND, 1, { esr: 0, esl: 0, leakage: 0 }),
    );
    c.add(new CurrentSource(GROUND, "n", 1, { leakage: 0, epc: 0 }));
    for (let i = 0; i < 5; i++) c.step(0.1);
    expect(c.voltage("n")).toBeCloseTo(0.46, 6);
    expect(cap.current).toBeCloseTo(1, 6);
});

test("theta companion state updates match stamps (constant voltage inductor)", () => {
    const c = new AnalogCircuit();
    const ind = c.add(new Inductor("n", GROUND, 1, { esr: 0, esl: 0, epc: 0 }));
    c.add(new VoltageSource(GROUND, "n", 1, { esr: 0, esl: 0 }));
    for (let i = 0; i < 5; i++) c.step(0.1);
    expect(ind.current).toBeCloseTo(0.46, 6);
});

test("voltage source current reads back with zero parasitics", () => {
    const c = new AnalogCircuit();
    const vs = c.add(new VoltageSource(GROUND, "vcc", 5, { esr: 0, esl: 0 }));
    c.add(new Resistor("vcc", GROUND, 1000));
    c.step(1e-3);
    expect(vs.current).toBeCloseTo(-0.005, 6);
});

test("rewiring a terminal between steps takes effect", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    const r = c.add(new Resistor("vcc", "n1", 1000));
    c.add(new Resistor("n1", GROUND, 1000));
    c.step(1e-3);
    expect(c.voltage("n1")).toBeCloseTo(2.5, 2);
    r.b = "n2";
    c.add(new Resistor("n2", GROUND, 1000));
    c.step(1e-3);
    expect(c.voltage("n2")).toBeCloseTo(2.5, 2);
});

test("zeroing parasitics after construction keeps component connected", () => {
    const c = new AnalogCircuit();
    const cap = c.add(new Capacitor("n", GROUND, 1e-6));
    cap.esr = 0;
    cap.esl = 0;
    c.add(new VoltageSource(GROUND, "n", 5));
    for (let i = 0; i < 10; i++) c.step(1e-5);
    expect(cap.voltageAcross).toBeCloseTo(5, 2);
});

test("dual numbers give exact gradients", () => {
    const x = Dual_variable(3, 0, 1);
    const y = Dual_add(Dual_mul(x, x), Dual_exp(x));
    expect(y.val).toBeCloseTo(9 + Math.exp(3), 10);
    expect(y.grad[0]).toBeCloseTo(6 + Math.exp(3), 10);
});

test("BJT common-emitter switch", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    c.add(new Resistor("vcc", "col", 1000));
    const q = c.add(new BJT("col", "base", GROUND));
    c.add(new VoltageSource(GROUND, "drive", 5));
    c.add(new Resistor("drive", "base", 10000));
    for (let i = 0; i < 20; i++) c.step(1e-3);
    // Base driven hard: collector pulled near ground (saturation).
    expect(c.voltage("col")).toBeLessThan(0.5);
    expect(q.current).toBeGreaterThan(0.003);
});

test("MOSFET switch", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    c.add(new Resistor("vcc", "drain", 1000));
    c.add(new MOSFET("drain", "gate", GROUND, 1, 1e-3));
    c.add(new VoltageSource(GROUND, "gate", 5));
    for (let i = 0; i < 20; i++) c.step(1e-3);
    expect(c.voltage("drain")).toBeLessThan(1);
});

test("zener clamps reverse voltage", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "vcc", 12));
    c.add(new Resistor("vcc", "z", 1000));
    c.add(new ZenerDiode(GROUND, "z", 5.1));
    for (let i = 0; i < 20; i++) c.step(1e-3);
    expect(c.voltage("z")).toBeGreaterThan(4.8);
    expect(c.voltage("z")).toBeLessThan(5.6);
});

test("memristor resistance switches with current", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "vcc", 1));
    const m = c.add(new Memristor("vcc", GROUND));
    const before = m.resistance;
    for (let i = 0; i < 100; i++) c.step(1e-3);
    expect(m.resistance).toBeLessThan(before);
});

test("op-amp follower and saturation", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "in", 2.5));
    c.add(new OpAmp("out", "in", "out"));
    c.add(new Resistor("out", GROUND, 1000));
    for (let i = 0; i < 20; i++) c.step(1e-3);
    expect(c.voltage("out")).toBeCloseTo(2.5, 2);

    const c2 = new AnalogCircuit();
    c2.add(new VoltageSource(GROUND, "in", 1));
    c2.add(new OpAmp("out", "in", GROUND, 1e5, 15));
    c2.add(new Resistor("out", GROUND, 100000));
    for (let i = 0; i < 20; i++) c2.step(1e-3);
    // Open loop, 1V diff: saturates near the 15V rail.
    expect(c2.voltage("out")).toBeGreaterThan(14);
    expect(c2.voltage("out")).toBeLessThan(15.1);
});

test("op-amp inverting amplifier", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "in", 1));
    c.add(new Resistor("in", "sum", 1000));
    c.add(new Resistor("sum", "out", 10000));
    c.add(new OpAmp("out", GROUND, "sum"));
    c.add(new Resistor("out", GROUND, 100000));
    for (let i = 0; i < 20; i++) c.step(1e-3);
    expect(c.voltage("out")).toBeCloseTo(-10, 1);
});

test("analog multiplier", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "x", 3));
    c.add(new VoltageSource(GROUND, "y", 4));
    c.add(new Multiplier("x", GROUND, "y", GROUND, GROUND, "w"));
    c.add(new Resistor("w", GROUND, 100000));
    for (let i = 0; i < 20; i++) c.step(1e-3);
    // 3*4/10 = 1.2
    expect(c.voltage("w")).toBeCloseTo(1.2, 2);
});

test("multiplier as squarer with z offset", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "x", 5));
    c.add(new VoltageSource(GROUND, "z", 1));
    c.add(new Multiplier("x", GROUND, "x", GROUND, "z", "w"));
    c.add(new Resistor("w", GROUND, 100000));
    for (let i = 0; i < 20; i++) c.step(1e-3);
    // 25/10 + 1 = 3.5
    expect(c.voltage("w")).toBeCloseTo(3.5, 2);
});

test("LED brightness and LDR", () => {
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    const led = c.add(new LED("vcc", "mid", 2));
    c.add(new Resistor("mid", GROUND, 300));
    for (let i = 0; i < 20; i++) c.step(1e-4);
    expect(led.brightness).toBeGreaterThan(0.1);
    const ldr = new LDR("a", "b");
    ldr.light = 1;
    expect(ldr.resistance).toBeCloseTo(100, 0);
    ldr.light = 0;
    expect(ldr.resistance).toBeCloseTo(1e6, 0);
});

test("CoupledInductors pair, k=1 stays finite", () => {
    const c = new AnalogCircuit();
    const src = c.add(new VoltageSource(GROUND, "in", 0));
    const l1 = c.add(new Inductor("in", GROUND, 1e-3));
    const l2 = c.add(new Inductor("out", GROUND, 4e-3));
    c.add(new CoupledInductors(l1, l2, 1));
    c.add(new Resistor("out", GROUND, 10000));
    let peak = 0;
    for (let i = 0; i < 4000; i++) {
        src.volts = Math.sin(i * 0.05);
        c.step(2e-5);
        if (i > 2000) peak = Math.max(peak, Math.abs(c.voltage("out")));
    }
    expect(peak).toBeCloseTo(2, 0.8);
    expect(Number.isFinite(l1.current)).toBe(true);
});

test("three inductors coupled pairwise compose into one group", () => {
    const c = new AnalogCircuit();
    const src = c.add(new VoltageSource(GROUND, "in", 0));
    const l1 = c.add(new Inductor("in", GROUND, 1e-3));
    const l2 = c.add(new Inductor("out2", GROUND, 4e-3));
    const l3 = c.add(new Inductor("out3", GROUND, 9e-3));
    c.add(new CoupledInductors(l1, l2, 0.99));
    c.add(new CoupledInductors(l1, l3, 0.99));
    c.add(new CoupledInductors(l2, l3, 0.98));
    c.add(new Resistor("out2", GROUND, 10000));
    c.add(new Resistor("out3", GROUND, 10000));
    let peak2 = 0;
    let peak3 = 0;
    for (let i = 0; i < 4000; i++) {
        src.volts = Math.sin(i * 0.05);
        c.step(2e-5);
        if (i > 2000) {
            peak2 = Math.max(peak2, Math.abs(c.voltage("out2")));
            peak3 = Math.max(peak3, Math.abs(c.voltage("out3")));
        }
    }
    expect(peak2).toBeGreaterThan(1.5);
    expect(peak2).toBeLessThan(2.5);
    expect(peak3).toBeGreaterThan(2.5);
    expect(peak3).toBeLessThan(3.5);
});

test("LED as photodiode: light generates reverse current", () => {
    const c = new AnalogCircuit();
    const led = c.add(new LED("sense", GROUND, 2, 1e-3));
    c.add(new Resistor("sense", GROUND, 1000));
    led.light = 1;
    for (let i = 0; i < 20; i++) c.step(1e-4);
    // Photovoltaic: anode goes positive across the 1k load (~1mA * 1k).
    expect(c.voltage("sense")).toBeGreaterThan(0.5);
    expect(led.brightness).toBeLessThan(0.01);
});

test("diode Vf drops with temperature; LED blue-shifts when cold", () => {
    const vfAt = (temperature: number) => {
        const c = new AnalogCircuit();
        c.add(new VoltageSource(GROUND, "vcc", 5));
        const d = c.add(new Diode("vcc", "mid"));
        d.temperature = temperature;
        c.add(new Resistor("mid", GROUND, 4300));
        for (let i = 0; i < 20; i++) c.step(1e-4);
        return 5 - c.voltage("mid");
    };
    const cold = vfAt(250);
    const hot = vfAt(350);
    expect(hot).toBeLessThan(cold - 0.1);
    // Cryogenic junctions still conduct (log-domain Is, no exp cap): silicon
    // Vf rises toward the bandgap instead of the diode going open-circuit.
    expect(vfAt(77)).toBeGreaterThan(1);
    expect(vfAt(77)).toBeLessThan(1.3);
    expect(vfAt(10)).toBeLessThan(1.4);
    // Pathological temperatures stay finite.
    expect(Number.isFinite(vfAt(1e9))).toBe(true);
    expect(Number.isFinite(vfAt(NaN))).toBe(true);
    const led = new LED("a", "b");
    led.wavelength = 620; // orange
    const warm = Color_fromWavelengthNm(led.currentWavelength);
    led.temperature = 77; // liquid nitrogen!!
    const coldColor = Color_fromWavelengthNm(led.currentWavelength);
    // Orange (red-dominant) -> green-dominant.
    expect(warm.r).toBeGreaterThan(warm.g);
    expect(coldColor.g).toBeGreaterThan(coldColor.r);
    // ...and it still lights up down there, at a somewhat higher Vf.
    const c = new AnalogCircuit();
    c.add(new VoltageSource(GROUND, "vcc", 5));
    const coldLed = c.add(new LED("vcc", "mid", 2));
    coldLed.temperature = 77;
    c.add(new Resistor("mid", GROUND, 300));
    for (let i = 0; i < 20; i++) c.step(1e-4);
    expect(coldLed.brightness).toBeGreaterThan(0.5);
    expect(5 - c.voltage("mid")).toBeGreaterThan(2.0);
    expect(5 - c.voltage("mid")).toBeLessThan(2.4);
});

test("self/duplicate coupling are safe; removal unregisters", () => {
    const c = new AnalogCircuit();
    const src = c.add(new VoltageSource(GROUND, "in", 5));
    const l1 = c.add(new Inductor("in", GROUND, 1e-3));
    const l2 = c.add(new Inductor("out", GROUND, 4e-3));
    expect(() => new CoupledInductors(l1, l1, 0.999)).toThrow();
    const pair = c.add(new CoupledInductors(l1, l2, 0.99));
    expect(() => new CoupledInductors(l2, l1, 0.99)).toThrow();
    c.add(new Resistor("out", GROUND, 1000));
    for (let i = 0; i < 100; i++) c.step(1e-5);
    expect(c.voltage("out")).toBeFinite();
    expect(l1.couplings.length).toBe(1);
    c.remove(pair);
    expect(l1.couplings.length).toBe(0);
    expect(l2.couplings.length).toBe(0);
    src.volts = 0;
    for (let i = 0; i < 100; i++) c.step(1e-5);
    expect(l1.current).toBeFinite();
});

test("DC motor is bidirectional: spinning joint generates voltage", () => {
    const world = new World<unknown>({
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
        gravity: new Vec2(0, 0),
    });
    const frame = world.addBody(
        new Body(new Circle(new Vec2(0, 0), 10), {
            pos: new Vec2(0, 0),
            isStatic: true,
        }),
    );
    const wheel = world.addBody(
        new Body(new Circle(new Vec2(0, 0), 50), { pos: new Vec2(0, 0) }),
    );
    const joint = world.addJoint(
        new RevoluteJoint({
            bodyA: frame,
            bodyB: wheel,
            anchor: new Vec2(0, 0),
        }),
    );
    // Kick wheel to start.
    wheel.omega = 20 as RadiansPerSecond;
    const c = new AnalogCircuit();
    const motor = c.add(new DCMotor("gen", GROUND, joint, 5, 1e7, 0.5));
    c.add(new Resistor("gen", GROUND, 1000));
    world.addPlugin(new AnalogCircuitPlugin(c, 4));
    for (let i = 0; i < 10; i++) world.step(1 / 50);
    // Back-EMF ke*omega = 10V open-circuit-ish across 1k load.
    expect(c.voltage("gen")).toBeGreaterThan(5);
    // Generating current brakes the wheel.
    expect(wheel.omega).toBeLessThan(20);
    expect(motor.current).toBeLessThan(0);
});
