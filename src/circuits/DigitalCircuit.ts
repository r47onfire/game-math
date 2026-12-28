import { GROUND, NodeName, StampContext } from "./AnalogCircuit";
import { AnalogComponent } from "./AnalogComponent";

export interface DigitalCircuitOptions {
    /** Logic-high voltage driven by OBUF/IOBUF. @default 5 */
    vdd?: number;
    /** IBUF switching threshold. @default vdd / 2 */
    threshold?: number;
    /** IBUF hysteresis band, total width in volts. @default 0.2 */
    hysteresis?: number;
    /** OBUF/IOBUF output resistance, ohms. @default 50 */
    outputResistance?: number;
    /** IBUF input conductance to ground, mhos. @default 1e-9 */
    inputConductance?: number;
    /**
     * Dirty-queue iteration cap per settle(). Exceeding it means there are
     * combinational loops; settle() returns false and combinationalLoopDetected
     * is set instead of hanging. @default 100000
     */
    maxSettleIterations?: number;
}

export interface GateOptions {
    /** Per-pin inversion bubbles, by input index. */
    invert?: readonly boolean[];
    /**
     * Delay in settle() ticks before an output change appears. 0 (default) is
     * combinational within the same settle.
     */
    delay?: number;
    /** Name for the output net. */
    output?: string;
}

export interface BoundaryOptions {
    threshold?: number;
    hysteresis?: number;
    outputResistance?: number;
    /** Name for the digital net. */
    net?: string;
}

// Element kinds.
const EL_GATE = 0;
const EL_LUT = 1;
const EL_FF = 2;
const EL_BRAM = 3;

// Gate type codes.
export enum GateCode {
    AND,
    OR,
    NAND,
    NOR,
    XOR,
    XNOR,
    NOT,
    BUF,
}
interface Element {
    kind: number;
    /** Gate type code, or LUT truth-table mask. */
    code: number;
    inputs: Int32Array;
    invert: Uint8Array;
    output: number;
    delay: number;
    pendingValue: number;
    ticksLeft: number;
    // Sequential extras (FF/BRAM), -1 when unused.
    clock: number;
    enable: number;
    reset: number;
    prevClock: number;
    // BRAM extras.
    memory: Uint32Array | null;
    dataOut: Int32Array | null;
    width: number;
}

export enum BufType {
    IBUF,
    OBUF,
    IOBUF,
}

interface Boundary {
    node: NodeName;
    net: number;
    kind: BufType;
    enable: number;
    threshold: number;
    hysteresis: number;
    resistance: number;
}

/**
 * Digital logic as an analog component: plain gates (configurable input count
 * and per-pin inversion bubbles, in the spirit of circuitjs1's gate options),
 * flip-flops, LUTs and BRAM inside; IBUF/OBUF/IOBUF/BUFG boundary cells (Xilinx
 * FPGA names) where it meets the analog circuit.
 *
 * Component semantics (gate set, changed-net propagation, delay ticks) are
 * informed by LogicEmu by Lode Vandevenne
 * (https://github.com/lvandeve/logicemu), but the update algorithm is
 * event-driven instead of tick-scanned: nets are a flat Uint8Array, elements
 * are typed records with input net indices and per-net fanout lists, and
 * settle() runs a dirty queue (deduped by an in-queue flag) until it empties or
 * hits the iteration cap. Cost is proportional to activity, not circuit size;
 * an idle circuit settles in O(1). No levelization/SCC pass: the dirty queue
 * handles acyclic logic in one settle and cyclic logic (latches, oscillators)
 * by iteration, with the cap turning oscillation into a reported non-settle
 * instead of a hang.
 *
 * Step order inside AnalogCircuit.step(): analog solve stamps OBUF/IOBUF drives
 * from the digital state as of the end of last step; then updateState() samples
 * IBUFs from the solved voltages and settles the digital side (including clock
 * edges), so OBUF changes take effect on the next analog step. That one-step
 * boundary delay is deliberate: it avoids algebraic loops between the two
 * solvers.
 *
 * Standalone use (no analog circuit) works too: build gates, setNet() the
 * inputs, settle(), read getNet(). setNet does not auto-settle, so batches of
 * input changes settle once.
 */
export class DigitalCircuit extends AnalogComponent {
    readonly vdd: number;
    #threshold: number;
    #hysteresis: number;
    #outputResistance: number;
    #inputConductance: number;
    #maxIterations: number;

    // Nets: flat values, name map, fanout element lists.
    #values = new Uint8Array(64);
    #netCount = 0;
    #names = new Map<string, number>();
    #fanout: number[][] = [];

    #elements: Element[] = [];
    #boundaries: Boundary[] = [];

    // Dirty queue: reused ring-free array + in-queue dedupe flags.
    #queue = new Int32Array(256);
    #queueHead = 0;
    #queueTail = 0;
    #inQueue = new Uint8Array(64);
    #settling = false;
    /** True after a settle() that hit the iteration cap (oscillation). */
    combinationalLoopDetected = false;

    constructor(options: DigitalCircuitOptions = {}) {
        super();
        this.vdd = options.vdd ?? 5;
        this.#threshold = options.threshold ?? this.vdd / 2;
        this.#hysteresis = options.hysteresis ?? 0.2;
        this.#outputResistance = options.outputResistance ?? 50;
        this.#inputConductance = options.inputConductance ?? 1e-9;
        this.#maxIterations = options.maxSettleIterations ?? 100000;
        // Net 0 = constant 0, net 1 = constant 1.
        this.#allocNet("0");
        this.#allocNet("1");
        this.#values[1] = 1;
    }

    // -- Nets ---------------------------------------------------------------

    #allocNet(name?: string): number {
        const id = this.#netCount++;
        if (id >= this.#values.length) {
            const grown = new Uint8Array(this.#values.length * 2);
            grown.set(this.#values);
            this.#values = grown;
        }
        this.#fanout.push([]);
        if (name !== undefined) this.#names.set(name, id);
        return id;
    }

    /** Create (or look up) a named net. Returns its id. */
    net(name: string): number {
        const existing = this.#names.get(name);
        return existing !== undefined ? existing : this.#allocNet(name);
    }

    /** Create an unnamed net with an initial value. */
    addNet(initial = 0): number {
        const id = this.#allocNet();
        this.#values[id] = initial ? 1 : 0;
        return id;
    }

    #resolve(net: number | string): number {
        return typeof net === "string" ? this.net(net) : net;
    }

    getNet(net: number | string): number {
        return this.#values[this.#resolve(net)]!;
    }

    /**
     * Drive a net from outside (input pin, test stimulus). Enqueues fanout;
     * call settle() to propagate. Constants 0/1 ignore writes.
     */
    setNet(net: number | string, value: number): void {
        const id = this.#resolve(net);
        if (id <= 1) return;
        this.#writeNet(id, value ? 1 : 0);
    }

    #writeNet(id: number, value: number): void {
        if (this.#values[id] === value) return;
        this.#values[id] = value;
        const fanout = this.#fanout[id]!;
        for (let i = 0; i < fanout.length; i++) {
            this.#enqueue(fanout[i]!);
        }
    }

    // -- Elements -----------------------------------------------------------

    #addElement(el: Element, watched: Int32Array): number {
        const index = this.#elements.length;
        this.#elements.push(el);
        if (index >= this.#inQueue.length) {
            const grown = new Uint8Array(this.#inQueue.length * 2);
            grown.set(this.#inQueue);
            this.#inQueue = grown;
        }
        for (let i = 0; i < watched.length; i++) {
            this.#fanout[watched[i]!]!.push(index);
        }
        this.#enqueue(index);
        return index;
    }

    #makeElement(
        kind: number,
        code: GateCode,
        inputs: readonly (number | string)[],
        options: GateOptions,
    ): Element {
        const resolved = new Int32Array(inputs.length);
        const invert = new Uint8Array(inputs.length);
        for (let i = 0; i < inputs.length; i++) {
            resolved[i] = this.#resolve(inputs[i]!);
            invert[i] = options.invert?.[i] ? 1 : 0;
        }
        return {
            kind,
            code,
            inputs: resolved,
            invert,
            output:
                options.output !== undefined
                    ? this.net(options.output)
                    : this.#allocNet(),
            delay: options.delay ?? 0,
            pendingValue: -1,
            ticksLeft: 0,
            clock: -1,
            enable: -1,
            reset: -1,
            prevClock: 0,
            memory: null,
            dataOut: null,
            width: 0,
        };
    }

    /**
     * Add a plain gate. Input count is whatever you pass (NOT/BUF take one);
     * per-pin inversion via options.invert. Returns the output net id.
     */
    addGate(
        type: GateCode,
        inputs: readonly (number | string)[],
        options: GateOptions = {},
    ): number {
        const el = this.#makeElement(EL_GATE, type, inputs, options);
        this.#addElement(el, el.inputs);
        return el.output;
    }

    /**
     * Add a LUT: up to 6 inputs, truth table as a bitmask where bit i is the
     * output when the inputs (first input = LSB) form index i. A boolean array
     * of length 2^inputs is also accepted.
     */
    addLUT(
        inputs: readonly (number | string)[],
        table: number | readonly boolean[],
        options: GateOptions = {},
    ): number {
        if (inputs.length > 6) throw new Error("LUT: at most 6 inputs");
        let mask = 0;
        if (typeof table === "number") {
            mask = table;
        } else {
            for (let i = 0; i < table.length; i++) {
                if (table[i]) mask |= 1 << i;
            }
        }
        const el = this.#makeElement(EL_LUT, mask, inputs, options);
        this.#addElement(el, el.inputs);
        return el.output;
    }

    /**
     * D flip-flop: Q captures D on the rising clock edge, gated by enable
     * (default always). Reset is asynchronous: while reset is 1, Q is 0.
     * Returns { q, qn } net ids.
     */
    addFlipFlop(opts: {
        clock: number | string;
        d: number | string;
        enable?: number | string;
        reset?: number | string;
        initial?: number;
        output?: string;
    }): { q: number; qn: number } {
        const el = this.#makeElement(EL_FF, 0, [opts.d], {
            output: opts.output,
        });
        el.clock = this.#resolve(opts.clock);
        el.enable = opts.enable !== undefined ? this.#resolve(opts.enable) : -1;
        el.reset = opts.reset !== undefined ? this.#resolve(opts.reset) : -1;
        el.prevClock = this.#values[el.clock]!;
        this.#values[el.output] = opts.initial ? 1 : 0;
        const qn = this.#allocNet();
        const watched = [el.clock];
        if (el.reset >= 0) watched.push(el.reset);
        this.#addElement(el, new Int32Array(watched));
        // qn is a plain NOT of q, kept in the same dirty queue.
        const not = this.#makeElement(EL_GATE, GateCode.NOT, [el.output], {});
        not.output = qn;
        this.#addElement(not, not.inputs);
        return { q: el.output, qn };
    }

    /**
     * Block RAM: synchronous write on rising clock edge when writeEnable,
     * asynchronous read (dataOut follows address combinationally). Address and
     * data are net bits, first entry = LSB. Depth defaults to 2^address.length.
     * The returned handle also offers numeric read/write for
     * preload/inspection.
     */
    addBRAM(opts: {
        clock: number | string;
        address: readonly (number | string)[];
        dataIn: readonly (number | string)[];
        writeEnable: number | string;
        depth?: number;
    }): {
        dataOut: number[];
        read: (address: number) => number;
        write: (address: number, value: number) => void;
        memory: Uint32Array;
    } {
        const width = opts.dataIn.length;
        const depth = opts.depth ?? 1 << opts.address.length;
        const memory = new Uint32Array(depth);
        const dataOut = new Int32Array(width);
        const outIds: number[] = [];
        for (let i = 0; i < width; i++) {
            dataOut[i] = this.#allocNet();
            outIds.push(dataOut[i]!);
        }
        // inputs layout: address bits, then dataIn bits, then writeEnable.
        const inputs: (number | string)[] = [];
        for (let i = 0; i < opts.address.length; i++)
            inputs.push(opts.address[i]!);
        for (let i = 0; i < width; i++) inputs.push(opts.dataIn[i]!);
        inputs.push(opts.writeEnable);
        const el = this.#makeElement(EL_BRAM, opts.address.length, inputs, {});
        el.clock = this.#resolve(opts.clock);
        el.prevClock = this.#values[el.clock]!;
        el.memory = memory;
        el.dataOut = dataOut;
        el.width = width;
        const watched = new Int32Array(el.inputs.length + 1);
        watched.set(el.inputs);
        watched[el.inputs.length] = el.clock;
        this.#addElement(el, watched);
        return {
            dataOut: outIds,
            read: (address) => memory[address % depth]!,
            write: (address, value) => {
                memory[address % depth] = value;
                this.#enqueue(this.#elements.indexOf(el));
            },
            memory,
        };
    }

    // -- Boundary cells -----------------------------------------------------

    /** Analog node -> digital net, with threshold and hysteresis. */
    addIBUF(node: NodeName, options: BoundaryOptions = {}): number {
        const net =
            options.net !== undefined
                ? this.net(options.net)
                : this.#allocNet();
        this.#boundaries.push({
            node,
            net,
            kind: 0,
            enable: -1,
            threshold: options.threshold ?? this.#threshold,
            hysteresis: options.hysteresis ?? this.#hysteresis,
            resistance: 0,
        });
        return net;
    }

    /** Digital net -> analog node, Thevenin drive toward vdd/GND. */
    addOBUF(
        node: NodeName,
        net: number | string,
        options: BoundaryOptions = {},
    ): number {
        const id = this.#resolve(net);
        this.#boundaries.push({
            node,
            net: id,
            kind: 1,
            enable: -1,
            threshold: 0,
            hysteresis: 0,
            resistance: options.outputResistance ?? this.#outputResistance,
        });
        return id;
    }

    /**
     * Bidirectional pad: enable=1 drives the net onto the analog node, enable=0
     * is high-Z and the pad samples the node into the net. Returns the shared
     * digital net.
     */
    addIOBUF(
        node: NodeName,
        enable: number | string,
        options: BoundaryOptions = {},
    ): number {
        const net =
            options.net !== undefined
                ? this.net(options.net)
                : this.#allocNet();
        this.#boundaries.push({
            node,
            net,
            kind: 2,
            enable: this.#resolve(enable),
            threshold: options.threshold ?? this.#threshold,
            hysteresis: options.hysteresis ?? this.#hysteresis,
            resistance: options.outputResistance ?? this.#outputResistance,
        });
        return net;
    }

    // -- AnalogComponent interface ------------------------------------------

    getSimNodes(): NodeName[] {
        const nodes: NodeName[] = [];
        for (let i = 0; i < this.#boundaries.length; i++) {
            nodes.push(this.#boundaries[i]!.node);
        }
        return nodes;
    }

    stamp(ctx: StampContext): void {
        for (let i = 0; i < this.#boundaries.length; i++) {
            const b = this.#boundaries[i]!;
            const driving =
                b.kind === BufType.OBUF ||
                (b.kind === BufType.IOBUF && this.#values[b.enable]);
            if (driving) {
                // Thevenin: conductance to ground + current injection so the
                // open-circuit node voltage is vdd (high) or 0 (low).
                const g = 1 / b.resistance;
                ctx.conductance(b.node, GROUND, g);
                if (this.#values[b.net] === 1) {
                    ctx.currentSource(GROUND, b.node, g * this.vdd);
                }
            } else {
                // IBUF / disabled IOBUF: high impedance, tiny leakage only.
                ctx.conductance(b.node, GROUND, this.#inputConductance);
            }
        }
    }

    updateState(voltage: (node: NodeName) => number): void {
        // Sample inputs from the just-solved analog voltages, then settle.
        for (let i = 0; i < this.#boundaries.length; i++) {
            const b = this.#boundaries[i]!;
            const sampling =
                b.kind === 0 || (b.kind === 2 && this.#values[b.enable] === 0);
            if (!sampling) continue;
            const v = voltage(b.node);
            const half = b.hysteresis / 2;
            if (v > b.threshold + half) this.#writeNet(b.net, 1);
            else if (v < b.threshold - half) this.#writeNet(b.net, 0);
            // Inside the band: keep previous value (hysteresis).
        }
        this.settle();
    }

    // -- Settle ---------------------------------------------------------------

    #enqueue(index: number): void {
        if (this.#inQueue[index]) return;
        this.#inQueue[index] = 1;
        if (this.#queueTail >= this.#queue.length) {
            if (this.#queueHead > 0) {
                this.#queue.copyWithin(0, this.#queueHead, this.#queueTail);
                this.#queueTail -= this.#queueHead;
                this.#queueHead = 0;
            } else {
                const grown = new Int32Array(this.#queue.length * 2);
                grown.set(this.#queue);
                this.#queue = grown;
            }
        }
        this.#queue[this.#queueTail++] = index;
    }

    #evalGate(el: Element): number {
        const values = this.#values;
        const inputs = el.inputs;
        const invert = el.invert;
        let result: number;
        switch (el.code) {
            case 0: // AND
            case 2: {
                // NAND
                result = 1;
                for (let i = 0; i < inputs.length; i++) {
                    if ((values[inputs[i]!]! ^ invert[i]!) === 0) {
                        result = 0;
                        break;
                    }
                }
                if (el.code === 2) result ^= 1;
                break;
            }
            case 1: // OR
            case 3: {
                // NOR
                result = 0;
                for (let i = 0; i < inputs.length; i++) {
                    if ((values[inputs[i]!]! ^ invert[i]!) === 1) {
                        result = 1;
                        break;
                    }
                }
                if (el.code === 3) result ^= 1;
                break;
            }
            case 4: // XOR
            case 5: {
                // XNOR
                result = 0;
                for (let i = 0; i < inputs.length; i++) {
                    result ^= values[inputs[i]!]! ^ invert[i]!;
                }
                if (el.code === 5) result ^= 1;
                break;
            }
            case 6: // NOT
                result = values[inputs[0]!]! ^ invert[0]! ^ 1;
                break;
            default: // BUF
                result = values[inputs[0]!]! ^ invert[0]!;
                break;
        }
        return result;
    }

    #evalElement(el: Element): void {
        const values = this.#values;
        if (el.kind === EL_GATE || el.kind === EL_LUT) {
            let result: number;
            if (el.kind === EL_GATE) {
                result = this.#evalGate(el);
            } else {
                let index = 0;
                for (let i = 0; i < el.inputs.length; i++) {
                    index |= (values[el.inputs[i]!]! ^ el.invert[i]!) << i;
                }
                result = (el.code >> index) & 1;
            }
            if (el.delay > 0) {
                if (
                    result !== values[el.output] &&
                    result !== el.pendingValue
                ) {
                    el.pendingValue = result;
                    el.ticksLeft = el.delay;
                } else if (result === values[el.output]) {
                    el.pendingValue = -1;
                    el.ticksLeft = 0;
                }
            } else {
                this.#writeNet(el.output, result);
            }
            return;
        }
        if (el.kind === EL_FF) {
            const clock = values[el.clock]!;
            const rising = el.prevClock === 0 && clock === 1;
            el.prevClock = clock;
            if (el.reset >= 0 && values[el.reset] === 1) {
                this.#writeNet(el.output, 0);
            } else if (rising && (el.enable < 0 || values[el.enable] === 1)) {
                this.#writeNet(el.output, values[el.inputs[0]!]!);
            }
            return;
        }
        // BRAM: sync write on rising edge, async read always.
        const clock = values[el.clock]!;
        const rising = el.prevClock === 0 && clock === 1;
        el.prevClock = clock;
        const addrBits = el.code;
        let address = 0;
        for (let i = 0; i < addrBits; i++) {
            address |= values[el.inputs[i]!]! << i;
        }
        const depth = el.memory!.length;
        if (rising && values[el.inputs[el.inputs.length - 1]!] === 1) {
            let data = 0;
            for (let i = 0; i < el.width; i++) {
                data |= values[el.inputs[addrBits + i]!]! << i;
            }
            el.memory![address % depth] = data;
        }
        const word = el.memory![address % depth]!;
        for (let i = 0; i < el.width; i++) {
            this.#writeNet(el.dataOut![i]!, (word >> i) & 1);
        }
    }

    /**
     * Propagate all pending net changes until stable. Returns false if the
     * iteration cap was hit (oscillating logic); `oscillating` mirrors that.
     * Delayed gates tick once per settle() call.
     */
    settle(): boolean {
        if (this.#settling) return !this.combinationalLoopDetected;
        this.#settling = true;
        // Tick delayed gates first: expired pendings apply now.
        for (let i = 0; i < this.#elements.length; i++) {
            const el = this.#elements[i]!;
            if (el.ticksLeft > 0 && --el.ticksLeft === 0) {
                const value = el.pendingValue;
                el.pendingValue = -1;
                if (value >= 0) this.#writeNet(el.output, value);
            }
        }
        let iterations = 0;
        while (this.#queueHead < this.#queueTail) {
            if (++iterations > this.#maxIterations) {
                // Drain flags so the next settle starts clean.
                while (this.#queueHead < this.#queueTail) {
                    this.#inQueue[this.#queue[this.#queueHead++]!] = 0;
                }
                this.#queueHead = 0;
                this.#queueTail = 0;
                this.combinationalLoopDetected = true;
                this.#settling = false;
                return false;
            }
            const index = this.#queue[this.#queueHead++]!;
            this.#inQueue[index] = 0;
            this.#evalElement(this.#elements[index]!);
        }
        this.#queueHead = 0;
        this.#queueTail = 0;
        this.combinationalLoopDetected = false;
        this.#settling = false;
        return true;
    }
}
