import { NodeName, StampContext } from "./AnalogCircuit";

/**
 * Base class for analog components: terminal nodes, an MNA stamp, and
 * post-solve state update.
 */
export abstract class AnalogComponent {
    /** Parasitic series resistance (ohms). Regularizes loops/shorts. */
    seriesResistance = 0;
    /** Parasitic parallel leakage conductance (mhos). */
    parallelConductance = 0;
    /** Current through the component from its first terminal, after a step. */
    current = 0;
    /** All nodes this component touches, including internal parasitic nodes. */
    abstract getSimNodes(): NodeName[];
    /** @internal Stamp into the MNA matrix. */
    abstract stamp(ctx: StampContext): void;
    /** @internal Advance internal state after a successful solve. */
    updateState(
        _voltage: (node: NodeName) => number,
        _dt: number,
        _branchCurrent?: number,
    ): void {}
    /** @internal Newton hook: current node voltages before re-stamping. */
    prepareIteration(
        _voltage: (node: NodeName) => number,
        _branchCurrent?: number,
    ): void {}
    /** @internal Called when removed from a circuit; unregister hooks. */
    onRemove(): void {}
    /** @internal Row for internal voltage source */
    get row() {
        return -1;
    }
}

/**
 * Parasitic elements every real component has, modeled explicitly: ESR
 * (equivalent series resistance), ESL (equivalent series inductance), EPC
 * (equivalent parallel capacitance), plus parallel leakage. These are also the
 * simulator's damping/regularization mechanism: a capacitor that gets a
 * low-impedance voltage source step change rings through its ESL and dissipates
 * in its ESR instead of trapezoidal ringing forever, and loops/shorts solve
 * finite.
 */
export interface Parasitics {
    /** Equivalent series resistance, ohms. */
    esr?: number;
    /** Equivalent series inductance, henries. */
    esl?: number;
    /** Equivalent parallel capacitance, farads. */
    epc?: number;
    /** Parallel leakage conductance, mhos. */
    leakage?: number;
}
