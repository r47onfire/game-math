import { expect, test } from "bun:test";
import { RadiansPerSecond } from "../../src/angle";
import {
    BroadphaseAlgorithm,
    BVHTree,
    HashGrid,
    Quadtree,
    ResizingQuadtree,
    SweepAndPrune,
} from "../../src/geometry/broadphase";
import { Circle, CompoundShape, Polygon, Rect } from "../../src/geometry/shape";
import { Vec2 } from "../../src/linearAlgebra";
import { Body, World } from "../../src/physics";

const broadphases: [string, () => BroadphaseAlgorithm<Body<any>>][] = [
    ["bvh", () => new BVHTree()],
    ["sap", () => new SweepAndPrune()],
    ["sap-vertical", () => new SweepAndPrune(true)],
    [
        "hashgrid",
        () => new HashGrid(new Rect(new Vec2(-600, 0), new Vec2(1200, 700))),
    ],
    [
        "quadtree",
        () => new Quadtree(new Rect(new Vec2(-600, 0), new Vec2(1200, 700))),
    ],
    [
        "resizing-quadtree",
        () =>
            new ResizingQuadtree(
                new Rect(new Vec2(-100, 300), new Vec2(200, 200)),
            ),
    ],
];

const fixedDt = 1 / 50;
const step = (world: World<any>, seconds: number) => {
    const steps = Math.round(seconds / fixedDt);
    for (let i = 0; i < steps; i++) world.step(fixedDt);
};

const floor = (world: World<any>) =>
    world.addBody(
        new Body(new Rect(new Vec2(-500, -25), new Vec2(1000, 50)), {
            isStatic: true,
            pos: new Vec2(0, 525),
            density: 1,
            friction: 0.5,
        }),
    );

test.each(broadphases)(
    "%s: box falls and settles on floor",
    (_name, makeBroadphase) => {
        const world = new World<any>({
            dynamicBroadphase: makeBroadphase(),
            staticBroadphase: makeBroadphase(),
        });
        floor(world);
        const box = world.addBody(
            new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
                pos: new Vec2(0, 400),
            }),
        );
        step(world, 2);
        // Floor top at 500, box half-height 25 -> center ~475.
        expect(box.pos.y).toBeGreaterThan(470);
        expect(box.pos.y).toBeLessThan(480);
        expect(Math.abs(box.vel.y)).toBeLessThan(5);
        expect(Math.abs(box.theta)).toBeLessThan(0.05);
    },
);

test.each(broadphases)(
    "%s: stack of boxes is stable",
    (_name, makeBroadphase) => {
        const world = new World<any>({
            dynamicBroadphase: makeBroadphase(),
            staticBroadphase: makeBroadphase(),
        });
        floor(world);
        const boxes: Body<any>[] = [];
        for (let i = 0; i < 4; i++) {
            boxes.push(
                world.addBody(
                    new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
                        pos: new Vec2(0, 475 - i * 52),
                    }),
                ),
            );
        }
        step(world, 3);
        for (let i = 0; i < boxes.length; i++) {
            expect(Math.abs(boxes[i]!.pos.x)).toBeLessThan(5);
            expect(Math.abs(boxes[i]!.vel.y)).toBeLessThan(10);
        }
        expect(boxes[3]!.pos.y).toBeLessThan(boxes[0]!.pos.y - 140);
    },
);

test.each(broadphases)(
    "%s: friction stops a sliding box",
    (_name, makeBroadphase) => {
        const world = new World<any>({
            dynamicBroadphase: makeBroadphase(),
            staticBroadphase: makeBroadphase(),
        });
        floor(world);
        const box = world.addBody(
            new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
                pos: new Vec2(0, 475),
                velocity: new Vec2(300, 0),
                density: 1,
                friction: 0.5,
            }),
        );
        step(world, 2);
        expect(Math.abs(box.vel.x)).toBeLessThan(5);
        expect(box.pos.x).toBeGreaterThan(20);
    },
);

test.each(broadphases)(
    "%s: restitution bounces a ball",
    (_name, makeBroadphase) => {
        const world = new World<any>({
            dynamicBroadphase: makeBroadphase(),
            staticBroadphase: makeBroadphase(),
        });
        floor(world);
        const ball = world.addBody(
            new Body(new Circle(new Vec2(0, 0), 25), {
                pos: new Vec2(0, 300),
                density: 1,
                friction: 0,
                restitution: 0.8,
            }),
        );
        let bounced = false;
        let prevVy = 0;
        for (let i = 0; i < 180; i++) {
            world.step(fixedDt);
            if (prevVy > 100 && ball.vel.y < -50) bounced = true;
            prevVy = ball.vel.y;
        }
        expect(bounced).toBe(true);
    },
);

test.each(broadphases)(
    "%s: sensor reports contact without response",
    (_name, makeBroadphase) => {
        let began = 0;
        const world = new World<any>({
            dynamicBroadphase: makeBroadphase(),
            staticBroadphase: makeBroadphase(),
        });
        world.on("contactbegin", () => began++);
        floor(world);
        const sensor = world.addBody(
            new Body(new Rect(new Vec2(-50, -50), new Vec2(100)), {
                isStatic: true,
                pos: new Vec2(0, 400),
                sensor: true,
            }),
        );
        const box = world.addBody(
            new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
                pos: new Vec2(0, 200),
            }),
        );
        step(world, 1);
        expect(began).toBeGreaterThan(0);
        // Fell through the sensor to the floor.
        expect(box.pos.y).toBeGreaterThan(450);
        void sensor;
    },
);

test.each(broadphases)(
    "%s: shouldCollide filtering",
    (_name, makeBroadphase) => {
        const world = new World<string>({
            dynamicBroadphase: makeBroadphase(),
            staticBroadphase: makeBroadphase(),
            shouldCollide: (a, b) =>
                a.userData !== "ghost" && b.userData !== "ghost",
        });
        world.addBody(
            new Body(new Rect(new Vec2(-500, -25), new Vec2(1000, 50)), {
                isStatic: true,
                pos: new Vec2(0, 525),
            }),
        );
        const box = world.addBody(
            new Body<string>(new Rect(new Vec2(-25, -25), new Vec2(50)), {
                pos: new Vec2(0, 400),
                userData: "ghost",
            }),
        );
        step(world, 1);
        expect(box.pos.y).toBeGreaterThan(600);
    },
);

test.each(broadphases)(
    "%s: polygon box settles on polygon floor, local shape unchanged",
    (_name, makeBroadphase) => {
        const world = new World<any>({
            dynamicBroadphase: makeBroadphase(),
            staticBroadphase: makeBroadphase(),
        });
        const floorShape = new Polygon([
            new Vec2(-500, -25),
            new Vec2(500, -25),
            new Vec2(500, 25),
            new Vec2(-500, 25),
        ]);
        world.addBody(
            new Body(floorShape, {
                isStatic: true,
                pos: new Vec2(0, 525),
            }),
        );
        const boxShape = new Polygon([
            new Vec2(-25, -25),
            new Vec2(25, -25),
            new Vec2(25, 25),
            new Vec2(-25, 25),
        ]);
        const box = world.addBody(
            new Body(boxShape, { pos: new Vec2(0, 400) }),
        );
        step(world, 2);
        expect(box.pos.y).toBeGreaterThan(470);
        expect(box.pos.y).toBeLessThan(480);
        // Local shape must not have been overwritten by world transforms.
        expect(boxShape.pts[0]!.x).toBe(-25);
        expect(boxShape.pts[0]!.y).toBe(-25);
        expect(floorShape.pts[0]!.y).toBe(-25);
    },
);

test.each(broadphases)(
    "%s: compound body settles on compound floor",
    (_name, makeBroadphase) => {
        const world = new World<any>({
            dynamicBroadphase: makeBroadphase(),
            staticBroadphase: makeBroadphase(),
        });
        world.addBody(
            new Body(
                new CompoundShape([
                    new Rect(new Vec2(-500, -25), new Vec2(500, 50)),
                    new Rect(new Vec2(0, -25), new Vec2(500, 50)),
                ]),
                { isStatic: true, pos: new Vec2(0, 525) },
            ),
        );
        const box = world.addBody(
            new Body(
                new CompoundShape([
                    new Rect(new Vec2(-25, -25), new Vec2(25, 50)),
                    new Rect(new Vec2(0, -25), new Vec2(25, 50)),
                ]),
                { pos: new Vec2(0, 400) },
            ),
        );
        step(world, 2);
        expect(box.pos.y).toBeGreaterThan(470);
        expect(box.pos.y).toBeLessThan(480);
    },
);

test.each(broadphases)(
    "%s: isStatic can switch between steps",
    (_name, makeBroadphase) => {
        const world = new World<any>({
            dynamicBroadphase: makeBroadphase(),
            staticBroadphase: makeBroadphase(),
        });
        floor(world);
        const box = world.addBody(
            new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
                isStatic: true,
                pos: new Vec2(0, 400),
            }),
        );
        step(world, 0.5);
        expect(box.pos.y).toBe(400);
        box.isStatic = false;
        step(world, 2);
        expect(box.pos.y).toBeGreaterThan(470);
        box.isStatic = true;
        box.vel.y = -100;
        const yBefore = box.pos.y;
        step(world, 0.5);
        expect(box.pos.y).toBeLessThan(yBefore - 40);
    },
);

test("density and shape reassignment recompute mass", () => {
    const body = new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
        density: 2,
    });
    expect(body.area).toBe(2500);
    expect(body.mass).toBe(5000);
    body.density = 4;
    expect(body.mass).toBe(10000);
    body.shape = new Rect(new Vec2(-10, -10), new Vec2(20));
    expect(body.area).toBe(400);
    expect(body.mass).toBe(1600);
    body.isStatic = true;
    expect(body.mass).toBe(1600);
    expect(body.invMass).toBe(0);
    body.isStatic = false;
    expect(body.mass).toBe(1600);
    expect(body.invMass).toBe(1 / 1600);
});

test.each(broadphases)(
    "%s: removing a body in contactbegin is deferred, not disruptive",
    (_name, makeBroadphase) => {
        const world = new World<any>({
            dynamicBroadphase: makeBroadphase(),
            staticBroadphase: makeBroadphase(),
        });
        floor(world);
        const boxes: Body<any>[] = [];
        for (let i = 0; i < 3; i++) {
            boxes.push(
                world.addBody(
                    new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
                        pos: new Vec2(-200 + i * 200, 490),
                    }),
                ),
            );
        }
        const seen = new Set<Body<any>>();
        world.on("contactbegin", ([a, b]) => {
            seen.add(a);
            seen.add(b);
            if (a === boxes[0] || b === boxes[0]) {
                world.removeBody(boxes[0]!);
            }
        });
        world.step(fixedDt);
        // Every box got its contact this step, including the ones after the
        // removed body, and the removal landed when the step finished.
        expect(seen.has(boxes[0]!)).toBe(true);
        expect(seen.has(boxes[1]!)).toBe(true);
        expect(seen.has(boxes[2]!)).toBe(true);
        expect(world.bodies).not.toContain(boxes[0]!);
        expect(boxes[1]!.pos.y).toBeLessThan(490);
        expect(boxes[2]!.pos.y).toBeLessThan(490);
    },
);

test("addBody in contactbegin is deferred; double add is a no-op", () => {
    const world = new World<any>({
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
    });
    floor(world);
    const box = world.addBody(
        new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
            pos: new Vec2(0, 490),
        }),
    );
    world.addBody(box);
    expect(world.bodies.length).toBe(2);
    let events = 0;
    let spawned: Body<any> | undefined;
    world.on("contactbegin", () => {
        events++;
        spawned ??= world.addBody(
            new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
                pos: new Vec2(200, 400),
            }),
        );
    });
    world.step(fixedDt);
    expect(events).toBe(1);
    expect(world.bodies.length).toBe(3);
    expect(world.bodies).toContain(spawned!);
});

test("fixedRotation toggle recomputes inverse inertia", () => {
    const body = new Body(new Rect(new Vec2(-25, -25), new Vec2(50)));
    expect(body.invInertia).toBeGreaterThan(0);
    body.fixedRotation = true;
    expect(body.invInertia).toBe(0);
    body.fixedRotation = false;
    expect(body.invInertia).toBeGreaterThan(0);
});

test("removing a touching body emits contactend, in or out of a step", () => {
    const world = new World<any>({
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
        gravity: new Vec2(0, 0),
    });
    floor(world);
    const box = world.addBody(
        new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
            pos: new Vec2(0, 480),
        }),
    );
    let begins = 0;
    let ends = 0;
    world.on("contactbegin", () => begins++);
    world.on("contactend", () => ends++);
    world.step(fixedDt);
    expect(begins).toBe(1);
    expect(ends).toBe(0);
    // Removed between steps while still touching.
    world.removeBody(box);
    expect(ends).toBe(1);
    world.step(fixedDt);
    expect(ends).toBe(1);
    // Re-adding refires contactbegin rather than resuming silently.
    world.addBody(box);
    world.step(fixedDt);
    expect(begins).toBe(2);
    expect(ends).toBe(1);
});

test("sensor pickup removed in contactbegin still gets contactend", () => {
    const world = new World<any>({
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
        gravity: new Vec2(0, 0),
    });
    floor(world);
    const pickup = world.addBody(
        new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
            pos: new Vec2(0, 480),
            sensor: true,
        }),
    );
    let begins = 0;
    let ends = 0;
    world.on("contactbegin", () => {
        begins++;
        world.removeBody(pickup);
    });
    world.on("contactend", () => ends++);
    world.step(fixedDt);
    expect(begins).toBe(1);
    expect(ends).toBe(1);
    expect(world.bodies).not.toContain(pickup);
    world.step(fixedDt);
    expect(ends).toBe(1);
});

test("stop() zeroes motion; isStatic switch retains velocity", () => {
    const body = new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
        velocity: new Vec2(100, 200),
        angularVelocity: 3 as RadiansPerSecond,
    });
    body.isStatic = true;
    body.isStatic = false;
    expect(body.vel.x).toBe(100);
    expect(body.omega).toBe(3 as RadiansPerSecond);
    body.applyForce(new Vec2(10, 10));
    body.stop();
    expect(body.vel.x).toBe(0);
    expect(body.vel.y).toBe(0);
    expect(body.omega).toBe(0 as RadiansPerSecond);
    expect(body.force.x).toBe(0);
});

test("mass and inertia are direct properties", () => {
    const body = new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
        mass: 123,
        inertia: 456,
    });
    expect(body.mass).toBe(123);
    expect(body.inertia).toBe(456);
    expect(body.density).toBeCloseTo(123 / 2500);
    body.mass = 2500;
    expect(body.density).toBe(1);
});

test("density setter rescales mass", () => {
    const body = new Body(new Rect(new Vec2(-25, -25), new Vec2(50)), {
        density: 2,
    });
    expect(body.mass).toBe(5000);
    body.density = 4;
    expect(body.mass).toBe(10000);
    body.fixedRotation = true;
    expect(body.invInertia).toBe(0);
    body.fixedRotation = false;
    expect(body.invInertia).toBeGreaterThan(0);
});

test("warm starting: resting stack stays put, impulses carry across frames", () => {
    const world = new World<unknown>({
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
    });
    floor(world);
    const boxes: Body<unknown>[] = [];
    for (let i = 0; i < 10; i++) {
        boxes.push(
            world.addBody(
                new Body(new Rect(new Vec2(-20, -20), new Vec2(40, 40)), {
                    pos: new Vec2(0, 480 - i * 41),
                    friction: 0.5,
                    density: 0.001,
                }),
            ),
        );
    }
    step(world, 3);
    // Settled: no jitter, stack height preserved (warm-started contacts
    // don't re-solve from zero each step and pump energy in).
    for (const b of boxes) {
        expect(Math.abs(b.vel.x)).toBeLessThan(5);
        // Soft solver residual bias velocity is ~1px/s, not exactly 0.
        expect(Math.abs(b.vel.y)).toBeLessThan(2);
    }
    expect(boxes[9]!.pos.y).toBeGreaterThan(480 - 9 * 41 - 5);
    expect(boxes[9]!.pos.y).toBeLessThan(480 - 9 * 41 + 20);
});

test.each([1, 2, 3, 4, 6, 8, 10, 12, 16, 32])(
    "compound settle and stack are substep-count invariant (%i substeps)",
    (substeps) => {
        const world = new World<any>({
            dynamicBroadphase: new BVHTree(),
            staticBroadphase: new BVHTree(),
            substeps,
        });
        world.addBody(
            new Body(
                new CompoundShape([
                    new Rect(new Vec2(-500, -25), new Vec2(500, 50)),
                    new Rect(new Vec2(0, -25), new Vec2(500, 50)),
                ]),
                { isStatic: true, pos: new Vec2(0, 525) },
            ),
        );
        const box = world.addBody(
            new Body(
                new CompoundShape([
                    new Rect(new Vec2(-25, -25), new Vec2(25, 50)),
                    new Rect(new Vec2(0, -25), new Vec2(25, 50)),
                ]),
                { pos: new Vec2(0, 475) },
            ),
        );
        const top = world.addBody(
            new Body(new Rect(new Vec2(-25, -25), new Vec2(50, 50)), {
                pos: new Vec2(0, 425),
            }),
        );
        step(world, 3);
        expect(box.pos.y).toBeGreaterThan(470);
        expect(box.pos.y).toBeLessThan(480);
        expect(top.pos.y).toBeGreaterThan(420);
        expect(top.pos.y).toBeLessThan(430);
        expect(Math.abs(box.vel.y)).toBeLessThan(5);
        expect(Math.abs(top.vel.y)).toBeLessThan(5);
    },
);
