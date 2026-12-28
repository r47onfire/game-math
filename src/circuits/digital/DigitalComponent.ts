import { NodeName, StampContext } from "../AnalogCircuit";
import type { DigitalCircuit } from "../DigitalCircuit";

/**
 * One digital element inside a DigitalCircuit, mirroring AnalogComponent on the
 * analog side. Subclasses declare the nets they watch (`inputs`, resolved at
 * attach time) and how they evaluate; the circuit owns net storage and the
 * dirty queue, and calls evaluate() when a watched net changes.
 *
 * User components work the same way: subclass, set `inputs` in the constructor
 * (or in attach(), after allocating an output), read/write nets through the
 * context in evaluate().
 */
export abstract class DigitalComponent {
    /** Watched net ids; changes enqueue this component. Set by attach(). */
    inputs: Int32Array = new Int32Array(0);
    /** Primary output net id, -1 until attach() allocates or resolves it. */
    output = -1;

    /**
     * Called once when added to a circuit: resolve net references, allocate
     * outputs, record initial state. Override to customize; call super first in
     * case the base behavior (none) ever grows.
     */
    attach(_circuit: DigitalCircuit): void {}

    /** Recompute outputs from inputs. Called from the dirty queue. */
    abstract update(circuit: DigitalCircuit): void;

    /** Called once per settle() before propagation (delay ticks). */
    tick(_circuit: DigitalCircuit): void {}

    // -- Analog boundary hooks (IBUF/OBUF/IOBUF); no-ops for pure logic. --

    /** Analog nodes this component touches. */
    analogNodes(): NodeName[] {
        return [];
    }

    /** Stamp into the analog MNA matrix. */
    stamp(_ctx: StampContext, _digital: DigitalCircuit): void {}

    /** Sample analog voltages after a solve. */
    sample(
        _voltage: (node: NodeName) => number,
        _digital: DigitalCircuit,
    ): void {}
}
