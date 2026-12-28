import { abs, max } from "lib0/math";
import type { RadiansPerSecond } from "../../angle";
import { Joint } from "../../physics/joints/Joint";
import { NodeName, StampContext } from "../AnalogCircuit";
import type { AnalogCircuitPlugin } from "../AnalogCircuitPlugin";
import { Parasitics } from "../AnalogComponent";
import { TwoTerminal } from "./TwoTerminal";

/**
 * DC motor on a joint (revolute for a wheel/hinge, the joint's relative angular
 * velocity is the shaft speed; or prismatic for a voice coil): winding
 * resistance plus back-EMF ke * omegaRel electrically, torque or force kt *
 * current applied equal-and- opposite to the joint's two bodies after each
 * circuit step. Run the circuit via {@link AnalogCircuitPlugin} so torque lands
 * before the physics velocity solver. Does not simulate cogging or torque
 * ripple due to a commutator or iron rotor.
 */
export class DCMotor<T> extends TwoTerminal {
    constructor(
        a: NodeName,
        b: NodeName,
        /**
         * Joint whose two bodies the motor drives; undefined means electrical
         * behavior only.
         */
        public joint: Joint<T> | undefined,
        /** Winding resistance, ohms. @default 5 */
        public windingR = 5,
        /** Torque constant */
        public kT = 0.1,
        /** Back-EMF constant */
        public kE = 0.1,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { esr: 0.01, esl: 1e-3, ...parasitics });
    }
    #omegaRel() {
        return this.joint ? this.joint.bodyB.omega - this.joint.bodyA.omega : 0;
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        const g = 1 / max(this.windingR, 1e-12);
        ctx.conductance(a, b, g);
        ctx.currentSource(a, b, -this.kE * this.#omegaRel() * g);
    }
    protected updateIdealState(
        voltage: (n: NodeName) => number,
        dt: number,
        a: NodeName,
        b: NodeName,
    ) {
        this.current =
            (voltage(a) - voltage(b) - this.kE * this.#omegaRel()) /
            max(this.windingR, 1e-12);
        // Below 1e-6 A the torque is negligible; applying it anyway would
        // keep waking sleeping bodies via the omega change.
        if (this.joint && abs(this.current) > 1e-6) {
            const impulse = this.torque * dt;
            const { bodyA, bodyB } = this.joint;
            bodyB.omega = (bodyB.omega +
                impulse * bodyB.invInertia) as RadiansPerSecond;
            bodyA.omega = (bodyA.omega -
                impulse * bodyA.invInertia) as RadiansPerSecond;
        }
    }
    /** Torque the motor is currently producing. */
    get torque() {
        return this.kT * this.current;
    }
}
