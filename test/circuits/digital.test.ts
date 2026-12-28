import { expect, test } from "bun:test";
import {
    AnalogCircuit,
    DigitalCircuit,
    GateCode,
    GROUND,
    LED,
    Resistor,
    VoltageSource,
} from "../../src/circuits";

test("gate truth tables, multi-input and inversion bubbles", () => {
    const d = new DigitalCircuit();
    const a = d.net("a");
    const b = d.net("b");
    const c = d.net("c");
    const and3 = d.addGate(GateCode.AND, [a, b, c]);
    const or3 = d.addGate(GateCode.OR, [a, b, c]);
    const xor3 = d.addGate(GateCode.XOR, [a, b, c]);
    const nandInv = d.addGate(GateCode.NAND, [a, b], { invert: [true, false] });
    const not = d.addGate(GateCode.NOT, [a]);
    for (let bits = 0; bits < 8; bits++) {
        d.setNet(a, bits & 1);
        d.setNet(b, (bits >> 1) & 1);
        d.setNet(c, (bits >> 2) & 1);
        expect(d.settle()).toBe(true);
        const [x, y, z] = [bits & 1, (bits >> 1) & 1, (bits >> 2) & 1];
        expect(d.getNet(and3)).toBe(x & y & z);
        expect(d.getNet(or3)).toBe(x | y | z);
        expect(d.getNet(xor3)).toBe(x ^ y ^ z);
        expect(d.getNet(nandInv)).toBe(((x ^ 1) & y) ^ 1);
        expect(d.getNet(not)).toBe(x ^ 1);
    }
});

test("adder built from gates computes in one settle", () => {
    const d = new DigitalCircuit();
    const a = [d.net("a0"), d.net("a1"), d.net("a2"), d.net("a3")];
    const b = [d.net("b0"), d.net("b1"), d.net("b2"), d.net("b3")];
    const sum: number[] = [];
    let carry = 0; // constant-0 net
    for (let i = 0; i < 4; i++) {
        const axb = d.addGate(GateCode.XOR, [a[i]!, b[i]!]);
        sum.push(d.addGate(GateCode.XOR, [axb, carry]));
        const ab = d.addGate(GateCode.AND, [a[i]!, b[i]!]);
        const cx = d.addGate(GateCode.AND, [axb, carry]);
        carry = d.addGate(GateCode.OR, [ab, cx]);
    }
    for (let x = 0; x < 16; x++) {
        for (let y = 0; y < 16; y++) {
            for (let i = 0; i < 4; i++) {
                d.setNet(a[i]!, (x >> i) & 1);
                d.setNet(b[i]!, (y >> i) & 1);
            }
            expect(d.settle()).toBe(true);
            let got = d.getNet(carry) << 4;
            for (let i = 0; i < 4; i++) got |= d.getNet(sum[i]!) << i;
            expect(got).toBe(x + y);
        }
    }
});

test("LUT and delay ticks", () => {
    const d = new DigitalCircuit();
    const a = d.net("a");
    const b = d.net("b");
    // Majority of a, b, 1 = a OR b, as a 2-input LUT (a = LSB).
    const lut = d.addLUT([a, b], [false, true, true, true]);
    const delayed = d.addGate(GateCode.BUF, [a], { delay: 2 });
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
    const n = d.net("n");
    d.addGate(GateCode.NOT, [n], { output: "n" });
    expect(d.settle()).toBe(false);
    expect(d.combinationalLoopDetected).toBe(true);
});

test("flip-flop toggles on clock edge, enable and async reset", () => {
    const d = new DigitalCircuit();
    const clock = d.net("clock");
    const enable = d.net("enable");
    const reset = d.net("reset");
    const { q, qn } = d.addFlipFlop({
        clock,
        d: "feedback",
        enable,
        reset,
    });
    // Wire Qn back to D through the named net.
    d.addGate(GateCode.BUF, [qn], { output: "feedback" });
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
    const clock = d.net("clock");
    const addr = [d.net("addr0"), d.net("addr1")];
    const dataIn = [d.net("din0"), d.net("din1"), d.net("din2")];
    const we = d.net("we");
    const bram = d.addBRAM({ clock, address: addr, dataIn, writeEnable: we });
    bram.write(2, 5);
    d.setNet(addr[1]!, 1);
    d.settle();
    expect(d.getNet(bram.dataOut[0]!)).toBe(1);
    expect(d.getNet(bram.dataOut[1]!)).toBe(0);
    expect(d.getNet(bram.dataOut[2]!)).toBe(1);
    // Write 3 to address 2 on clock edge.
    d.setNet(dataIn[0]!, 1);
    d.setNet(dataIn[1]!, 1);
    d.setNet(we, 1);
    d.settle();
    expect(bram.read(2)).toBe(5); // no edge yet
    d.setNet(clock, 1);
    d.settle();
    expect(bram.read(2)).toBe(3);
    expect(d.getNet(bram.dataOut[2]!)).toBe(0);
});

test("IBUF threshold and hysteresis", () => {
    const c = new AnalogCircuit();
    const src = c.add(new VoltageSource(GROUND, "in", 0));
    const d = c.add(
        new DigitalCircuit({ vdd: 5, threshold: 2.5, hysteresis: 1 }),
    );
    const net = d.addIBUF("in");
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
    const out = d.net("out");
    d.addOBUF("pad", out);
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
    const enable = d2.net("enable");
    const pad = d2.addIOBUF("bus", enable);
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
    const input = d.addIBUF("switch");
    const inverted = d.addGate(GateCode.NOT, [input]);
    d.addOBUF("led-anode", inverted);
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
