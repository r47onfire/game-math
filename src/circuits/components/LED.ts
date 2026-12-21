import { max } from "lib0/math";
import { NodeName, StampContext } from "../Circuit";
import { Parasitics } from "../Component";
import { Color_fromWavelengthNm } from "../../color";
import { Diode } from "./Diode";

/**
 * LED / photodiode: the same junction both ways. Forward-biased it emits
 * (brightness follows current); illuminated it generates a reverse photocurrent
 * proportional to light -- an LED makes a crappy photodiode and a photodiode
 * makes a crappy LED.
 */
export class LED extends Diode {
    /** Incident light, 0..1 (game sets this; >1 extrapolates). */
    light = 0;
    /** Emission wavelength at 300K, nm (red = ~700). */
    wavelength = 700;
    /** Wavelength temperature coefficient, nm/K (cooling blue-shifts). */
    wavelengthTempco = 0.25;
    constructor(
        a: NodeName,
        b: NodeName,
        public forwardVoltage = 2,
        /** Photocurrent at light = 1, amps. */
        public maxPhotocurrent = 1e-3,
        parasitics: Parasitics = {},
    ) {
        // Is chosen so Shockley current is ~10mA at forwardVoltage.
        super(a, b, 0.01 * Math.exp(-forwardVoltage / 0.02585), 0.02585, {
            esr: 5,
            ...parasitics,
        });
    }
    protected stampIdeal(ctx: StampContext, a: NodeName, b: NodeName) {
        super.stampIdeal(ctx, a, b);
        const photocurrent = max(0, this.light) * this.maxPhotocurrent;
        if (photocurrent > 0) ctx.currentSource(a, b, -photocurrent);
    }
    /** Emission wavelength at the current temperature, nm. */
    get currentWavelength() {
        return (
            this.wavelength + this.wavelengthTempco * (this.temperature - 300)
        );
    }
    /** 0..1-ish brightness from forward current (10mA = 1). Read after step. */
    get brightness() {
        return max(0, this.current) / 0.01;
    }
}

/** Photodiode is the same component, usually reverse-biased. */
export { LED as Photodiode };
