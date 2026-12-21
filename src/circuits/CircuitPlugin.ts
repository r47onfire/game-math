import { max, round } from "lib0/math";
import { World, WorldPlugin } from "../physics/World";
import { Circuit } from "./Circuit";

/**
 * Runs a Circuit as a physics WorldPlugin: the circuit steps in preSolve (after
 * force integration, before the velocity solver), so electromechanical
 * components can read body state, solve, and apply torque/force impulses the
 * solver then integrates. Substep the circuit when its time constants are much
 * smaller than the physics dt.
 */
export class CircuitPlugin<T> implements WorldPlugin<T> {
    constructor(
        public circuit: Circuit,
        public substeps = 1,
    ) {}
    preSolve(_world: World<T>, dt: number) {
        const steps = max(1, round(this.substeps));
        const sub = dt / steps;
        for (let i = 0; i < steps; i++) this.circuit.step(sub);
    }
}
