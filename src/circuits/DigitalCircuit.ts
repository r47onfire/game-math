import { NodeName, StampContext } from "./AnalogCircuit";
import { AnalogComponent } from "./AnalogComponent";
import { DigitalComponent } from "./digital/DigitalComponent";

/**
 * Options for DigitalCircuit: boundary-cell defaults and the settle iteration
 * cap.
 */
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

/**
 * Digital logic as an analog component. Elements are DigitalComponent
 * subclasses (gates, LUT, DFlipFlop, BRAM, IBUF/OBUF/IOBUF boundary cells, or
 * user-defined), imported individually so unused ones tree-shake away; this
 * file imports no concrete component class. Usage:
 *
 *     const d = new DigitalCircuit();
 *     const a = d.net("a"),
 *         b = d.net("b");
 *     const sum = d.addComponent(new XorGate([a, b])).output;
 *
 * Component semantics (gate set, changed-net propagation, delay ticks) are
 * informed by LogicEmu by Lode Vandevenne
 * (https://github.com/lvandeve/logicemu), but the update algorithm is
 * event-driven instead of tick-scanned: nets are a flat Uint8Array, components
 * declare watched input nets, and settle() runs a dirty queue (deduped by an
 * in-queue flag) until it empties or hits the iteration cap. Cost is
 * proportional to activity, not circuit size; an idle circuit settles in O(1).
 * No levelization/SCC pass: the dirty queue handles acyclic logic in one settle
 * and cyclic logic (latches, oscillators) by iteration, with the cap turning
 * oscillation into a reported non-settle instead of a hang.
 *
 * Step order inside AnalogCircuit.step(): analog solve stamps OBUF/IOBUF drives
 * from the digital state as of the end of last step; then updateState() samples
 * IBUFs from the solved voltages and settles the digital side (including clock
 * edges), so OBUF changes take effect on the next analog step. That one-step
 * boundary delay is deliberate: it avoids algebraic loops between the two
 * solvers.
 *
 * Standalone use (no analog circuit) works too: add components, setNet() the
 * inputs, settle(), read getNet(). setNet does not auto-settle, so batches of
 * input changes settle once.
 */
export class DigitalCircuit extends AnalogComponent {
    /** Logic-high voltage driven by OBUF/IOBUF, volts. @default 5 */
    readonly vdd: number;
    /** IBUF switching threshold, volts. @default vdd / 2 */
    threshold: number;
    /** IBUF hysteresis band, total width in volts. @default 0.2 */
    hysteresis: number;
    /** OBUF/IOBUF output resistance, ohms. @default 50 */
    outputResistance: number;
    /** IBUF input conductance to ground, mhos. @default 1e-9 */
    inputConductance: number;
    #maxIterations: number;

    // Nets: flat values, name map, fanout component lists.
    #values = new Uint8Array(64);
    #netCount = 0;
    #names = new Map<NodeName, number>();
    #fanout: number[][] = [];

    #components: DigitalComponent[] = [];
    #componentIndex = new Map<DigitalComponent, number>();

    // Dirty queue: reused array + in-queue dedupe flags.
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
        this.threshold = options.threshold ?? this.vdd / 2;
        this.hysteresis = options.hysteresis ?? 0.2;
        this.outputResistance = options.outputResistance ?? 50;
        this.inputConductance = options.inputConductance ?? 1e-9;
        this.#maxIterations = options.maxSettleIterations ?? 100000;
        // Net 0 = constant 0, net 1 = constant 1.
        this.newDigitalNet("0");
        this.newDigitalNet("1");
        this.#values[1] = 1;
    }

    // -- Nets ---------------------------------------------------------------

    /**
     * Allocate a new digital net (initially 0), optionally named; returns its
     * net id.
     */
    newDigitalNet(name?: NodeName): number {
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

    /**
     * Look upa named net (or create it if it doesn't exist yet). Returns its
     * id.
     */
    resolve(name: NodeName): number {
        // A number is already a net id (from resolve/addNet/output), not a
        // name to look up -- treating it as a name would mint a fresh net.
        if (typeof name === "number") return name;
        const existing = this.#names.get(name);
        return existing !== undefined ? existing : this.newDigitalNet(name);
    }

    /** Create an unnamed net with an initial value. */
    addNet(initial: number): number {
        const id = this.newDigitalNet();
        this.#values[id] = initial ? 1 : 0;
        return id;
    }

    /** Current value (0 or 1) of a net id. */
    read(net: number): 0 | 1 {
        return this.#values[net]! as 0 | 1;
    }

    /** Current value (0 or 1) of a named net (created if absent) or net id. */
    getNet(net: NodeName): 0 | 1 {
        return this.read(this.resolve(net));
    }

    /**
     * Set a net id to 0/1, enqueueing fanout if it changed. Component-facing;
     * does not settle (see setNet).
     */
    write(net: number, value: number): void {
        const v = value ? 1 : 0;
        if (this.#values[net] === v) return;
        this.#values[net] = v;
        const fanout = this.#fanout[net]!;
        for (let i = 0; i < fanout.length; i++) {
            this.#enqueueIndex(fanout[i]!);
        }
    }

    /**
     * Drive a net from outside (input pin, test stimulus). Enqueues fanout;
     * call settle() to propagate. Constants 0/1 ignore writes.
     */
    setNet(net: NodeName, value: number): void {
        const id = this.resolve(net);
        if (id <= 1) return;
        this.write(id, value);
    }

    // -- Components -----------------------------------------------------------

    /**
     * Add a component: attach it (resolve nets, allocate outputs), register its
     * watched inputs in the fanout lists, and enqueue it for evaluation.
     * Returns the component, so output nets can be read off it.
     */
    add<T extends DigitalComponent>(component: T): T {
        const index = this.#components.length;
        this.#components.push(component);
        this.#componentIndex.set(component, index);
        if (index >= this.#inQueue.length) {
            const grown = new Uint8Array(this.#inQueue.length * 2);
            grown.set(this.#inQueue);
            this.#inQueue = grown;
        }
        component.attach(this);
        const inputs = component.inputs;
        for (let i = 0; i < inputs.length; i++) {
            this.#fanout[inputs[i]!]!.push(index);
        }
        this.#enqueueIndex(index);
        return component;
    }

    /** Enqueue a component for re-evaluation on the next settle(). */
    enqueue(component: DigitalComponent): void {
        const index = this.#componentIndex.get(component);
        if (index !== undefined) this.#enqueueIndex(index);
    }

    // -- AnalogComponent interface ------------------------------------------

    /** @internal Analog nodes touched by boundary cells. */
    getSimNodes(): NodeName[] {
        const nodes: NodeName[] = [];
        for (let i = 0; i < this.#components.length; i++) {
            const analogNodes = this.#components[i]!.analogNodes();
            for (let j = 0; j < analogNodes.length; j++) {
                nodes.push(analogNodes[j]!);
            }
        }
        return nodes;
    }

    /** @internal Stamp boundary cells into the analog MNA matrix. */
    stamp(ctx: StampContext): void {
        for (let i = 0; i < this.#components.length; i++) {
            this.#components[i]!.stamp(ctx, this);
        }
    }

    /**
     * @internal Sample boundary inputs from the solved analog voltages, then
     * settle the digital side.
     */
    updateState(voltage: (node: NodeName) => number): void {
        // Sample inputs from the just-solved analog voltages, then settle.
        for (let i = 0; i < this.#components.length; i++) {
            this.#components[i]!.sample(voltage, this);
        }
        this.settle();
    }

    // -- Settle ---------------------------------------------------------------

    #enqueueIndex(index: number): void {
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

    /**
     * Propagate all pending net changes until stable. Returns false if the
     * iteration cap was hit (oscillating logic). Delayed gates tick once per
     * settle() call.
     */
    settle(): boolean {
        if (this.#settling) return !this.combinationalLoopDetected;
        this.#settling = true;
        for (let i = 0; i < this.#components.length; i++) {
            this.#components[i]!.tick(this);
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
            this.#components[index]!.update(this);
        }
        this.#queueHead = 0;
        this.#queueTail = 0;
        this.combinationalLoopDetected = false;
        this.#settling = false;
        return true;
    }
}
