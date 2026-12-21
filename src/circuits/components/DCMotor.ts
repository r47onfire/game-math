import { max } from "lib0/math";
import { Joint } from "../../physics/joints/Joint";
import { NodeName, StampContext } from "../Circuit";
import { Parasitics } from "../Component";
import { TwoTerminal } from "./TwoTerminal";
import type { CircuitPlugin } from "../CircuitPlugin";

/**
 * DC motor on a joint (revolute for a wheel/hinge, the joint's relative angular
 * velocity is the shaft speed; or prismatic for a voice coil): winding
 * resistance plus back-EMF ke * omegaRel electrically, torque or force kt *
 * current applied equal-and- opposite to the joint's two bodies after each
 * circuit step. Run the circuit via {@link CircuitPlugin} so torque lands before
 * the physics velocity solver. Does not simulate cogging or torque ripple due
 * to a commutator or iron rotor.
 */
export class DCMotor<T> extends TwoTerminal {
    constructor(
        a: NodeName,
        b: NodeName,
        public joint: Joint<T> | undefined,
        public windingResistance = 5,
        public torqueConstant = 0.1,
        public backEmfConstant = 0.1,
        parasitics: Parasitics = {},
    ) {
        super(a, b, { esr: 0.01, esl: 1e-3, ...parasitics });
    }
    #omegaRel() {
        return this.joint ? this.joint.bodyB.omega - this.joint.bodyA.omega : 0;
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        const g = 1 / max(this.windingResistance, 1e-12);
        ctx.conductance(a, b, g);
        ctx.currentSource(a, b, -this.backEmfConstant * this.#omegaRel() * g);
    }
    protected updateIdealState(
        voltage: (n: NodeName) => number,
        dt: number,
        a: NodeName,
        b: NodeName,
    ) {
        this.current =
            (voltage(a) -
                voltage(b) -
                this.backEmfConstant * this.#omegaRel()) /
            max(this.windingResistance, 1e-12);
        if (this.joint) {
            const impulse = this.torqueConstant * this.current * dt;
            this.joint.bodyB.omega += impulse * this.joint.bodyB.invInertia;
            this.joint.bodyA.omega -= impulse * this.joint.bodyA.invInertia;
        }
    }
    /** Torque the motor is currently producing. */
    get torque() {
        return this.torqueConstant * this.current;
    }
}
