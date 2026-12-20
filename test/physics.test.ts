import { expect, test } from "bun:test";
import { Vec2 } from "../src/linearAlgebra";
import { Circle, CompoundShape, Polygon, Rect } from "../src/geometry/shape";
import { Body, BodyType, Material, World } from "../src/physics";
import {
    BroadphaseAlgorithm,
    BVHTree,
    HashGrid,
    Quadtree,
    ResizingQuadtree,
    SweepAndPrune,
} from "../src/geometry/broadphase";

const broadphases: [string, () => BroadphaseAlgorithm<Body<any>>][] = [
    ["bvh", () => new BVHTree()],
    ["sap", () => new SweepAndPrune()],
    ["sap-vertical", () => new SweepAndPrune(true)],
    ["hashgrid", () => new HashGrid(new Rect(new Vec2(-600, 0), 1200, 700))],
    ["quadtree", () => new Quadtree(new Rect(new Vec2(-600, 0), 1200, 700))],
    [
        "resizing-quadtree",
        () => new ResizingQuadtree(new Rect(new Vec2(-100, 300), 200, 200)),
    ],
];

const fixedDt = 1 / 50;
const step = (world: World<any>, seconds: number) => {
    const steps = Math.round(seconds / fixedDt);
    for (let i = 0; i < steps; i++) world.step(fixedDt);
};

const floor = (world: World<any>) =>
    world.addBody(
        new Body(new Rect(new Vec2(-500, -25), 1000, 50), {
            type: BodyType.STATIC,
            pos: new Vec2(0, 525),
            material: new Material(1, 0.5),
        }),
    );

test.each(broadphases)(
    "%s: box falls and settles on floor",
    (_name, makeBroadphase) => {
        const world = new World({ broadphase: makeBroadphase() });
        floor(world);
        const box = world.addBody(
            new Body(new Rect(new Vec2(-25, -25), 50, 50), {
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
        const world = new World({ broadphase: makeBroadphase() });
        floor(world);
        const boxes: Body<any>[] = [];
        for (let i = 0; i < 4; i++) {
            boxes.push(
                world.addBody(
                    new Body(new Rect(new Vec2(-25, -25), 50, 50), {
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
        const world = new World({ broadphase: makeBroadphase() });
        floor(world);
        const box = world.addBody(
            new Body(new Rect(new Vec2(-25, -25), 50, 50), {
                pos: new Vec2(0, 475),
                velocity: new Vec2(300, 0),
                material: new Material(1, 0.5),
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
        const world = new World({ broadphase: makeBroadphase() });
        floor(world);
        const ball = world.addBody(
            new Body(new Circle(new Vec2(0, 0), 25), {
                pos: new Vec2(0, 300),
                material: new Material(1, 0, 0.8),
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
        const world = new World({ broadphase: makeBroadphase() });
        world.on("contactbegin", () => began++);
        floor(world);
        const sensor = world.addBody(
            new Body(new Rect(new Vec2(-50, -50), 100, 100), {
                type: BodyType.STATIC,
                pos: new Vec2(0, 400),
                sensor: true,
            }),
        );
        const box = world.addBody(
            new Body(new Rect(new Vec2(-25, -25), 50, 50), {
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
            broadphase: makeBroadphase(),
            shouldCollide: (a, b) =>
                a.userData !== "ghost" && b.userData !== "ghost",
        });
        world.addBody(
            new Body(new Rect(new Vec2(-500, -25), 1000, 50), {
                type: BodyType.STATIC,
                pos: new Vec2(0, 525),
            }),
        );
        const box = world.addBody(
            new Body<string>(new Rect(new Vec2(-25, -25), 50, 50), {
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
        const world = new World({ broadphase: makeBroadphase() });
        const floorShape = new Polygon([
            new Vec2(-500, -25),
            new Vec2(500, -25),
            new Vec2(500, 25),
            new Vec2(-500, 25),
        ]);
        world.addBody(
            new Body(floorShape, {
                type: BodyType.STATIC,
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
        const world = new World({ broadphase: makeBroadphase() });
        world.addBody(
            new Body(
                new CompoundShape([
                    new Rect(new Vec2(-500, -25), 500, 50),
                    new Rect(new Vec2(0, -25), 500, 50),
                ]),
                { type: BodyType.STATIC, pos: new Vec2(0, 525) },
            ),
        );
        const box = world.addBody(
            new Body(
                new CompoundShape([
                    new Rect(new Vec2(-25, -25), 25, 50),
                    new Rect(new Vec2(0, -25), 25, 50),
                ]),
                { pos: new Vec2(0, 400) },
            ),
        );
        step(world, 2);
        expect(box.pos.y).toBeGreaterThan(470);
        expect(box.pos.y).toBeLessThan(480);
    },
);
