import { SR, clamp } from './core.mjs';

// RBJ biquad (Direct Form I, float64 state)
export class Biquad {
  constructor(type, freq, q = 0.7071, gainDb = 0) { this.set(type, freq, q, gainDb); this.x1 = this.x2 = this.y1 = this.y2 = 0; }
  set(type, freq, q = 0.7071, gainDb = 0) {
    const w = 2 * Math.PI * clamp(freq, 5, SR * 0.49) / SR, cw = Math.cos(w), sw = Math.sin(w);
    const A = 10 ** (gainDb / 40), alpha = sw / (2 * q);
    let b0, b1, b2, a0, a1, a2;
    switch (type) {
      case 'lp': b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case 'hp': b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case 'bp': b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case 'peak': b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A; break;
      case 'lowshelf': {
        const s = 2 * Math.sqrt(A) * alpha;
        b0 = A * ((A + 1) - (A - 1) * cw + s); b1 = 2 * A * ((A - 1) - (A + 1) * cw); b2 = A * ((A + 1) - (A - 1) * cw - s);
        a0 = (A + 1) + (A - 1) * cw + s; a1 = -2 * ((A - 1) + (A + 1) * cw); a2 = (A + 1) + (A - 1) * cw - s; break;
      }
      case 'highshelf': {
        const s = 2 * Math.sqrt(A) * alpha;
        b0 = A * ((A + 1) + (A - 1) * cw + s); b1 = -2 * A * ((A - 1) + (A + 1) * cw); b2 = A * ((A + 1) + (A - 1) * cw - s);
        a0 = (A + 1) - (A - 1) * cw + s; a1 = 2 * ((A - 1) - (A + 1) * cw); a2 = (A + 1) - (A - 1) * cw - s; break;
      }
      default: throw new Error(type);
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  tick(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y;
  }
  run(buf) { for (let i = 0; i < buf.length; i++) buf[i] = this.tick(buf[i]); return buf; }
}

export function eqStereo(bus, chain) { // chain: [[type,freq,q,gain], ...]
  for (const ch of [bus.L, bus.R]) for (const c of chain) new Biquad(...c).run(ch);
}

// Zero-delay-feedback state-variable filter (Simper). Smoothly modulatable.
export class SVF {
  constructor() { this.ic1 = 0; this.ic2 = 0; this.set(1000, 0.7071); }
  set(fc, q) {
    const g = Math.tan(Math.PI * clamp(fc, 10, SR * 0.47) / SR), k = 1 / q;
    this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  lp(v0) {
    const v3 = v0 - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2; return v2;
  }
  bp(v0) {
    const v3 = v0 - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2; return v1;
  }
  hp(v0) {
    const v3 = v0 - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2; return v0 - this.k * v1 - v2;
  }
}

// time-varying lowpass on a stereo bus; cutoffAt(tSec) evaluated every 32 samples
export function automatedLowpass(bus, cutoffAt, q = 0.7071, startSample = 0) {
  const fl = new SVF(), fr = new SVF();
  for (let i = 0; i < bus.n; i++) {
    if ((i & 31) === 0) { const fc = cutoffAt((i + startSample) / SR); fl.set(fc, q); fr.set(fc, q); }
    bus.L[i] = fl.lp(bus.L[i]); bus.R[i] = fr.lp(bus.R[i]);
  }
}

export class OnePole {
  constructor(fc, type = 'lp') { this.type = type; this.z = 0; this.setFc(fc); }
  setFc(fc) { this.a = Math.exp(-2 * Math.PI * fc / SR); }
  tick(x) { this.z = x * (1 - this.a) + this.z * this.a; return this.type === 'lp' ? this.z : x - this.z; }
}
