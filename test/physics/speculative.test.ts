import { expect, test } from "bun:test";
import { BVHTree } from "../../src/geometry/broadphase";
import { Rect } from "../../src/geometry/shape";
import { Vec2 } from "../../src/linearAlgebra";
import { Body, World } from "../../src/physics";

const dt = 1 / 60;
const makeWorld = (speculativeMargin: number) =>
    new World<unknown>({
        gravity: new Vec2(0, 0),
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
        speculativeMargin,
    });
const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    options: object = {},
) =>
    new Body<unknown>(new Rect(new Vec2(-w / 2, -h / 2), new Vec2(w, h)), {
        pos: new Vec2(x, y),
        ...options,
    });

const shoot = (speculativeMargin: number) => {
    const world = makeWorld(speculativeMargin);
    // Thin wall, left face at x=200.
    world.addBody(box(205, 0, 10, 400, { isStatic: true }));
    // 8px bullet at 6000 px/s: 100px/step, jumps clean over the wall
    // without speculative contacts.
    const bullet = world.addBody(
        box(50, 0, 8, 8, { velocity: new Vec2(6000, 0), density: 1 }),
    );
    let begins = 0;
    world.on("contactbegin", () => begins++);
    for (let i = 0; i < 30; i++) world.step(dt);
    return { bullet, begins };
};

test("speculative contacts stop a bullet that otherwise tunnels", () => {
    const off = shoot(0);
    expect(off.bullet.pos.x).toBeGreaterThan(300); // tunneled
    const on = shoot(1);
    expect(on.bullet.pos.x).toBeLessThan(200); // stopped at the wall
    expect(on.bullet.pos.x).toBeGreaterThan(180);
    expect(Math.abs(on.bullet.vel.x)).toBeLessThan(50);
    expect(on.begins).toBe(1);
});

test("slow approach is not stopped early and events fire on touch", () => {
    const world = makeWorld(1);
    world.gravity = new Vec2(0, 980);
    world.addBody(box(0, 210, 400, 20, { isStatic: true })); // top 200
    const crate = world.addBody(box(0, 100, 40, 40, { density: 1 }));
    let begins = 0;
    let beginY = 0;
    world.on("contactbegin", () => {
        begins++;
        beginY = crate.pos.y;
    });
    for (let i = 0; i < 180; i++) world.step(dt);
    expect(begins).toBe(1);
    // Touch means center near 180 (40px box on y=200), not mid-air.
    expect(beginY).toBeGreaterThan(165);
    expect(crate.pos.y).toBeGreaterThan(175);
    expect(crate.pos.y).toBeLessThan(185);
});

test("restitution still bounces a fast body", () => {
    const world = makeWorld(1);
    world.addBody(box(205, 0, 10, 400, { isStatic: true, restitution: 0.8 }));
    const ball = world.addBody(
        box(0, 0, 20, 20, {
            velocity: new Vec2(3000, 0),
            density: 1,
            restitution: 0.8,
        }),
    );
    for (let i = 0; i < 30; i++) world.step(dt);
    expect(ball.pos.x).toBeLessThan(200);
    expect(ball.vel.x).toBeLessThan(-1000); // bounced back hard
});
