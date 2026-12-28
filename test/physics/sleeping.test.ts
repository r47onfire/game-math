import { expect, test } from "bun:test";
import { BVHTree } from "../../src/geometry/broadphase";
import { Rect } from "../../src/geometry/shape";
import { Vec2 } from "../../src/linearAlgebra";
import { Body, DistanceJoint, World } from "../../src/physics";

const makeWorld = (opts: object = {}) => {
    const world = new World<any>({
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
        ...opts,
    });
    world.addBody(
        new Body(new Rect(new Vec2(-500, -25), new Vec2(1000, 50)), {
            isStatic: true,
            pos: new Vec2(0, 525),
        }),
    );
    return world;
};
const box = (world: World<any>, x: number, y: number) =>
    world.addBody(
        new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
            pos: new Vec2(x, y),
        }),
    );
const step = (world: World<any>, seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 50); i++) world.step(1 / 50);
};

test("resting stack sleeps, positions frozen, velocities zero", () => {
    const world = makeWorld();
    const a = box(world, 0, 475);
    const b = box(world, 0, 425);
    step(world, 3);
    expect(a.isSleeping).toBeTrue();
    expect(b.isSleeping).toBeTrue();
    const y = b.pos.y;
    step(world, 1);
    expect(b.pos.y).toBe(y);
    expect(b.vel.x).toBe(0);
    expect(b.vel.y).toBe(0);
});

test("dropped box wakes sleeping stack and it reacts", () => {
    const world = makeWorld();
    const a = box(world, 0, 475);
    step(world, 3);
    expect(a.isSleeping).toBeTrue();
    const dropped = box(world, 0, 300);
    step(world, 1);
    expect(a.isSleeping).toBeFalse();
    expect(dropped.pos.y).toBeGreaterThan(400);
    expect(dropped.pos.y).toBeLessThan(440);
});

test("separate islands sleep independently", () => {
    const world = makeWorld();
    const resting = box(world, -200, 475);
    const falling = box(world, 200, 100);
    step(world, 1.5);
    expect(resting.isSleeping).toBeTrue();
    // falling box landed and may sleep later; check it moved meanwhile
    expect(falling.pos.y).toBeGreaterThan(400);
});

test("joint-connected bodies sleep and wake together", () => {
    const world = makeWorld();
    const a = box(world, -100, 475);
    const b = box(world, 100, 475);
    world.addJoint(new DistanceJoint({ bodyA: a, bodyB: b, length: 200 }));
    step(world, 3);
    expect(a.isSleeping).toBeTrue();
    expect(b.isSleeping).toBeTrue();
    a.applyImpulse(new Vec2(0, -a.mass * 300));
    step(world, 0.1);
    expect(b.isSleeping).toBeFalse();
});

test("impulse wakes, allowSleep=false never sleeps", () => {
    const world = makeWorld();
    const a = box(world, 0, 475);
    step(world, 3);
    expect(a.isSleeping).toBeTrue();
    a.applyImpulse(new Vec2(0, -a.mass * 200));
    expect(a.isSleeping).toBeFalse();
    const world2 = makeWorld({ allowSleep: false });
    const b = box(world2, 0, 475);
    step(world2, 3);
    expect(b.isSleeping).toBeFalse();
});

test("no contact event spam across sleep/wake", () => {
    const world = makeWorld();
    let begins = 0;
    let ends = 0;
    world.on("contactbegin", () => begins++);
    world.on("contactend", () => ends++);
    const a = box(world, 0, 475);
    step(world, 3);
    expect(a.isSleeping).toBeTrue();
    a.wake();
    step(world, 2);
    expect(begins).toBe(1);
    expect(ends).toBe(0);
});

import {
    AnalogCircuit,
    AnalogCircuitPlugin,
    DCMotor,
    GROUND,
    Resistor,
    VoltageSource,
} from "../../src/circuits";
import { Circle } from "../../src/geometry/shape";
import { RevoluteJoint } from "../../src/physics";

test("body.wake() wakes the entire island, not separate islands", () => {
    const world = makeWorld();
    const a = box(world, 0, 475);
    const b = box(world, 0, 425);
    const separate = box(world, 300, 475);
    step(world, 3);
    expect(a.isSleeping && b.isSleeping && separate.isSleeping).toBeTrue();
    a.wake();
    expect(a.isSleeping).toBeFalse();
    expect(b.isSleeping).toBeFalse();
    expect(separate.isSleeping).toBeTrue();
});

// A resting box with a motor-driven wheel jointed to it, at position x.
const motorStack = (world: World<any>, x: number) => {
    const base = box(world, x, 475);
    const wheel = world.addBody(
        new Body(new Circle(new Vec2(0, 0), 25), {
            pos: new Vec2(x + 60, 475),
        }),
    );
    const joint = world.addJoint(
        new RevoluteJoint({
            bodyA: base,
            bodyB: wheel,
            anchor: new Vec2(x + 60, 475),
        }),
    );
    return { base, wheel, joint };
};

test("motors in same circuit: connection alone does not wake the inactive half", () => {
    const world = makeWorld();
    const s1 = motorStack(world, -200);
    const s2 = motorStack(world, 200);
    const c = new AnalogCircuit();
    c.add(new DCMotor("m1", GROUND, s1.joint));
    c.add(new DCMotor("m2", GROUND, s2.joint));
    c.add(new Resistor("m1", "m2", 1000));
    world.addPlugin(new AnalogCircuitPlugin(c));
    step(world, 3);
    expect(s1.base.isSleeping).toBeTrue();
    expect(s2.base.isSleeping).toBeTrue();
    s1.base.wake();
    expect(s1.wheel.isSleeping).toBeFalse();
    // Same circuit, but not driven and not mechanically linked: stays asleep.
    expect(s2.base.isSleeping).toBeTrue();
    expect(s2.wheel.isSleeping).toBeTrue();
});

test("motors in separate circuits: independent groups", () => {
    const world = makeWorld();
    const s1 = motorStack(world, -200);
    const s2 = motorStack(world, 200);
    const c1 = new AnalogCircuit();
    c1.add(new DCMotor("m", GROUND, s1.joint));
    c1.add(new Resistor("m", GROUND, 1000));
    const c2 = new AnalogCircuit();
    c2.add(new DCMotor("m", GROUND, s2.joint));
    c2.add(new Resistor("m", GROUND, 1000));
    world.addPlugin(new AnalogCircuitPlugin(c1));
    world.addPlugin(new AnalogCircuitPlugin(c2));
    step(world, 3);
    expect(s1.base.isSleeping && s2.base.isSleeping).toBeTrue();
    s1.base.wake();
    expect(s1.base.isSleeping).toBeFalse();
    expect(s2.base.isSleeping).toBeTrue();
});

test("driven motor keeps its group awake", () => {
    const world = makeWorld();
    const s = motorStack(world, 0);
    const c = new AnalogCircuit();
    c.add(new VoltageSource("v", GROUND, 12));
    c.add(new DCMotor("v", GROUND, s.joint));
    world.addPlugin(new AnalogCircuitPlugin(c));
    step(world, 3);
    expect(s.base.isSleeping).toBeFalse();
    expect(s.wheel.isSleeping).toBeFalse();
});
