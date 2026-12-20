import { Vec2 } from "../../linearAlgebra";
import { Body } from "../Body";

export interface JointOptions<T> {
    bodyA: Body<T>;
    bodyB: Body<T>;
    /** Whether the two bodies still collide with each other. @default false */
    collideConnected?: boolean;
}

/**
 * Base class for joints: velocity constraints solved in the same iteration loop
 * as contacts, position constraints in the position loop. Formulations follow
 * Box2D. Anchors are in body-local coordinates (centered on the center of mass,
 * unrotated).
 */
export abstract class Joint<T> {
    bodyA: Body<T>;
    bodyB: Body<T>;
    collideConnected: boolean;

    constructor(options: JointOptions<T>) {
        this.bodyA = options.bodyA;
        this.bodyB = options.bodyB;
        this.collideConnected = options.collideConnected ?? false;
    }

    /** Compute constraint masses and warm-start. Called once per step. */
    abstract prepare(dt: number): void;
    /** One velocity-solver iteration. */
    abstract vSolve(): void;
    /**
     * One position-solver iteration. Returns the constraint error magnitude
     * (pixels/radians) so the world can early-out.
     */
    abstract pSolve(): number;

    /** World-space anchor point for a local anchor on a body. */
    protected worldAnchor(body: Body<T>, local: Vec2, out: Vec2): Vec2 {
        const cos = Math.cos(body.theta);
        const sin = Math.sin(body.theta);
        out.x = body.pos.x + local.x * cos - local.y * sin;
        out.y = body.pos.y + local.x * sin + local.y * cos;
        return out;
    }

    /** Apply impulse (ix, iy) at lever arm (rx, ry) from the center. */
    protected applyImpulse(
        body: Body<T>,
        ix: number,
        iy: number,
        rx: number,
        ry: number,
    ) {
        body.vel.x += ix * body.invMass;
        body.vel.y += iy * body.invMass;
        body.omega += (rx * iy - ry * ix) * body.invInertia;
    }
}
