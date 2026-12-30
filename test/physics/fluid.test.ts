import { expect, test } from "bun:test";
import { Radians } from "../../src/angle";
import { BVHTree } from "../../src/geometry/broadphase";
import { Rect } from "../../src/geometry/shape";
import { Mat2, Vec2 } from "../../src/linearAlgebra";
import {
    Body,
    Fluid,
    FluidSurface,
    RevoluteJoint,
    World,
} from "../../src/physics";

const dt = 1 / 50;
const makeWorld = () =>
    new World<unknown>({
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
    });
const makeWorld0 = () =>
    new World<unknown>({
        gravity: new Vec2(0, 0),
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
    });
const step = (world: World<unknown>, seconds: number) => {
    for (let i = 0; i < Math.round(seconds / dt); i++) world.step(dt);
};
/** Open-top container: floor + two walls, interior x in [0,400], floor y=400. */
const container = (world: World<unknown>) => {
    const add = (x: number, y: number, w: number, h: number) =>
        world.addBody(
            new Body(new Rect(new Vec2(-w / 2, -h / 2), new Vec2(w, h)), {
                pos: new Vec2(x, y),
                isStatic: true,
            }),
        );
    add(200, 420, 440, 40);
    add(-20, 200, 40, 440);
    add(420, 200, 40, 440);
};
const meanY = (fluid: Fluid<unknown>) => {
    let sum = 0;
    for (let i = 0; i < fluid.count; i++) sum += fluid.posY[i]!;
    return sum / fluid.count;
};

test("water settles in a container", () => {
    const world = makeWorld();
    container(world);
    const fluid = world.addPlugin(new Fluid());
    fluid.types[0]!.particleMass = 10;
    fluid.fillRect(50, 200, 300, 150, 12);
    step(world, 3);
    // Particles stay inside and settle near the floor half.
    expect(meanY(fluid)).toBeGreaterThan(250);
    expect(meanY(fluid)).toBeLessThan(400);
    for (let i = 0; i < fluid.count; i++) {
        expect(fluid.posX[i]).toBeGreaterThan(-10);
        expect(fluid.posX[i]).toBeLessThan(410);
        expect(fluid.posY[i]).toBeLessThan(410);
    }
});

test("light box floats, heavy box sinks", () => {
    const run = (densityScale: number) => {
        const world = makeWorld();
        container(world);
        const fluid = world.addPlugin(new Fluid());
        fluid.types[0]!.particleMass = 200;
        fluid.fillRect(50, 250, 300, 140, 12);
        const boxBody = world.addBody(
            new Body(new Rect(new Vec2(-40, -40), new Vec2(80)), {
                pos: new Vec2(200, 180),
                density: densityScale,
            }),
        );
        step(world, 4);
        return boxBody.pos.y;
    };
    const lightY = run(0.2);
    const heavyY = run(5);
    expect(lightY).toBeLessThan(320);
    expect(heavyY).toBeGreaterThan(lightY + 40);
});

test("attribute mixing homogenizes", () => {
    const world = makeWorld();
    container(world);
    const fluid = world.addPlugin(new Fluid());
    const dyed = fluid.registerType({ mixing: [0.2] });
    fluid.fillRect(50, 250, 150, 140, 12, dyed, 0);
    fluid.fillRect(200, 250, 150, 140, 12, dyed, 1);
    const variance = () => {
        let mean = 0;
        for (let i = 0; i < fluid.count; i++) mean += fluid.attribute[i]!;
        mean /= fluid.count;
        let v = 0;
        for (let i = 0; i < fluid.count; i++) {
            v += (fluid.attribute[i]! - mean) ** 2;
        }
        return v / fluid.count;
    };
    const before = variance();
    step(world, 3);
    expect(variance()).toBeLessThan(before / 2);
});

test("denser liquid sinks below lighter", () => {
    const world = makeWorld();
    container(world);
    const fluid = world.addPlugin(new Fluid());
    // Heavy on top, light below: should swap.
    const heavy = fluid.registerType({ restDensity: 1.4 });
    const light = fluid.registerType({ restDensity: 0.35 });
    const heavyStart = fluid.count;
    fluid.fillRect(50, 200, 300, 70, 12, heavy);
    const heavyEnd = fluid.count;
    fluid.fillRect(50, 280, 300, 70, 12, light);
    step(world, 4);
    let heavyY = 0;
    for (let i = heavyStart; i < heavyEnd; i++) heavyY += fluid.posY[i]!;
    heavyY /= heavyEnd - heavyStart;
    let lightY = 0;
    for (let i = heavyEnd; i < fluid.count; i++) lightY += fluid.posY[i]!;
    lightY /= fluid.count - heavyEnd;
    expect(heavyY).toBeGreaterThan(lightY);
});

test("water wheel turns under a falling stream", () => {
    const world = makeWorld();
    container(world);
    const fluid = world.addPlugin(new Fluid());
    fluid.types[0]!.particleMass = 200;
    const mount = world.addBody(
        new Body(new Rect(new Vec2(-10, -10), new Vec2(20)), {
            pos: new Vec2(200, 200),
            isStatic: true,
        }),
    );
    const wheel = world.addBody(
        new Body(new Rect(new Vec2(-80, -10), new Vec2(160, 20)), {
            pos: new Vec2(200, 200),
        }),
    );
    world.addJoint(
        new RevoluteJoint({
            bodyA: mount,
            bodyB: wheel,
            anchor: new Vec2(200, 200),
        }),
    );
    // Stream falling on the right paddle.
    for (let s = 0; s < 3; s++) {
        fluid.fillRect(260, 40, 40, 60, 12);
        step(world, 0.5);
    }
    step(world, 1);
    expect(Math.abs(wheel.theta)).toBeGreaterThan(0.2);
});

test("oil floats on water and does not mix", () => {
    const world = makeWorld();
    container(world);
    const fluid = world.addPlugin(new Fluid());
    const oil = fluid.registerType({ restDensity: 0.2, mixing: [0] });
    const water = fluid.registerType({ restDensity: 0.7, mixing: [0.2] });
    // Oil layer on top of water: stratification holds, no mixing.
    const oilStart = fluid.count;
    fluid.fillRect(50, 220, 300, 60, 12, oil, 1);
    const oilEnd = fluid.count;
    fluid.fillRect(50, 290, 300, 70, 12, water, 0);
    step(world, 6);
    let oilY = 0;
    for (let i = oilStart; i < oilEnd; i++) {
        oilY += fluid.posY[i]!;
        expect(fluid.attribute[i]).toBeCloseTo(1, 5);
    }
    oilY /= oilEnd - oilStart;
    let waterY = 0;
    for (let i = oilEnd; i < fluid.count; i++) waterY += fluid.posY[i]!;
    waterY /= fluid.count - oilEnd;
    expect(oilY).toBeLessThan(waterY);
});

test("removeParticle and queryParticles", () => {
    const fluid = new Fluid();
    fluid.addParticle(0, 0);
    fluid.addParticle(10, 0);
    fluid.addParticle(100, 0);
    expect(fluid.queryParticles(0, 0, 15)).toEqual([0, 1]);
    fluid.removeParticle(0);
    expect(fluid.count).toBe(2);
    expect(fluid.queryParticles(0, 0, 15)).toEqual([1]);
    expect(fluid.queryParticles(100, 0, 1)).toEqual([0]);
    fluid.removeParticle(99);
    expect(fluid.count).toBe(2);
});

test("coincident particles separate", () => {
    const world = makeWorld();
    const fluid = world.addPlugin(new Fluid());
    fluid.addParticle(100, 100);
    fluid.addParticle(100, 100);
    step(world, 0.5);
    const dx = fluid.posX[1]! - fluid.posX[0]!;
    expect(Math.abs(dx)).toBeGreaterThan(1);
});

// Miscellaneous

test("plugin removing itself does not skip the next plugin", () => {
    const world = makeWorld();
    const calls: string[] = [];
    const a = {
        preSolve: () => {
            calls.push("a");
            world.removePlugin(a);
        },
    };
    world.addPlugin(a);
    world.addPlugin({ preSolve: () => calls.push("b") });
    world.addPlugin({ preSolve: () => calls.push("c") });
    world.step(dt);
    expect(calls).toEqual(["a", "b", "c"]);
    world.step(dt);
    expect(calls).toEqual(["a", "b", "c", "b", "c"]);
});

test("drain via queryParticles + removeParticle", () => {
    const world = makeWorld();
    container(world);
    const fluid = world.addPlugin(new Fluid());
    fluid.fillRect(50, 250, 300, 140, 12);
    step(world, 1);
    const before = fluid.count;
    // Drain at the container center, removing highest indices first so
    // swap-removal does not invalidate pending indices.
    const hits = fluid.queryParticles(200, 350, 60).sort((a, b) => b - a);
    expect(hits.length).toBeGreaterThan(0);
    for (const i of hits) fluid.removeParticle(i);
    expect(fluid.count).toBe(before - hits.length);
    expect(fluid.queryParticles(200, 350, 60).length).toBe(0);
});

test("removeAll sorts and dedupes", () => {
    const fluid = new Fluid();
    for (let i = 0; i < 10; i++) fluid.addParticle(i * 10, 0);
    const hits = fluid.queryParticles(25, 0, 20);
    fluid.removeAll([...hits, ...hits]);
    expect(fluid.count).toBe(10 - hits.length);
    expect(fluid.queryParticles(25, 0, 20).length).toBe(0);
});

test("queryParticlesRect", () => {
    const fluid = new Fluid();
    fluid.addParticle(0, 0);
    fluid.addParticle(50, 50);
    fluid.addParticle(150, 50);
    fluid.addParticle(50, 150);
    expect(fluid.queryParticlesRect(0, 0, 100, 100).sort()).toEqual([0, 1]);
    expect(fluid.queryParticlesRect(100, 0, 100, 100)).toEqual([2]);
});

test("jelly springs hold shape; infinity stiffness is rigid and stable", () => {
    const world = makeWorld();
    const fluid = world.addPlugin(new Fluid());
    const jelly = fluid.registerType({ springStiffness: Infinity });
    fluid.fillRect(0, 0, 60, 60, 12, jelly);
    step(world, 1);
    expect(fluid.springCount).toBeGreaterThan(0);
    let minX = Infinity,
        maxX = -Infinity;
    for (let i = 0; i < fluid.count; i++) {
        expect(Number.isFinite(fluid.posX[i]!)).toBe(true);
        minX = Math.min(minX, fluid.posX[i]!);
        maxX = Math.max(maxX, fluid.posX[i]!);
    }
    // Blob fell under gravity but did not splat apart.
    expect(maxX - minX).toBeLessThan(120);
});

test("breakStretch springs snap when pulled apart", () => {
    const world = makeWorld();
    const fluid = world.addPlugin(new Fluid());
    const wood = fluid.registerType({ springStiffness: 1, breakStretch: 0.5 });
    fluid.fillRect(0, 0, 36, 12, 12, wood);
    step(world, 0.1);
    const before = fluid.springCount;
    expect(before).toBeGreaterThan(0);
    fluid.posX[fluid.count - 1]! += 500;
    step(world, 0.1);
    expect(fluid.springCount).toBeLessThan(before);
});

test("grain: springs break across the grain, not along it", () => {
    const world = makeWorld();
    const fluid = world.addPlugin(new Fluid());
    const wood = fluid.registerType({
        springStiffness: 1,
        breakStretch: Infinity,
        grainAngle: 0 as Radians,
        breakStretchAcross: 0.2,
    });
    fluid.fillRect(0, 0, 36, 36, 12, wood);
    step(world, 0.1);
    const before = fluid.springCount;
    expect(before).toBeGreaterThan(0);
    // Pull top row up: vertical/diagonal springs stretch and snap,
    // horizontal (along-grain) springs survive.
    let minY = Infinity;
    for (let i = 0; i < fluid.count; i++) minY = Math.min(minY, fluid.posY[i]!);
    for (let i = 0; i < fluid.count; i++) {
        if (fluid.posY[i]! < minY + 6) fluid.posY[i]! -= 30;
    }
    const topRow: number[] = [];
    for (let i = 0; i < fluid.count; i++) {
        if (fluid.posY[i]! < minY - 20) topRow.push(i);
    }
    expect(topRow.length).toBe(3);
    step(world, 0.1);
    expect(fluid.springCount).toBeLessThan(before);
    expect(fluid.springCount).toBeGreaterThan(0);
    // How it broke: the top row split off as one splinter (its
    // along-grain springs intact, so it stays a coherent strip) and
    // separated from the block below, instead of shattering.
    let stripMinX = Infinity,
        stripMaxX = -Infinity;
    let stripMinY = Infinity,
        stripMaxY = -Infinity;
    for (const i of topRow) {
        stripMinX = Math.min(stripMinX, fluid.posX[i]!);
        stripMaxX = Math.max(stripMaxX, fluid.posX[i]!);
        stripMinY = Math.min(stripMinY, fluid.posY[i]!);
        stripMaxY = Math.max(stripMaxY, fluid.posY[i]!);
    }
    expect(stripMaxX - stripMinX).toBeCloseTo(24, 0);
    expect(stripMaxY - stripMinY).toBeLessThan(6);
    let blockMinY = Infinity;
    for (let i = 0; i < fluid.count; i++) {
        if (!topRow.includes(i))
            blockMinY = Math.min(blockMinY, fluid.posY[i]!);
    }
    expect(blockMinY - stripMaxY).toBeGreaterThan(12);
});

test("two attribute channels mix at independent rates", () => {
    const world = makeWorld();
    const fluid = world.addPlugin(new Fluid({ attributeCount: 2 }));
    const dye = fluid.registerType({ mixing: [0.5, 0] });
    fluid.fillRect(0, 0, 60, 60, 12, dye, [1, 1]);
    const plain = fluid.registerType({ mixing: [0.5, 0] });
    fluid.fillRect(60, 0, 60, 60, 12, plain, [0, 0]);
    step(world, 2);
    let ch0 = 0,
        ch1 = 0;
    for (let i = 0; i < fluid.count; i++) {
        ch0 = Math.max(ch0, Math.abs(fluid.attributes[0]![i]! - 0.5));
        ch1 = Math.max(ch1, fluid.attributes[1]![i]!);
    }
    expect(ch0).toBeLessThan(0.5); // channel 0 homogenized toward mean
    expect(ch1).toBe(1); // channel 1 never mixed
});

test("surface vertices carry attribute values across a dye gradient", () => {
    const fluid = new Fluid({ attributeCount: 1 });
    for (let y = 0; y <= 100; y += 10) {
        for (let x = 0; x <= 200; x += 10) {
            fluid.addParticle(x, y, 0, x / 200);
        }
    }
    const surface = new FluidSurface().build(fluid);
    expect(surface.attributeChannels).toBe(1);
    expect(surface.triangleCount).toBeGreaterThan(0);
    expect(surface.triangleAttributes.length).toBeGreaterThanOrEqual(
        surface.triangleCount * 3,
    );
    expect(surface.outlinePointCount).toBeGreaterThan(0);
    expect(surface.outlineAttributes.length).toBeGreaterThanOrEqual(
        surface.outlinePointCount,
    );
    let leftSum = 0,
        leftCount = 0,
        rightSum = 0,
        rightCount = 0;
    for (let v = 0; v < surface.triangleCount * 3; v++) {
        const x = surface.triangles[v * 2]!;
        const attr = surface.triangleAttributes[v]!;
        if (x < 50) {
            leftSum += attr;
            leftCount++;
        } else if (x > 150) {
            rightSum += attr;
            rightCount++;
        }
    }
    expect(leftCount).toBeGreaterThan(0);
    expect(rightCount).toBeGreaterThan(0);
    expect(leftSum / leftCount).toBeLessThan(0.25);
    expect(rightSum / rightCount).toBeGreaterThan(0.75);
});

test("adhesion pulls a near-surface particle toward the wall", () => {
    const run = (adhesion: number) => {
        const world = makeWorld0();
        world.addBody(
            new Body(new Rect(new Vec2(0, -200), new Vec2(40, 400)), {
                pos: new Vec2(200, 0), // wall face at x=200
                isStatic: true,
            }),
        );
        const fluid = world.addPlugin(new Fluid());
        fluid.types[0]!.adhesion = adhesion;
        const i = fluid.addParticle(188, 0); // gap 7 < reach 10
        step(world, 0.5);
        return fluid.posX[i]!;
    };
    expect(run(5000)).toBeGreaterThan(191);
    expect(run(0)).toBeCloseTo(188);
});

test("wet friction slows a particle sliding along a floor", () => {
    const run = (wetFriction: number) => {
        const world = makeWorld0();
        world.addBody(
            new Body(new Rect(new Vec2(-200, 0), new Vec2(400, 40)), {
                pos: new Vec2(0, 400), // floor top at y=400
                isStatic: true,
            }),
        );
        const fluid = world.addPlugin(new Fluid());
        fluid.types[0]!.wetFriction = wetFriction;
        const i = fluid.addParticle(0, 396);
        fluid.velX[i] = 200;
        step(world, 0.2);
        return fluid.velX[i]!;
    };
    expect(run(1)).toBeLessThan(50);
    expect(run(0)).toBeGreaterThan(150);
});

test("negative cohesion does not NaN", () => {
    const world = makeWorld0();
    const fluid = world.addPlugin(new Fluid());
    fluid.types[0]!.cohesion = -100;
    fluid.fillRect(0, 0, 60, 60, 12);
    step(world, 0.5);
    for (let i = 0; i < fluid.count; i++) {
        expect(Number.isFinite(fluid.posX[i])).toBe(true);
        expect(Number.isFinite(fluid.posY[i])).toBe(true);
    }
});

test("removing a body in liquid fires fluidexit and prunes state", () => {
    const world = makeWorld();
    container(world);
    const fluid = world.addPlugin(new Fluid());
    fluid.fillRect(50, 250, 300, 140, 12);
    const body = world.addBody(
        new Body(new Rect(new Vec2(-40, -40), new Vec2(80)), {
            pos: new Vec2(200, 320),
            density: 0.001,
        }),
    );
    let exits = 0;
    world.on("fluidexit", () => exits++);
    step(world, 0.5);
    expect(fluid.bodyState(body)?.inLiquid).toBe(true);
    world.removeBody(body);
    step(world, 0.1);
    expect(exits).toBe(1);
    expect(fluid.bodyState(body)).toBeUndefined();
});

test("wetting: positive pulls to wall, negative repels, absent is 1", () => {
    const run = (wetting?: Record<number, number>) => {
        const world = makeWorld0();
        const fluid = world.addPlugin(new Fluid());
        const mercury = fluid.registerType({ adhesion: 20000 });
        const wall = world.addBody(
            new Body(new Rect(new Vec2(0, -100), new Vec2(40, 200)), {
                pos: new Vec2(100, 0),
                isStatic: true,
            }),
        );
        if (wetting !== undefined) wall.wetting = { [mercury]: wetting[0]! };
        // Particle radius in coupling is radius/4 = 5, wall face at x=100,
        // adhesion reach is radius/2 = 10: start with a 5px gap.
        fluid.addParticle(90, 0, mercury);
        step(world, 0.2);
        return fluid.posX[0]!;
    };
    const absent = run(undefined);
    const positive = run({ 0: 1 });
    const zero = run({ 0: 0 });
    const negative = run({ 0: -1 });
    expect(absent).toBeCloseTo(positive, 6);
    expect(positive).toBeGreaterThan(93); // pulled to (near) touching
    expect(zero).toBeCloseTo(90, 6); // no adhesion at all
    expect(negative).toBeLessThan(88); // repelled away from the wall
});

test("ttl despawns at 0, age tracks time alive, spawn overrides type ttl", () => {
    const world = makeWorld0();
    const fluid = world.addPlugin(new Fluid());
    const steam = fluid.registerType({ ttl: 2 / 32 });
    // Exact binary dt, so the ttl boundary is hit exactly, not near it.
    const dt32 = 1 / 32;
    fluid.addParticle(0, 0, steam); // type ttl: lives 2 steps
    fluid.addParticle(1000, 0, steam, 0, dt32); // spawn override: 1 step
    fluid.addParticle(2000, 0); // default type: Infinity
    expect(fluid.age[0]).toBe(0);
    expect(fluid.ttl[0]).toBe(2 / 32);
    expect(fluid.ttl[1]).toBe(dt32);
    expect(fluid.ttl[2]).toBe(Infinity);
    const at = (x: number) => {
        for (let i = 0; i < fluid.count; i++) {
            if (fluid.posX[i] === x) return i;
        }
        return -1;
    };
    world.step(dt32);
    // The override particle despawned in the step its ttl reached 0; the
    // Infinity particle swap-moved into its slot with age/ttl intact.
    expect(fluid.count).toBe(2);
    expect(at(1000)).toBe(-1);
    expect(fluid.age[at(0)]).toBe(dt32);
    expect(fluid.ttl[at(0)]).toBe(dt32);
    expect(fluid.age[at(2000)]).toBe(dt32);
    expect(fluid.ttl[at(2000)]).toBe(Infinity);
    world.step(dt32);
    expect(fluid.count).toBe(1);
    expect(at(0)).toBe(-1);
    expect(fluid.age[at(2000)]).toBe(2 / 32);
    expect(fluid.ttl[at(2000)]).toBe(Infinity);
});

test("expired particle despawns before interacting; fillRect sets ttl", () => {
    const world = makeWorld0();
    const fluid = world.addPlugin(new Fluid());
    fluid.addParticle(0, 0);
    fluid.addParticle(10, 0, 0, 0, 0); // already expired, within radius
    world.step(dt);
    // If the expired particle had taken part in the pressure pass, the
    // survivor would have been pushed off the origin.
    expect(fluid.count).toBe(1);
    expect(fluid.posX[0]).toBe(0);
    expect(fluid.posY[0]).toBe(0);
    // Writing ttl to 0 despawns at the next step too.
    fluid.ttl[0] = 0;
    world.step(dt);
    expect(fluid.count).toBe(0);
    const filled = new Fluid();
    filled.fillRect(0, 0, 24, 12, 12, 0, 0, 5);
    expect(filled.count).toBe(2);
    expect(filled.ttl[0]).toBe(5);
    expect(filled.ttl[1]).toBe(5);
    expect(filled.age[0]).toBe(0);
});

test("age and ttl follow their particle through swap-removal", () => {
    const fluid = new Fluid();
    fluid.addParticle(0, 0, 0, 0, 10);
    fluid.addParticle(100, 0, 0, 0, 20);
    fluid.addParticle(200, 0, 0, 0, 30);
    fluid.age[0] = 1;
    fluid.age[1] = 2;
    fluid.age[2] = 3;
    fluid.removeParticle(0);
    expect(fluid.posX[0]).toBe(200);
    expect(fluid.age[0]).toBe(3);
    expect(fluid.ttl[0]).toBe(30);
    expect(fluid.posX[1]).toBe(100);
    expect(fluid.age[1]).toBe(2);
    expect(fluid.ttl[1]).toBe(20);
});

test("per-type gravityScale: number rises, Vec2 componentwise, Mat2 transforms", () => {
    const world = new World<unknown>({
        gravity: new Vec2(100, 200),
        dynamicBroadphase: new BVHTree(),
        staticBroadphase: new BVHTree(),
    });
    const fluid = world.addPlugin(new Fluid());
    const steam = fluid.registerType({ gravityScale: -0.5 });
    const vec = fluid.registerType({ gravityScale: new Vec2(0, -1) });
    const mat = fluid.registerType({
        gravityScale: new Mat2(0, -1, 1, 0),
    });
    // Far apart: no pair interaction, so velocity after one step is
    // exactly effective gravity * dt.
    fluid.addParticle(0, 0);
    fluid.addParticle(1000, 0, steam);
    fluid.addParticle(2000, 0, vec);
    fluid.addParticle(3000, 0, mat);
    world.step(dt);
    expect(fluid.velX[0]).toBeCloseTo(100 * dt);
    expect(fluid.velY[0]).toBeCloseTo(200 * dt);
    // Steam falls up: negative scale reverses both components.
    expect(fluid.velX[1]).toBeCloseTo(-50 * dt);
    expect(fluid.velY[1]).toBeCloseTo(-100 * dt);
    expect(fluid.posY[1]).toBeLessThan(0);
    // Vec2 scales componentwise: no sideways pull, full rise.
    expect(fluid.velX[2]).toBe(0);
    expect(fluid.velY[2]).toBeCloseTo(-200 * dt);
    // Mat2 transforms the vector: (100, 200) -> (-200, 100).
    expect(fluid.velX[3]).toBeCloseTo(-200 * dt);
    expect(fluid.velY[3]).toBeCloseTo(100 * dt);
    // Live mutation is read fresh next step.
    fluid.types[steam]!.gravityScale = 0;
    fluid.velX[1] = 0;
    fluid.velY[1] = 0;
    world.step(dt);
    expect(fluid.velX[1]).toBe(0);
    expect(fluid.velY[1]).toBe(0);
});

test("metaballRadius sizes the surface, not separation; default is radius", () => {
    const fluid = new Fluid();
    const fat = fluid.registerType({ metaballRadius: 40 });
    fluid.addParticle(0, 0);
    fluid.addParticle(1000, 0, fat);
    expect(fluid.types[0]!.metaballRadius).toBeUndefined();
    expect(fluid.types[fat]!.metaballRadius).toBe(40);
    const surface = new FluidSurface();
    const extent = (type: number) => {
        surface.build(fluid, type, 2);
        let minX = Infinity;
        let maxX = -Infinity;
        for (let i = 0; i < surface.outlinePointCount; i++) {
            minX = Math.min(minX, surface.outlinePoints[i * 2]!);
            maxX = Math.max(maxX, surface.outlinePoints[i * 2]!);
        }
        return maxX - minX;
    };
    const plain = extent(0);
    const fatExtent = extent(fat);
    // Blob extent scales with the metaball radius (40 vs radius 20)...
    expect(fatExtent).toBeGreaterThan(plain * 1.8);
    expect(fatExtent).toBeLessThan(plain * 2.2);
    // ...and the unset default follows fluid.radius when it changes.
    fluid.radius = 40;
    expect(extent(0)).toBeCloseTo(fatExtent, 0);
    // Separation still uses fluid.radius: particles 30 apart with a
    // metaball radius of 60 overlap visually but never interact.
    const world = makeWorld0();
    const puffFluid = world.addPlugin(new Fluid());
    const puff = puffFluid.registerType({ metaballRadius: 60 });
    puffFluid.addParticle(0, 0, puff);
    puffFluid.addParticle(30, 0, puff);
    step(world, 0.5);
    expect(puffFluid.posX[0]).toBe(0);
    expect(puffFluid.posX[1]).toBe(30);
});
