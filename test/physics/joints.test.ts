import { expect, test } from "bun:test";
import { BVHTree } from "../../src/geometry/broadphase";
import { Circle, Rect } from "../../src/geometry/shape";
import { Vec2 } from "../../src/linearAlgebra";
import {
    Body,
    DistanceJoint,
    GearJoint,
    PulleyJoint,
    PrismaticJoint,
    RevoluteJoint,
    RopeJoint,
    WeldJoint,
    World,
} from "../../src/physics";

const fixedDt = 1 / 50;
const makeWorld = () =>
    new World<unknown>({
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
    });
const step = (world: World<unknown>, seconds: number) => {
    const steps = Math.round(seconds / fixedDt);
    for (let i = 0; i < steps; i++) world.step(fixedDt);
};
const box = (world: World<unknown>, x: number, y: number, isStatic = false) =>
    world.addBody(
        new Body(new Rect(new Vec2(-25, -25), 50, 50), {
            pos: new Vec2(x, y),
            isStatic,
        }),
    );

test("revolute pendulum swings and stays attached", () => {
    const world = makeWorld();
    const anchor = box(world, 0, 0, true);
    const bob = box(world, 100, 0);
    world.addJoint(
        new RevoluteJoint({
            bodyA: anchor,
            bodyB: bob,
            anchor: new Vec2(0, 0),
        }),
    );
    step(world, 2);
    const dist = Math.sqrt(bob.pos.x ** 2 + bob.pos.y ** 2);
    expect(dist).toBeCloseTo(100, -0.5);
    // Swung down below the anchor.
    expect(bob.pos.y).toBeGreaterThan(50);
});

test("distance joint rod keeps length", () => {
    const world = makeWorld();
    const anchor = box(world, 0, 0, true);
    const bob = box(world, 100, 0);
    world.addJoint(new DistanceJoint({ bodyA: anchor, bodyB: bob }));
    step(world, 2);
    const dist = Math.sqrt(bob.pos.x ** 2 + bob.pos.y ** 2);
    expect(dist).toBeCloseTo(100, -0.5);
});

test("distance spring stretches under gravity and settles", () => {
    const world = makeWorld();
    const anchor = box(world, 0, 0, true);
    const bob = box(world, 0, 100);
    world.addJoint(
        new DistanceJoint({
            bodyA: anchor,
            bodyB: bob,
            frequency: 2,
            dampingRatio: 0.7,
        }),
    );
    step(world, 3);
    expect(bob.pos.y).toBeGreaterThan(100);
    expect(Math.abs(bob.vel.y)).toBeLessThan(20);
});

test("rope only pulls when taut", () => {
    const world = makeWorld();
    const anchor = box(world, 0, 0, true);
    const bob = box(world, 0, 50);
    world.addJoint(
        new RopeJoint({ bodyA: anchor, bodyB: bob, maxLength: 100 }),
    );
    step(world, 0.2);
    // Still falling freely, rope slack.
    expect(bob.pos.y).toBeGreaterThan(55);
    expect(bob.pos.y).toBeLessThan(100);
    step(world, 2);
    const dist = Math.sqrt(bob.pos.x ** 2 + bob.pos.y ** 2);
    expect(dist).toBeLessThan(110);
});

test("prismatic slider moves along axis only, limit stops it", () => {
    const world = makeWorld();
    const rail = box(world, 0, 0, true);
    const cart = box(world, 0, 0);
    cart.vel.x = 200;
    world.addJoint(
        new PrismaticJoint({
            bodyA: rail,
            bodyB: cart,
            axis: new Vec2(1, 0),
            enableLimit: true,
            lowerTranslation: -50,
            upperTranslation: 150,
        }),
    );
    step(world, 2);
    expect(cart.pos.x).toBeCloseTo(150, -0.5);
    expect(Math.abs(cart.pos.y)).toBeLessThan(2);
    expect(Math.abs(cart.theta)).toBeLessThan(0.05);
});

test("weld keeps bodies rigidly together", () => {
    const world = makeWorld();
    const a = box(world, 0, 0);
    const b = box(world, 50, 0);
    world.addJoint(
        new WeldJoint({
            bodyA: a,
            bodyB: b,
            anchorA: new Vec2(25, 0),
            anchorB: new Vec2(-25, 0),
        }),
    );
    step(world, 2);
    const dx = b.pos.x - a.pos.x;
    const dy = b.pos.y - a.pos.y;
    expect(Math.sqrt(dx * dx + dy * dy)).toBeCloseTo(50, -0.5);
    expect(Math.abs(b.theta - a.theta)).toBeLessThan(0.05);
});

test("revolute limit and motor", () => {
    const world = makeWorld();
    const anchor = box(world, 0, 0, true);
    const arm = world.addBody(
        new Body(new Circle(new Vec2(), 10), { pos: new Vec2(100, 0) }),
    );
    const joint = world.addJoint(
        new RevoluteJoint({
            bodyA: anchor,
            bodyB: arm,
            anchor: new Vec2(0, 0),
            enableLimit: true,
            lowerAngle: -0.5,
            upperAngle: 0.5,
            enableMotor: true,
            motorSpeed: 2,
            maxMotorTorque: 1e9,
        }),
    );
    step(world, 2);
    expect(joint.jointAngle).toBeCloseTo(0.45, -0.8);
});

test("jointed bodies do not collide by default", () => {
    const world = makeWorld();
    let began = 0;
    world.on("contactbegin", () => began++);
    const a = box(world, 0, 0, true);
    const b = box(world, 10, 0);
    world.addJoint(new WeldJoint({ bodyA: a, bodyB: b }));
    step(world, 0.5);
    expect(began).toBe(0);
});

test("weld and prismatic hold fixedRotation bodies", () => {
    // The angle row has zero effective mass when neither body can rotate;
    // it must not make the grouped solve singular and drop the point rows.
    const world = makeWorld();
    const anchor = box(world, 0, 0, true);
    const welded = world.addBody(
        new Body(new Rect(new Vec2(-25, -25), 50, 50), {
            pos: new Vec2(100, 0),
            fixedRotation: true,
        }),
    );
    world.addJoint(
        new WeldJoint({
            bodyA: anchor,
            bodyB: welded,
            anchorA: new Vec2(100, 0),
        }),
    );
    const slider = world.addBody(
        new Body(new Rect(new Vec2(-25, -25), 50, 50), {
            pos: new Vec2(0, 200),
            fixedRotation: true,
        }),
    );
    world.addJoint(
        new PrismaticJoint({
            bodyA: anchor,
            bodyB: slider,
            anchorA: new Vec2(0, 200),
            axis: new Vec2(1, 0),
        }),
    );
    step(world, 2);
    expect(welded.pos.x).toBeCloseTo(100, 0);
    expect(welded.pos.y).toBeCloseTo(0, 0);
    expect(slider.pos.y).toBeCloseTo(200, 0);
});

test("addMotor handle drives and can be retargeted", () => {
    const world = makeWorld();
    const anchor = box(world, 0, 0, true);
    const arm = box(world, 100, 0);
    const joint = world.addJoint(
        new RevoluteJoint({
            bodyA: anchor,
            bodyB: arm,
            anchor: new Vec2(0, 0),
        }),
    );
    const motor = joint.addMotor();
    motor.value = 1;
    motor.maxImpulse = 1e9;
    step(world, 0.5);
    expect(arm.omega).toBeGreaterThan(0.5);
    motor.enabled = false;
    const omegaBefore = arm.omega;
    step(world, 0.5);
    expect(Math.abs(arm.omega - omegaBefore)).toBeGreaterThan(0.1);
});

test("gear couples two hinged wheels at ratio", () => {
    const world = makeWorld();
    const mount = box(world, 0, 0, true);
    const wheelA = box(world, -100, 0);
    const wheelB = box(world, 100, 0);
    world.addJoint(
        new RevoluteJoint({
            bodyA: mount,
            bodyB: wheelA,
            anchor: new Vec2(-100, 0),
        }),
    );
    world.addJoint(
        new RevoluteJoint({
            bodyA: mount,
            bodyB: wheelB,
            anchor: new Vec2(100, 0),
        }),
    );
    world.addJoint(new GearJoint({ bodyA: wheelA, bodyB: wheelB, ratio: -2 }));
    wheelA.omega = 2;
    step(world, 1);
    // thetaA - 2*thetaB constant; B counter-rotates at half speed.
    expect(wheelB.omega).toBeCloseTo(wheelA.omega / 2, 1);
    expect(wheelA.theta - 2 * wheelB.theta).toBeCloseTo(0, 1);
});

test("gear rack and pinion", () => {
    const world = makeWorld();
    const mount = box(world, 0, 0, true);
    const pinion = box(world, 0, 0);
    const rack = box(world, 0, 100);
    world.addJoint(
        new RevoluteJoint({
            bodyA: mount,
            bodyB: pinion,
            anchor: new Vec2(0, 0),
        }),
    );
    world.addJoint(
        new PrismaticJoint({
            bodyA: mount,
            bodyB: rack,
            axis: new Vec2(1, 0),
        }),
    );
    // theta + x/25 constant: pinion radius 25.
    world.addJoint(
        new GearJoint({
            bodyA: pinion,
            bodyB: rack,
            ratio: 1 / 25,
            axisB: new Vec2(1, 0),
        }),
    );
    pinion.omega = 1;
    step(world, 1);
    expect(rack.vel.x).toBeCloseTo(-25 * pinion.omega, 0);
});

test("pulley: heavier side pulls lighter side up", () => {
    const world = makeWorld();
    const light = box(world, -100, 200);
    const heavy = box(world, 100, 200);
    heavy.material = { ...heavy.material, density: heavy.material.density * 4 };
    world.addJoint(
        new PulleyJoint({
            bodyA: light,
            bodyB: heavy,
            groundAnchorA: new Vec2(-100, 0),
            groundAnchorB: new Vec2(100, 0),
        }),
    );
    step(world, 0.5);
    expect(light.pos.y).toBeLessThan(190);
    expect(heavy.pos.y).toBeGreaterThan(210);
    // Rope length conserved.
    expect(light.pos.y + heavy.pos.y).toBeCloseTo(400, 0);
});
