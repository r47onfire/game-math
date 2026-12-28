# circuits/components

| Class | Description |
|-------|-------------|
| [BJT](bjt.md) | BJT, Ebers-Moll transport model. Terminals: collector, base, emitter. |
| [Capacitor](capacitor.md) | Capacitor, trapezoidal companion model. voltageAcross is real state: preset
it before stepping for a pre-charged capacitor. |
| [CurrentSource](current-source.md) | Two-terminal base. The ideal element sits between internal nodes: a
--[ESL]--[ESR]-- ideal -- b, with EPC across the ideal element. Subclasses
implement stampIdeal between the internal nodes. |
| [Diode](diode.md) | Diode, Shockley model linearized each Newton iteration, junction on an
internal node behind its series resistance. |
| [Inductor](inductor.md) | Inductor, trapezoidal companion model. current is real state. No iron core,
so no saturation possible. |
| [LDR](ldr.md) | Light-dependent resistor: resistance falls as light (0..1) rises. |
| [LED](led.md) | LED / photodiode: the same junction both ways. Forward-biased it emits
(brightness follows current); illuminated it generates a reverse photocurrent
proportional to light -- an LED makes a crappy photodiode and a photodiode
makes a crappy LED. |
| [Memristor](memristor.md) | Memristor: resistance interpolates with state w in [0,1]. |
| [MOSFET](mosfet.md) | MOSFET, level-1 square law. Terminals: drain, gate, source. |
| [Multiplier](multiplier.md) | Analog multiplier, AD633-style: W = (X1-X2)(Y1-Y2)/scale + Z, with output
resistance. Terminals: x1, x2, y1, y2, z, w. |
| [NonlinearAnalogComponent](nonlinear-analog-component.md) | Generic nonlinear component via dual-number automatic differentiation.
Subclasses write one eval(): terminal voltages (Dual) in, currents INTO each
terminal (Dual) out. The Jacobian di/dv comes from the output gradients,
exact to float precision, and stamps as a conductance matrix plus offset
currents each Newton iteration. Branching on .val is allowed (piecewise
models); state lives outside eval and updates in updateState. |
| [OpAmp](op-amp.md) | Op-amp with finite gain, output resistance, and smooth saturation: f = Vout +
Iout_Rout - Vsat_tanh(gain*(V+ - V-)/Vsat) = 0, where Iout is current into
the output terminal (branch unknown j[0]). Inputs draw no current (add
leakage resistors externally if wanted). Terminals: out, inPlus, inMinus. |
| [Resistor](resistor.md) | Two-terminal base. The ideal element sits between internal nodes: a
--[ESL]--[ESR]-- ideal -- b, with EPC across the ideal element. Subclasses
implement stampIdeal between the internal nodes. |
| [TwoTerminal](two-terminal.md) | Two-terminal base. The ideal element sits between internal nodes: a
--[ESL]--[ESR]-- ideal -- b, with EPC across the ideal element. Subclasses
implement stampIdeal between the internal nodes. |
| [VCCS](vccs.md) | Voltage-controlled current source: I(a->b) = gm * (V(ctrlB)-V(ctrlA)). |
| [VCVS](vcvs.md) | Voltage-controlled voltage source: V(b)-V(a) = gain * (V(ctrlB)-V(ctrlA)). |
| [VoltageSource](voltage-source.md) | Two-terminal base. The ideal element sits between internal nodes: a
--[ESL]--[ESR]-- ideal -- b, with EPC across the ideal element. Subclasses
implement stampIdeal between the internal nodes. |
| [ZenerDiode](zener-diode.md) | Zener diode: forward Shockley plus reverse breakdown. |
| [DCMotor](dc-motor.md) | DC motor on a joint (revolute for a wheel/hinge, the joint's relative angular
velocity is the shaft speed; or prismatic for a voice coil): winding
resistance plus back-EMF ke * omegaRel electrically, torque or force kt *
current applied equal-and- opposite to the joint's two bodies after each
circuit step. Run the circuit via AnalogCircuitPlugin so torque lands
before the physics velocity solver. Does not simulate cogging or torque
ripple due to a commutator or iron rotor. |
| [InductorGroup](inductor-group.md) | Shared companion model for a group of inductors (a lone inductor is a group
of one): v = L di/dt, theta method, stamped as G = theta_dt_L^-1 plus history
current sources. |
| [CoupledInductors](coupled-inductors.md) | Pairwise coupling between two Inductors: v1 = L1 di1/dt + M di2/dt with M = k
sqrt(L1 L2). Couplings compose: an inductor may appear in many pairs, and the
connected group (found by graph walk at stamp time) is stamped as one coupled
system. coupling is mutable for proximity systems. |k| is clamped below 1;
negative k reverses the dot. Coupling an inductor to itself is a no-op, and
coupling the same pair twice forwards to the existing pair instead of
double-registering. Removing this component unregisters the coupling. |