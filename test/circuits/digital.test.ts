import { expect, test } from "bun:test";
import {
    AnalogCircuit,
    Capacitor,
    DigitalCircuit,
    Diode,
    GROUND,
    LED,
    Resistor,
    VoltageSource,
} from "../../src/circuits";
import { BRAM } from "../../src/circuits/digital/BRAM";
import { IBUF, IOBUF, OBUF } from "../../src/circuits/digital/Boundary";
import { DFlipFlop } from "../../src/circuits/digital/FlipFlop";
import {
    AndGate,
    DigitalBuffer,
    LUT,
    NandGate,
    NotGate,
    OrGate,
    XorGate,
} from "../../src/circuits/digital/Gate";

test("gate truth tables, multi-input and inversion bubbles", () => {
    const d = new DigitalCircuit();
    const a = d.resolve("a");
    const b = d.resolve("b");
    const c = d.resolve("c");
    const and3 = d.add(new AndGate([a, b, c])).output;
    const or3 = d.add(new OrGate([a, b, c])).output;
    const xor3 = d.add(new XorGate([a, b, c])).output;
    const nandInv = d.add(
        new NandGate([a, b], { invert: [true, false] }),
    ).output;
    const not = d.add(new NotGate([a])).output;
    for (let bits = 0; bits < 8; bits++) {
        d.setNet(a, bits & 1);
        d.setNet(b, (bits >> 1) & 1);
        d.setNet(c, (bits >> 2) & 1);
        expect(d.settle()).toBeTrue();
        const [x, y, z] = [bits & 1, (bits >> 1) & 1, (bits >> 2) & 1];
        expect(d.getNet(and3) as number).toBe(x & y & z);
        expect(d.getNet(or3) as number).toBe(x | y | z);
        expect(d.getNet(xor3) as number).toBe(x ^ y ^ z);
        expect(d.getNet(nandInv) as number).toBe(((x ^ 1) & y) ^ 1);
        expect(d.getNet(not) as number).toBe(x ^ 1);
    }
});

test("adder built from gates computes in one settle", () => {
    const d = new DigitalCircuit();
    const a = [
        d.resolve("a0"),
        d.resolve("a1"),
        d.resolve("a2"),
        d.resolve("a3"),
    ];
    const b = [
        d.resolve("b0"),
        d.resolve("b1"),
        d.resolve("b2"),
        d.resolve("b3"),
    ];
    const sum: number[] = [];
    let carry = 0; // constant-0 net
    for (let i = 0; i < 4; i++) {
        const axb = d.add(new XorGate([a[i]!, b[i]!])).output;
        sum.push(d.add(new XorGate([axb, carry])).output);
        const ab = d.add(new AndGate([a[i]!, b[i]!])).output;
        const cx = d.add(new AndGate([axb, carry])).output;
        carry = d.add(new OrGate([ab, cx])).output;
    }
    for (let x = 0; x < 16; x++) {
        for (let y = 0; y < 16; y++) {
            for (let i = 0; i < 4; i++) {
                d.setNet(a[i]!, (x >> i) & 1);
                d.setNet(b[i]!, (y >> i) & 1);
            }
            expect(d.settle()).toBeTrue();
            let got = d.getNet(carry) << 4;
            for (let i = 0; i < 4; i++) got |= d.getNet(sum[i]!) << i;
            expect(got).toBe(x + y);
        }
    }
});

test("LUT and delay ticks", () => {
    const d = new DigitalCircuit();
    const a = d.resolve("a");
    const b = d.resolve("b");
    // OR gate, as a 2-input LUT.
    const lut = d.add(new LUT([a, b], [0, 1, 1, 1])).output;
    const delayed = d.add(new DigitalBuffer([a], { delay: 2 })).output;
    d.setNet(b, 1);
    d.settle();
    expect(d.getNet(lut)).toBe(1);
    d.setNet(a, 1);
    d.settle();
    expect(d.getNet(delayed)).toBe(0); // pending
    d.settle();
    d.settle();
    expect(d.getNet(delayed)).toBe(1);
});

test("oscillator hits cap instead of hanging", () => {
    const d = new DigitalCircuit({ maxSettleIterations: 1000 });
    const n = d.resolve("n");
    d.add(new NotGate([n], { output: "n" }));
    expect(d.settle()).toBeFalse();
    expect(d.combinationalLoopDetected).toBeTrue();
});

test("flip-flop toggles on clock edge, enable and async reset", () => {
    const d = new DigitalCircuit();
    const clock = d.resolve("clock");
    const enable = d.resolve("enable");
    const reset = d.resolve("reset");
    const { q, qn } = d.add(
        new DFlipFlop({ clock, d: "feedback", enable, reset }),
    );
    // Wire Qn back to D through the named net.
    d.add(new DigitalBuffer([qn], { output: "feedback" }));
    d.setNet(enable, 1);
    d.settle();
    expect(d.getNet(q)).toBe(0);
    expect(d.getNet(qn)).toBe(1);
    for (let i = 0; i < 4; i++) {
        d.setNet(clock, 1);
        d.settle();
        expect(d.getNet(q)).toBe(i % 2 === 0 ? 1 : 0);
        d.setNet(clock, 0);
        d.settle();
    }
    // Enable low: clock edge does nothing.
    d.setNet(enable, 0);
    d.setNet(clock, 1);
    d.settle();
    expect(d.getNet(q)).toBe(0);
    d.setNet(clock, 0);
    d.settle();
    // Async reset clears immediately, no clock needed.
    d.setNet(enable, 1);
    d.setNet(clock, 1);
    d.settle();
    expect(d.getNet(q)).toBe(1);
    d.setNet(reset, 1);
    d.settle();
    expect(d.getNet(q)).toBe(0);
});

test("BRAM synchronous write, asynchronous read", () => {
    const d = new DigitalCircuit();
    const clock = d.resolve("clock");
    const addr = [d.resolve("addr0"), d.resolve("addr1")];
    const dataIn = [d.resolve("din0"), d.resolve("din1"), d.resolve("din2")];
    const we = d.resolve("we");
    const bram = d.add(new BRAM({ CK: clock, A: addr, DI: dataIn, WE: we }));
    bram.poke(2, 5);
    d.setNet(addr[1]!, 1);
    d.settle();
    expect(d.getNet(bram.DO[0]!)).toBe(1);
    expect(d.getNet(bram.DO[1]!)).toBe(0);
    expect(d.getNet(bram.DO[2]!)).toBe(1);
    // Write 3 to address 2 on clock edge.
    d.setNet(dataIn[0]!, 1);
    d.setNet(dataIn[1]!, 1);
    d.setNet(we, 1);
    d.settle();
    expect(bram.peek(2)).toBe(5); // no edge yet
    d.setNet(clock, 1);
    d.settle();
    expect(bram.peek(2)).toBe(3);
    expect(d.getNet(bram.DO[2]!)).toBe(0);
});

test("IBUF threshold and hysteresis", () => {
    const c = new AnalogCircuit();
    const src = c.add(new VoltageSource(GROUND, "in", 0));
    const d = c.add(
        new DigitalCircuit({ vdd: 5, threshold: 2.5, hysteresis: 1 }),
    );
    const net = d.add(new IBUF("in")).output;
    const step = (volts: number) => {
        src.volts = volts;
        c.step(1e-3);
        return d.getNet(net);
    };
    expect(step(0)).toBe(0);
    expect(step(2.9)).toBe(0); // inside band (2..3), holds
    expect(step(3.1)).toBe(1); // above threshold + half band
    expect(step(2.1)).toBe(1); // inside band, holds
    expect(step(1.9)).toBe(0); // below threshold - half band
});

test("OBUF drives analog node, IOBUF tri-states", () => {
    const c = new AnalogCircuit();
    const d = c.add(new DigitalCircuit({ vdd: 5, outputResistance: 50 }));
    const out = d.resolve("out");
    d.add(new OBUF("pad", out));
    c.add(new Resistor("pad", GROUND, 1000));
    c.step(1e-3);
    expect(c.voltage("pad")).toBeLessThan(0.1);
    d.setNet(out, 1);
    c.step(1e-3);
    // 5V through 50 ohms into 1k load.
    expect(c.voltage("pad")).toBeCloseTo(5 * (1000 / 1050), 2);

    const c2 = new AnalogCircuit();
    const src = c2.add(new VoltageSource(GROUND, "bus", 5));
    const d2 = c2.add(new DigitalCircuit({ vdd: 5 }));
    const enable = d2.resolve("enable");
    const pad = d2.add(new IOBUF("bus", enable)).output;
    c2.step(1e-3);
    expect(d2.getNet(pad)).toBe(1); // sampling the bus
    // Enable drive with net low: fights the source through 50 ohms, and
    // sampling stops (net stays as driven).
    d2.setNet(pad, 0);
    d2.setNet(enable, 1);
    c2.step(1e-3);
    expect(d2.getNet(pad)).toBe(0);
    src.volts = 0;
    c2.step(1e-3);
    expect(c2.voltage("bus")).toBeLessThan(0.5);
    // Disable: high-Z again, samples the (now low) bus.
    d2.setNet(enable, 0);
    c2.step(1e-3);
    expect(d2.getNet(pad)).toBe(0);
    src.volts = 5;
    c2.step(1e-3);
    expect(d2.getNet(pad)).toBe(1);
});

test("mixed signal: analog in -> logic -> LED out", () => {
    const c = new AnalogCircuit();
    const src = c.add(new VoltageSource(GROUND, "switch", 0));
    const d = c.add(new DigitalCircuit({ vdd: 5 }));
    const input = d.add(new IBUF("switch")).output;
    const inverted = d.add(new NotGate([input])).output;
    d.add(new OBUF("led-anode", inverted));
    const led = c.add(new LED("led-anode", "led-cathode", 2));
    c.add(new Resistor("led-cathode", GROUND, 330));
    // Switch low -> NOT high -> LED lit (after boundary delay steps).
    for (let i = 0; i < 3; i++) c.step(1e-3);
    expect(led.brightness).toBeGreaterThan(0.1);
    // Switch high -> NOT low -> LED dark.
    src.volts = 5;
    for (let i = 0; i < 3; i++) c.step(1e-3);
    expect(led.brightness).toBeLessThan(0.01);
});

test("two-inverter RC oscillator runs near 1/(2.2RC)", () => {
    // Classic CMOS oscillator: R between inv1 out (x) and inv1 in (y),
    // C between inv2 out and y. Ideal f = 1/(2.2*400*40u) = 28.4 Hz.
    // The second inverter reads the first's digital net directly (the
    // analog x node exists only to carry resistor current); routing it
    // through another IBUF would add a second boundary delay and the
    // capacitor would push y back across the threshold every step.
    const c = new AnalogCircuit();
    const d = c.add(new DigitalCircuit({ vdd: 5 }));
    const yIn = d.add(new IBUF("y")).output;
    const xNet = d.add(new NotGate([yIn])).output;
    d.add(new OBUF("x", xNet));
    const outNet = d.add(new NotGate([xNet])).output;
    d.add(new OBUF("out", outNet));
    c.add(new Resistor("x", "y", 400));
    c.add(new Capacitor("out", "y", 40e-6));
    const dt = 1e-4;
    let prev = 0;
    const edges: number[] = [];
    for (let i = 0; i < 3 / dt; i++) {
        c.step(dt);
        const hi = d.getNet(outNet);
        if (hi && !prev && i * dt > 0.5) edges.push(i * dt);
        prev = hi;
    }
    expect(edges.length).toBeGreaterThan(10);
    const freq = (edges.length - 1) / (edges[edges.length - 1]! - edges[0]!);
    // Measured 25.9 Hz: below the 28.4 ideal because the OBUF output
    // resistance (50 ohms default) adds to the 400 ohm timing resistor.
    expect(freq).toBeGreaterThan(23);
    expect(freq).toBeLessThan(31);
});
