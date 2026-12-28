import { expect, test } from "bun:test";
import { RadiansPerSecond } from "../../src/angle";
import { BVHTree } from "../../src/geometry/broadphase";
import { collideToManifold } from "../../src/geometry/narrowphase";
import { Circle, Rect } from "../../src/geometry/shape";
import { Vec2 } from "../../src/linearAlgebra";
import {
    AreaEffector,
    Body,
    BodyOptions,
    BuoyancyEffector,
    PlatformEffector,
    PointEffector,
    SurfaceEffector,
    World,
} from "../../src/physics";

const dt = 1 / 50;
const makeWorld = (gravity = new Vec2(0, 980)) =>
    new World<unknown>({
        gravity,
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
    });
const step = (world: World<unknown>, seconds: number) => {
    for (let i = 0; i < Math.round(seconds / dt); i++) world.step(dt);
};
/** Body with a centered rect shape. */
const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    options: BodyOptions = {},
) =>
    new Body<unknown>(new Rect(new Vec2(-w / 2, -h / 2), new Vec2(w, h)), {
        pos: new Vec2(x, y),
        ...options,
    });

test("conveyor belt host is solid and carries a resting box", () => {
    const world = makeWorld();
    const belt = box(200, 200, 400, 20, { isStatic: true, friction: 0 });
    new SurfaceEffector(belt, { speed: 100 }).attach(world);
    const crate = world.addBody(box(100, 170, 40, 40, { density: 1 }));
    step(world, 2);
    // Carried along, still resting on the belt top (y=190, center 170),
    // moving at belt speed -- not sunk in, not spun up past it.
    expect(crate.pos.x).toBeGreaterThan(200);
    expect(crate.pos.y).toBeGreaterThan(165);
    expect(crate.pos.y).toBeLessThan(175);
    expect(crate.vel.x).toBeGreaterThan(80);
    expect(crate.vel.x).toBeLessThan(120);
    expect(Math.abs(crate.omega)).toBeLessThan(1);
});

test("reversed belt on a free host drives it like tank treads", () => {
    const world = makeWorld();
    world.addBody(box(0, 210, 2000, 20, { isStatic: true })); // ground, top 200
    const vehicle = box(0, 185, 120, 30, { density: 1 });
    new SurfaceEffector(vehicle, { speed: -150 }).attach(world);
    step(world, 2);
    // Reaction against the static ground drives the vehicle in -x, staying
    // on the ground.
    expect(vehicle.pos.x).toBeLessThan(-50);
    expect(vehicle.pos.y).toBeCloseTo(185, -1);
});

test("area effector force and exponential drag", () => {
    const world = makeWorld(new Vec2(0, 0));
    const host = box(0, 0, 400, 400, { isStatic: true, sensor: true });
    const wind = new AreaEffector(host, {
        force: new Vec2(1600, 0),
        drag: 0,
    }).attach(world);
    const body = world.addBody(box(0, 0, 40, 40, { density: 0.01 }));
    step(world, 1);
    expect(body.vel.x).toBeGreaterThan(50); // 1600/16 = 100 px/s^2

    // Drag alone: decays exponentially toward host velocity, never past it.
    wind.force.x = 0;
    wind.drag = 3;
    body.vel.x = 100;
    body.vel.y = 0;
    step(world, 1);
    expect(body.vel.x).toBeGreaterThan(0);
    expect(body.vel.x).toBeLessThan(10); // 100 * exp(-3) ~= 5
});

test("area effector skips sensors unless opted in, angular drag respects fixedRotation", () => {
    const world = makeWorld(new Vec2(0, 0));
    const host = box(0, 0, 400, 400, { isStatic: true, sensor: true });
    const area = new AreaEffector(host, {
        force: new Vec2(1600, 0),
        angularDrag: 5,
    }).attach(world);
    const sensor = world.addBody(
        box(0, 0, 40, 40, { density: 0.01, sensor: true }),
    );
    const fixed = world.addBody(
        box(50, 0, 40, 40, {
            density: 0.01,
            fixedRotation: true,
            angularVelocity: 5 as RadiansPerSecond,
        }),
    );
    const free = world.addBody(
        box(-50, 0, 40, 40, {
            density: 0.01,
            angularVelocity: 5 as RadiansPerSecond,
        }),
    );
    step(world, 1);
    expect(sensor.vel.x).toBe(0);
    expect(fixed.omega).toBe(5 as RadiansPerSecond);
    expect(free.omega).toBeLessThan(0.5);
    area.affectSensors = true;
    step(world, 0.5);
    expect(sensor.vel.x).toBeGreaterThan(10);
});

test("point effector pulls toward host center, capped near center", () => {
    const world = makeWorld(new Vec2(0, 0));
    const host = box(0, 0, 600, 600, { isStatic: true, sensor: true });
    new PointEffector(host, {
        forceMagnitude: 100000,
        forceMode: "inverseSquared",
    }).attach(world);
    const body = world.addBody(box(200, 0, 40, 40, { density: 0.01 }));
    step(world, 0.5);
    expect(body.pos.x).toBeLessThan(200); // pulled in
    // Near the center the inverse-square force is capped at the magnitude:
    // acceleration <= 100000/16, so a few steps cannot produce absurd speed.
    body.pos.x = 5;
    body.pos.y = 0;
    body.vel.x = 0;
    body.vel.y = 0;
    step(world, 0.1);
    expect(Math.abs(body.vel.x)).toBeLessThan(1000);
    expect(Number.isFinite(body.vel.x)).toBe(true);
});

test("buoyancy floats a half-density box at half submersion", () => {
    const world = makeWorld();
    // Water region x in [0,400], surface at y=200, depth to 400.
    const host = box(200, 300, 400, 200, { isStatic: true, sensor: true });
    new BuoyancyEffector(host, { density: 1, drag: 2 }).attach(world);
    const body = world.addBody(box(200, 180, 80, 80, { density: 0.5 }));
    step(world, 4);
    // Half submerged: center at the surface level.
    expect(body.pos.y).toBeGreaterThan(190);
    expect(body.pos.y).toBeLessThan(210);
    expect(Math.abs(body.vel.y)).toBeLessThan(20);
});

test("buoyancy drag is stable for a very light submerged body", () => {
    const world = makeWorld();
    const host = box(200, 300, 400, 200, { isStatic: true, sensor: true });
    new BuoyancyEffector(host, { density: 1 }).attach(world);
    const body = world.addBody(box(200, 300, 80, 80, { density: 0.01 }));
    let maxSpeed = 0;
    for (let i = 0; i < 500; i++) {
        world.step(dt);
        maxSpeed = Math.max(maxSpeed, Math.abs(body.vel.y));
        expect(Number.isFinite(body.pos.y)).toBe(true);
    }
    // Rises to the surface and settles there instead of oscillating with
    // growing amplitude (the old displaced-mass drag doubled error/step).
    expect(body.pos.y).toBeLessThan(215);
    expect(Math.abs(body.vel.y)).toBeLessThan(30);
    expect(maxSpeed).toBeLessThan(1000);
});

test("platform: pass up through, rest on top", () => {
    const world = makeWorld();
    const host = box(200, 200, 200, 20, { isStatic: true }); // top at 190
    new PlatformEffector(host).attach(world);
    const body = world.addBody(
        box(200, 280, 40, 40, {
            density: 1,
            velocity: new Vec2(0, -700),
        }),
    );
    let minY = Infinity;
    for (let i = 0; i < 250; i++) {
        world.step(dt);
        minY = Math.min(minY, body.pos.y);
    }
    expect(minY).toBeLessThan(150); // went up through the platform
    expect(body.pos.y).toBeGreaterThan(165); // landed and rests on top
    expect(body.pos.y).toBeLessThan(175);
});

test("speculative manifold attraction pulls bodies together without jitter", () => {
    const world = makeWorld(new Vec2(0, 0));
    const a = world.addBody(
        new Body(new Circle(new Vec2(), 20), {
            pos: new Vec2(0, 0),
            density: 0.01,
        }),
    );
    const b = world.addBody(
        new Body(new Circle(new Vec2(), 20), {
            pos: new Vec2(90, 0),
            density: 0.01,
        }),
    );
    world.addPlugin({
        preSolve(_world: World<unknown>, stepDt: number) {
            const m = collideToManifold(a.worldShape, b.worldShape, 60);
            if (!m) return;
            const p = m.points[0]!;
            // Electrostatic-style: stronger as the gap closes.
            const force = 20000 * Math.max(0, 1 - p.separation / 60);
            const impulse = new Vec2(
                m.normal.x * force * stepDt,
                m.normal.y * force * stepDt,
            );
            a.applyImpulse(impulse, p.point);
            impulse.x = -impulse.x;
            impulse.y = -impulse.y;
            b.applyImpulse(impulse, p.point);
        },
    });
    let minGap = Infinity;
    for (let i = 0; i < 250; i++) {
        world.step(dt);
        const gap = Math.abs(b.pos.x - a.pos.x) - 40;
        minGap = Math.min(minGap, gap);
        expect(Number.isFinite(a.pos.x)).toBe(true);
    }
    // Pulled together to contact, never tunneled through each other, and
    // settled (solver treats only real contact as solid).
    expect(Math.abs(b.pos.x - a.pos.x)).toBeLessThan(60);
    expect(minGap).toBeGreaterThan(-5);
    expect(Math.abs(a.vel.x)).toBeLessThan(50);
    expect(Math.abs(b.vel.x)).toBeLessThan(50);
});

test("effector finds overlapping body among many distant bodies", () => {
    const world = makeWorld(new Vec2(0, 0));
    for (let i = 0; i < 500; i++) {
        world.addBody(
            box(
                10000 + (i % 25) * 100,
                10000 + Math.floor(i / 25) * 100,
                20,
                20,
                {
                    isStatic: true,
                },
            ),
        );
    }
    const host = box(0, 0, 200, 200, { isStatic: true, sensor: true });
    new AreaEffector(host, { force: new Vec2(5000, 0) }).attach(world);
    const body = world.addBody(box(0, 0, 20, 20, { density: 1 }));
    const far = world.addBody(box(5000, 5000, 20, 20, { density: 1 }));
    step(world, 1);
    expect(body.vel.x).toBeGreaterThan(10); // pushed by the effector
    expect(far.vel.x).toBe(0); // outside the region, untouched
});
