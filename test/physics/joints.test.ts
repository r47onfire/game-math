import { expect, test } from "bun:test";
import { Radians, RadiansPerSecond } from "../../src/angle";
import { BVHTree } from "../../src/geometry/broadphase";
import { Circle, Rect } from "../../src/geometry/shape";
import { Vec2 } from "../../src/linearAlgebra";
import {
    Body,
    DistanceJoint,
    CoupledJoint,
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
        new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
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
            lowerAngle: -0.5 as Radians,
            upperAngle: 0.5 as Radians,
            enableMotor: true,
            motorSpeed: 2 as RadiansPerSecond,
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
        new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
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
        new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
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
    const hingeA = world.addJoint(
        new RevoluteJoint({
            bodyA: mount,
            bodyB: wheelA,
            anchor: new Vec2(-100, 0),
        }),
    );
    const hingeB = world.addJoint(
        new RevoluteJoint({
            bodyA: mount,
            bodyB: wheelB,
            anchor: new Vec2(100, 0),
        }),
    );
    world.addJoint(
        new CoupledJoint({ joints: [hingeA, hingeB], coefficients: [[1, 2]] }),
    );
    wheelA.omega = 2 as RadiansPerSecond;
    step(world, 1);
    expect(wheelB.omega).toBeCloseTo(-wheelA.omega / 2, 1);
    expect(hingeA.jointAngle + 2 * hingeB.jointAngle).toBeCloseTo(0, 1);
});

test("planetary: gear coupling is relative to the carrier", () => {
    const world = new World<unknown>({
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
        gravity: new Vec2(0, 0),
    });
    const ground = box(world, 0, 0, true);
    const carrier = box(world, 0, 0);
    const wheelA = box(world, -100, 0);
    const wheelB = box(world, 100, 0);
    world.addJoint(
        new RevoluteJoint({
            bodyA: ground,
            bodyB: carrier,
            anchor: new Vec2(0, 0),
        }),
    );
    const hingeA = world.addJoint(
        new RevoluteJoint({
            bodyA: carrier,
            bodyB: wheelA,
            anchor: new Vec2(-100, 0),
        }),
    );
    const hingeB = world.addJoint(
        new RevoluteJoint({
            bodyA: carrier,
            bodyB: wheelB,
            anchor: new Vec2(100, 0),
        }),
    );
    world.addJoint(
        new CoupledJoint({ joints: [hingeA, hingeB], coefficients: [[1, 1]] }),
    );
    // Carrier spins at 1 rad/s; wheel A spins at +1 relative to the
    // carrier, so meshing forces wheel B to -1 relative to the carrier:
    // B keeps fixed world orientation while being carried around.
    // World-angle coupling would get this wrong.
    carrier.omega = 1 as RadiansPerSecond;
    wheelA.omega = 2 as RadiansPerSecond;
    wheelB.omega = 0 as RadiansPerSecond;
    // Orbital velocity of the hinge points on the rotating carrier.
    wheelA.vel.y = -100;
    wheelB.vel.y = 100;
    step(world, 1);
    expect(carrier.theta).toBeCloseTo(1, 0);
    expect(hingeA.jointAngle).toBeCloseTo(1, 0);
    expect(hingeB.jointAngle).toBeCloseTo(-1, 0);
    expect(Math.abs(wheelB.theta)).toBeLessThan(0.2);
});

test("rack and pinion", () => {
    const world = makeWorld();
    const mount = box(world, 0, 0, true);
    const pinion = box(world, 0, 0);
    const rack = box(world, 0, 100);
    const hinge = world.addJoint(
        new RevoluteJoint({
            bodyA: mount,
            bodyB: pinion,
            anchor: new Vec2(0, 0),
        }),
    );
    const slider = world.addJoint(
        new PrismaticJoint({ bodyA: mount, bodyB: rack, axis: new Vec2(1, 0) }),
    );
    // angle + translation/25 constant: pinion circumference 25.
    world.addJoint(
        new CoupledJoint({ joints: [hinge, slider], coefficients: [[25, 1]] }),
    );
    pinion.omega = 1 as RadiansPerSecond;
    step(world, 1);
    expect(rack.vel.x).toBeCloseTo(-25 * pinion.omega, 0);
});

test("hydraulic: coupled sliders move opposite", () => {
    const world = makeWorld();
    const mount = box(world, 0, 0, true);
    const pistonA = box(world, -100, 0);
    const pistonB = box(world, 100, 0);
    const sliderA = world.addJoint(
        new PrismaticJoint({
            bodyA: mount,
            bodyB: pistonA,
            axis: new Vec2(0, 1),
        }),
    );
    const sliderB = world.addJoint(
        new PrismaticJoint({
            bodyA: mount,
            bodyB: pistonB,
            axis: new Vec2(0, 1),
        }),
    );
    world.addJoint(
        new CoupledJoint({
            joints: [sliderA, sliderB],
            coefficients: [[1, 1]],
        }),
    );
    pistonA.vel.y = -100;
    step(world, 0.5);
    // translationA + translationB constant: B rises as A is pushed up...
    // (velocities opposite in sign, sum of translations conserved)
    expect(sliderA.jointTranslation + sliderB.jointTranslation).toBeCloseTo(
        0,
        0,
    );
    expect(Math.sign(pistonB.vel.y)).toBe(-Math.sign(pistonA.vel.y));
});

test("pulley: heavier side pulls lighter side up", () => {
    const world = makeWorld();
    const mount = box(world, 0, 0, true);
    const light = box(world, -100, 200);
    const heavy = box(world, 100, 200);
    heavy.density = 4;
    const ropeA = world.addJoint(
        new RopeJoint({
            bodyA: mount,
            bodyB: light,
            anchorA: new Vec2(-100, 0),
            maxLength: 10000,
        }),
    );
    const ropeB = world.addJoint(
        new RopeJoint({
            bodyA: mount,
            bodyB: heavy,
            anchorA: new Vec2(100, 0),
            maxLength: 10000,
        }),
    );
    world.addJoint(
        new CoupledJoint({
            joints: [ropeA, ropeB],
            coefficients: [[1, 1]],
            oneSided: true,
        }),
    );
    step(world, 0.5);
    expect(light.pos.y).toBeLessThan(190);
    expect(heavy.pos.y).toBeGreaterThan(210);
    expect(light.pos.y + heavy.pos.y).toBeCloseTo(400, 0);
});

test("removing a coupled joint's body or referenced joint removes the coupling", () => {
    const setup = () => {
        const world = new World<unknown>({
            dynamicBroadphase: new BVHTree(),
            staticBroadphase: new BVHTree(),
            gravity: new Vec2(0, 0),
        });
        const mount = box(world, 0, 0, true);
        const wheelA = box(world, -100, 0);
        const wheelB = box(world, 100, 0);
        const hingeA = world.addJoint(
            new RevoluteJoint({
                bodyA: mount,
                bodyB: wheelA,
                anchor: new Vec2(-100, 0),
            }),
        );
        const hingeB = world.addJoint(
            new RevoluteJoint({
                bodyA: mount,
                bodyB: wheelB,
                anchor: new Vec2(100, 0),
            }),
        );
        const coupled = world.addJoint(
            new CoupledJoint({
                joints: [hingeA, hingeB],
                coefficients: [[1, 2]],
            }),
        );
        return { world, wheelA, wheelB, hingeB, coupled };
    };

    // wheelB is only bodyC of the coupled joint; it must still cascade.
    {
        const { world, wheelA, wheelB, coupled } = setup();
        world.removeBody(wheelB);
        expect(world.joints).not.toContain(coupled);
        wheelA.omega = 2 as RadiansPerSecond;
        step(world, 1);
        expect(wheelA.omega).toBeCloseTo(2, 5);
        expect(wheelB.theta).toBe(0 as Radians);
        expect(wheelB.omega).toBe(0 as RadiansPerSecond);
    }
    // Removing a referenced hinge removes the coupling with it.
    {
        const { world, wheelA, wheelB, hingeB, coupled } = setup();
        world.removeJoint(hingeB);
        expect(world.joints).not.toContain(coupled);
        wheelA.omega = 2 as RadiansPerSecond;
        step(world, 1);
        expect(wheelA.omega).toBeCloseTo(2, 5);
        expect(wheelB.omega).toBe(0 as RadiansPerSecond);
    }
});

test("coupled distance joints use their lengths; weld has no coordinate", () => {
    const world = makeWorld();
    const mount = box(world, 0, 0, true);
    const a = box(world, 100, 0);
    const b = box(world, -100, 0);
    const dA = world.addJoint(new DistanceJoint({ bodyA: mount, bodyB: a }));
    const dB = world.addJoint(new DistanceJoint({ bodyA: mount, bodyB: b }));
    const coupled = new CoupledJoint({
        joints: [dA, dB],
        coefficients: [[1, 1]],
    });
    expect(coupled.constant).toBeCloseTo(200, 5);

    const weld = new WeldJoint({ bodyA: mount, bodyB: a });
    expect(
        () => new CoupledJoint({ joints: [weld, dA], coefficients: [[1, 1]] }),
    ).toThrow("no scalar coordinate");
});

test("hydraulic tee: three prismatics, one [1,1,1] row, 2DOF", () => {
    const world = makeWorld();
    const mount = box(world, 0, -200, true);
    const pistons = [box(world, -100, 0), box(world, 0, 0), box(world, 100, 0)];
    const joints = pistons.map((p) =>
        world.addJoint(
            new PrismaticJoint({
                bodyA: mount,
                bodyB: p,
                anchorA: new Vec2(p.pos.x, 0),
                axis: new Vec2(0, 1),
            }),
        ),
    );
    world.addJoint(new CoupledJoint({ joints, coefficients: [[1, 1, 1]] }));
    pistons[0]!.vel.y = 100;
    step(world, 0.5);
    const sum = pistons[0]!.pos.y + pistons[1]!.pos.y + pistons[2]!.pos.y;
    expect(Math.abs(sum)).toBeLessThan(5);
    // 2DOF: pushing one down lifts the other two (shared), not just one.
    expect(pistons[1]!.pos.y).toBeLessThan(-1);
    expect(pistons[2]!.pos.y).toBeLessThan(-1);
});
