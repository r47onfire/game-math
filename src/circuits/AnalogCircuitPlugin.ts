import { abs, max, round } from "lib0/math";
import { World, WorldPlugin } from "../physics/World";
import { AnalogCircuit } from "./AnalogCircuit";
import { DCMotor } from "./components/DCMotor";

/**
 * Runs a AnalogCircuit as a physics WorldPlugin: the circuit steps in preSolve
 * (after force integration, before the velocity solver), so electromechanical
 * components can read body state, solve, and apply torque/force impulses the
 * solver then integrates. Substep the circuit when its time constants are much
 * smaller than the physics dt.
 */
export class AnalogCircuitPlugin<T> implements WorldPlugin<T> {
    constructor(
        public circuit: AnalogCircuit,
        public substeps = 1,
    ) {}
    preSolve(_world: World<T>, dt: number) {
        const steps = max(1, round(this.substeps));
        const sub = dt / steps;
        for (let i = 0; i < steps; i++) this.circuit.step(sub);
        const components = this.circuit.components;
        for (let i = 0; i < components.length; i++) {
            const component = components[i]!;
            if (!(component instanceof DCMotor) || !component.joint) continue;
            if (abs(component.current) > 1e-6) {
                component.joint.bodyA.wake();
                component.joint.bodyB.wake();
            }
        }
    }
}
