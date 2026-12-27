import { abs, max, round } from "lib0/math";
import { Body } from "../physics/Body";
import { World, WorldPlugin } from "../physics/World";
import { Circuit, NodeName } from "./Circuit";
import { DCMotor } from "./components/DCMotor";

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
    /**
     * Bodies whose motors are in the same connected subcircuit (components
     * linked by shared nodes, transitively) form one physics island: they sleep
     * and wake together. A motor carrying current keeps its island awake, so a
     * driven motor never sleeps under power; an unpowered circuit lets its
     * island sleep normally.
     */
    islandLinks(
        _world: World<T>,
        union: (a: Body<T>, b: Body<T>) => void,
        keepAwake: (body: Body<T>) => void,
    ) {
        const components = this.circuit.components;
        // Union-find over components, linked by shared node names.
        const parent: number[] = [];
        for (let i = 0; i < components.length; i++) parent.push(i);
        const find = (i: number): number => {
            while (parent[i] !== i) {
                parent[i] = parent[parent[i]!]!;
                i = parent[i]!;
            }
            return i;
        };
        const nodeOwner = new Map<NodeName, number>();
        for (let i = 0; i < components.length; i++) {
            const nodes = components[i]!.getSimNodes();
            for (let j = 0; j < nodes.length; j++) {
                const owner = nodeOwner.get(nodes[j]!);
                if (owner === undefined) {
                    nodeOwner.set(nodes[j]!, i);
                } else {
                    const ra = find(i);
                    const rb = find(owner);
                    if (ra !== rb) parent[ra] = rb;
                }
            }
        }
        // Union bodies of motors sharing a subcircuit root; first motor
        // per root is the anchor the rest union against.
        const anchor = new Map<number, Body<T>>();
        for (let i = 0; i < components.length; i++) {
            const component = components[i]!;
            if (!(component instanceof DCMotor) || !component.joint) continue;
            const joint = component.joint;
            union(joint.bodyA, joint.bodyB);
            const root = find(i);
            const first = anchor.get(root);
            if (first) union(first, joint.bodyA);
            else anchor.set(root, joint.bodyA);
            if (abs(component.current) > 1e-6) {
                keepAwake(joint.bodyA);
                keepAwake(joint.bodyB);
            }
        }
    }
}
