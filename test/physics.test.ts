import { expect, test } from "bun:test";
import { Vec2 } from "../src/linearAlgebra";
import { Circle, Rect } from "../src/geometry/shape";
import { Body, BodyType, World } from "../src/physics";
import { BVHTree } from "../src";

const DT = 1 / 60;
const step = (world: World, seconds: number) => {
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) world.step(DT);
};

const floor = (world: World) =>
    world.addBody(
        new Body(new Rect(new Vec2(-500, -25), 1000, 50), {
            type: BodyType.STATIC,
            position: new Vec2(0, 525),
            friction: 0.5,
        }),
    );

test("box falls and settles on floor", () => {
    const world = new World({ broadphase: new BVHTree() });
    floor(world);
    const box = world.addBody(
        new Body(new Rect(new Vec2(-25, -25), 50, 50), {
            position: new Vec2(0, 400),
        }),
    );
    step(world, 2);
    // Floor top at 500, box half-height 25 -> center ~475.
    expect(box.pos.y).toBeGreaterThan(470);
    expect(box.pos.y).toBeLessThan(480);
    expect(Math.abs(box.vel.y)).toBeLessThan(5);
    expect(Math.abs(box.theta)).toBeLessThan(0.05);
});

test("stack of boxes is stable", () => {
    const world = new World({ broadphase: new BVHTree() });
    floor(world);
    const boxes: Body[] = [];
    for (let i = 0; i < 4; i++) {
        boxes.push(
            world.addBody(
                new Body(new Rect(new Vec2(-25, -25), 50, 50), {
                    position: new Vec2(0, 475 - i * 52),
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
});

test("friction stops a sliding box", () => {
    const world = new World({ broadphase: new BVHTree() });
    floor(world);
    const box = world.addBody(
        new Body(new Rect(new Vec2(-25, -25), 50, 50), {
            position: new Vec2(0, 475),
            velocity: new Vec2(300, 0),
            friction: 0.5,
        }),
    );
    step(world, 2);
    expect(Math.abs(box.vel.x)).toBeLessThan(5);
    expect(box.pos.x).toBeGreaterThan(20);
});

test("restitution bounces a ball", () => {
    const world = new World({ broadphase: new BVHTree() });
    floor(world);
    const ball = world.addBody(
        new Body(new Circle(new Vec2(0, 0), 25), {
            position: new Vec2(0, 300),
            restitution: 0.8,
            friction: 0,
        }),
    );
    let bounced = false;
    let prevVy = 0;
    for (let i = 0; i < 180; i++) {
        world.step(DT);
        if (prevVy > 100 && ball.vel.y < -50) bounced = true;
        prevVy = ball.vel.y;
    }
    expect(bounced).toBe(true);
});

test("sensor reports contact without response", () => {
    let began = 0;
    const world = new World({ broadphase: new BVHTree() });
    world.on("contactbegin", () => began++);
    floor(world);
    const sensor = world.addBody(
        new Body(new Rect(new Vec2(-50, -50), 100, 100), {
            type: BodyType.STATIC,
            position: new Vec2(0, 400),
            sensor: true,
        }),
    );
    const box = world.addBody(
        new Body(new Rect(new Vec2(-25, -25), 50, 50), {
            position: new Vec2(0, 200),
        }),
    );
    step(world, 1);
    expect(began).toBeGreaterThan(0);
    // Fell through the sensor to the floor.
    expect(box.pos.y).toBeGreaterThan(450);
    void sensor;
});

test("collision filtering", () => {
    const world = new World({ broadphase: new BVHTree() });
    world.addBody(
        new Body(new Rect(new Vec2(-500, -25), 1000, 50), {
            type: BodyType.STATIC,
            position: new Vec2(0, 525),
            category: 0x2,
        }),
    );
    const box = world.addBody(
        new Body(new Rect(new Vec2(-25, -25), 50, 50), {
            position: new Vec2(0, 400),
            mask: 0x1, // does not collide with category 0x2
        }),
    );
    step(world, 1);
    expect(box.pos.y).toBeGreaterThan(600);
});
