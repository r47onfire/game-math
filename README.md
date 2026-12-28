# game-math

library of math useful for games and simulations and applications!

designed to be run through a dead-code eliminator - all classes have no methods
(where practical). functions you do not use will be dead-code eliminated
entirely.

mostly copied from various places on the internet:

- linear algebra, geometry, colors, graphs, random, AI - from
  [KAPLAY](https://github.com/kaplayjs/kaplay) (thanks @mflerackers the bean
  wizard and other contributors)
- data structures (linked list, AVL tree) - from me, based on an implementation
  in _Data Structures and Abstractions with Java_, 5th Edition. I forget where I
  got the interval tree stuff.
- physics (rigid bodies, joints, contacts) - from Box2D, following Erin Catto's
  GDC talks
  [Iterative Dynamics with Temporal Coherence (2005)](https://box2d.org/files/ErinCatto_IterativeDynamics_GDC2005.pdf)
  and
  [Modeling and Solving Constraints (2009)](https://box2d.org/files/ErinCatto_ModelingAndSolvingConstraints_GDC2009.pdf);
  gear/pulley/hydraulic coupling generalized from Box2D V2's gear and pulley
  joints
- analog circuits - from [circuitjs1](https://github.com/pfalstad/circuitjs1) by
  @pfalstad and @sharpie7; nonlinear components via dual-number automatic
  differentiation, so each device only writes its current equations and the
  Jacobian comes for free
- digital logic - gate/flip-flop component semantics informed by
  [LogicEmu](https://github.com/lvandeve/logicemu) by @lvandeve; boundary cells
  named after Xilinx FPGA primitives (IBUF/OBUF/IOBUF/BUFG)
- fluids - from [FluidFun](https://github.com/giorgosg/fluidfun) by @giorgosg
  (itself a fork of Box2D) which is based on double-density relaxation from
  Clavet, Beaudoin & Poulin,
  ["Particle-based Viscoelastic Fluid Simulation"](https://doi.org/10.1145/1073368.1073400)
  (SCA 2005)
