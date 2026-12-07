// Drum & bass voices for TRACK 02 (SYNAPTIC ERROR). Kept apart from instruments.mjs so the
// TRACK 01 render stays bit-identical. Deterministic like everything else in tools/dsp.
import { SR, TAU, clamp, mtof, cents, rng, addMono, addStereo, polyblep } from './core.mjs';
import { Biquad, SVF, OnePole } from './filters.mjs';

const secToS = s => Math.round(s * SR);

// ---------------------------------------------------------------------------
// REESE BASS — two pairs of detuned saws (slow beating = the "moving" reese), one pair per
// channel, through a resonant lowpass driven by cutoffAt(absolute seconds), then saturated.
// The sub (instruments.sub) carries everything below ~90 Hz; the bus is high-passed there.
export function reese(bus, t0, dur, midi, vel, { gain = 0.14, cutoffAt = () => 900, q = 1.15, drive = 2.2, seed = 29 } = {}) {
  const f = mtof(midi), len = secToS(dur + 0.04), off = secToS(dur);
  const rnd = rng(seed * 6151 + midi * 17 + Math.round(t0 * 1000));
  const det = [cents(-16), cents(7), cents(16), cents(-7)];
  const ph = det.map(() => rnd());
  const L = new Float32Array(len), R = new Float32Array(len);
  const fl = new SVF(), fr = new SVF();
  for (let i = 0; i < len; i++) {
    let s = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const dt = f * det[k] / SR;
      ph[k] += dt; if (ph[k] >= 1) ph[k] -= 1;
      s[k] = 2 * ph[k] - 1 - polyblep(ph[k], dt);
    }
    if ((i & 31) === 0) { const fc = cutoffAt(t0 + i / SR); fl.set(fc, q); fr.set(fc * 1.03, q); }
    const e = Math.min(1, i / (0.004 * SR)) * (i < off ? 1 : Math.exp(-(i - off) / (0.012 * SR)));
    L[i] = Math.tanh(drive * fl.lp(0.6 * s[0] + 0.4 * s[1])) * e;
    R[i] = Math.tanh(drive * fr.lp(0.6 * s[2] + 0.4 * s[3])) * e;
  }
  addStereo(bus, L, R, secToS(t0), gain * vel);
}

// ---------------------------------------------------------------------------
// BREAK KICK — tighter and shorter than TRACK 01's kick, with a harder click (cuts through reese)
export function breakKick(bus, t0, vel, { gain = 0.9 } = {}) {
  const len = secToS(0.3), buf = new Float64Array(len);
  const rnd = rng(31 + Math.round(t0 * 1000));
  const hp = new OnePole(3200, 'hp');
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 52 + 170 * Math.exp(-t / 0.018) + 30 * Math.exp(-t / 0.07);
    ph += TAU * f / SR;
    const env = Math.min(1, t / 0.0012) * Math.exp(-t / 0.16) * (t > 0.24 ? Math.max(0, 1 - (t - 0.24) / 0.06) : 1);
    const click = hp.tick(rnd() * 2 - 1) * Math.min(1, t / 0.0004) * Math.exp(-t / 0.0018) * 0.45;
    buf[i] = Math.tanh(2.6 * (Math.sin(ph) * env + click)) * 0.9;
  }
  addMono(bus, buf, secToS(t0), gain * vel, 0);
}

// ---------------------------------------------------------------------------
// BREAK SNARE — the D&B crack: a pitched body (≈ 230 Hz) + a bright band of noise around 5 kHz.
// Ghost notes are short and dark; rolls are shorter still.
export function breakSnare(bus, t0, vel, { gain = 0.55, ghost = false, roll = false, seed = 37 } = {}) {
  const len = secToS(ghost || roll ? 0.12 : 0.3);
  const L = new Float32Array(len), R = new Float32Array(len);
  const rl = rng(seed + Math.round(t0 * 1000)), rr = rng(seed * 5 + Math.round(t0 * 1000));
  const bpL = new Biquad('bp', ghost ? 2600 : 5200, 0.8), bpR = new Biquad('bp', ghost ? 2600 : 5200, 0.8);
  const hpL = new Biquad('hp', 900, 0.7), hpR = new Biquad('hp', 900, 0.7);
  const nt = ghost ? 0.03 : roll ? 0.045 : 0.11;
  let p1 = 0, p2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    p1 += TAU * 232 * (1 + 0.6 * Math.exp(-t / 0.008)) / SR; p2 += TAU * 410 / SR;
    const body = (Math.sin(p1) * Math.exp(-t / 0.05) * 0.6 + Math.sin(p2) * Math.exp(-t / 0.03) * 0.25) * (ghost ? 0.5 : 1);
    const ne = Math.min(1, t / 0.0008) * Math.exp(-t / nt);
    const nl = (bpL.tick(rl() * 2 - 1) * 1.6 + hpL.tick(rl() * 2 - 1) * 0.5) * ne;
    const nr = (bpR.tick(rr() * 2 - 1) * 1.6 + hpR.tick(rr() * 2 - 1) * 0.5) * ne;
    L[i] = Math.tanh(1.8 * (body + nl)); R[i] = Math.tanh(1.8 * (body + nr));
  }
  addStereo(bus, L, R, secToS(t0), gain * vel);
}

// ---------------------------------------------------------------------------
// RIDE — six inharmonic square partials (metallic), bell-ish attack, long shimmer
const RIDE_F = [312, 449, 573, 701, 857, 1043];
export function ride(bus, t0, vel, { gain = 0.11, p = 0.35 } = {}) {
  const len = secToS(0.9), buf = new Float64Array(len);
  const hp = new Biquad('hp', 5200, 0.7), bp = new Biquad('bp', 8200, 0.9);
  const ph = RIDE_F.map(() => 0);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    let x = 0;
    for (let k = 0; k < 6; k++) { ph[k] += RIDE_F[k] * 7.3 / SR; if (ph[k] >= 1) ph[k] -= 1; x += ph[k] < 0.5 ? 1 : -1; }
    const e = Math.min(1, t / 0.0005) * (0.35 * Math.exp(-t / 0.012) + 0.65 * Math.exp(-t / 0.42));
    buf[i] = (bp.tick(x / 6) * 0.6 + hp.tick(x / 6) * 0.4) * e;
  }
  addMono(bus, buf, secToS(t0), gain * vel, p);
}

// ---------------------------------------------------------------------------
// TAPE STOP — the whole mix slows to a halt over [a, b] (playback rate 1 → 0, quadratic), then
// holds digital silence until `silentUntil`. Times in seconds.
export function tapeStop(bus, a, b, silentUntil = b) {
  const s0 = Math.round(a * SR), s1 = Math.min(bus.n, Math.round(b * SR)), s2 = Math.min(bus.n, Math.round(silentUntil * SR));
  const n = s1 - s0, srcL = bus.L.slice(s0, s1), srcR = bus.R.slice(s0, s1);
  let pos = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n, rate = (1 - u) ** 2;
    const i0 = Math.floor(pos), fr = pos - i0;
    const l = i0 + 1 < n ? srcL[i0] * (1 - fr) + srcL[i0 + 1] * fr : 0;
    const r = i0 + 1 < n ? srcR[i0] * (1 - fr) + srcR[i0 + 1] * fr : 0;
    const e = Math.min(1, (n - i) / (0.01 * SR));
    bus.L[s0 + i] = l * e; bus.R[s0 + i] = r * e;
    pos += rate;
  }
  for (let i = s1; i < s2; i++) { bus.L[i] = 0; bus.R[i] = 0; }
}

/** Mixes `src` into `dst` only inside [a, b) seconds. */
export function mixWindow(src, dst, a, b, gain = 1) {
  const s0 = Math.max(0, Math.round(a * SR)), s1 = Math.min(src.n, Math.round(b * SR));
  for (let i = s0; i < s1; i++) { dst.L[i] += src.L[i] * gain; dst.R[i] += src.R[i] * gain; }
}

export { clamp };
