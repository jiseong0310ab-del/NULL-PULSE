// TRACK 04 — ZERO DIVISION voices and effects. Deterministic pure JS; built on the shared DSP
// primitives (core, filters) without changing them. Every sound here is new to the album:
//
//   glitchPiano    inharmonic two-string additive piano, hammer noise, two-stage decay, then the
//                  "division" damage: bit depth halved (8 → 4 bit) and sample-hold decimation
//   hardcoreKick   pitch-dropped sine (330 → 55 Hz) with a click, driven into tanh clipping
//   breakSnare     two-mode shell + band-limited noise + snap, soft-clipped; ghost and roll forms
//   clap, metalHat, ride, crash   808-style square-cluster metal and multi-burst clap
//   divisionLead   band-limited pulse, duty 50 → 25 → 12.5 % (the timbre itself is divided), 3-voice
//                  unison, keytracked SVF with an envelope, delayed vibrato
//   reeseBass / subBass   offbeat hardcore bass: detuned saw pair + clean sine sub
//   pwmPad         slow pulse-width-modulated ensemble pad
//   stab           resonant saw-stack chord stab
//   glassArp       2-op FM pluck with an inharmonic 3.5 ratio
//   lightBell      the D6 "light" inherited from AFTERLIGHT: inharmonic glass partials, slow beat
//   FX             riser, impact, reverse crash, noise burst, glitch tick
//   processing     recursiveStutter (slices repeated 2×, 4×, 8×…), tapeCollapse (tape stop +
//                  bit collapse into a single sample), granularFreeze (1/8-length grains)
//   mastering      truePeakLimiter: the shared limiter's look-ahead design with a 4× oversampled
//                  (inter-sample) detector — kept here, not in the shared effects.mjs (no RFC needed;
//                  a candidate for a shared opt-in later)
import { SR, TAU, clamp, mtof, rng, pan, polyblep } from './core.mjs';
import { Biquad, SVF } from './filters.mjs';

const exp = Math.exp, sin = Math.sin, tanh = Math.tanh;
const at = t0 => Math.round(t0 * SR);

/** Add a mono buffer into a stereo bus with an equal-power pan (positions outside the bus are dropped). */
function put(bus, buf, i0, gain, p = 0) {
  const [gl, gr] = pan(p), end = Math.min(bus.n, i0 + buf.length);
  for (let i = Math.max(0, i0); i < end; i++) { const x = buf[i - i0] * gain; bus.L[i] += x * gl; bus.R[i] += x * gr; }
}
function put2(bus, l, r, i0, gain) {
  const end = Math.min(bus.n, i0 + l.length);
  for (let i = Math.max(0, i0); i < end; i++) { bus.L[i] += l[i - i0] * gain; bus.R[i] += r[i - i0] * gain; }
}

// ------------------------------------------------------------------------------------------ PIANO
/**
 * Glitch piano. Additive strings (partials f_n = n·f0·√(1 + B n²)), two detuned strings for the low
 * partials, decay faster for higher partials, a prompt + aftersound two-stage envelope, damper on
 * release. `crush` 0–5 removes bits (0 = clean, 5 = 4-bit), `hold` > 1 sample-holds (decimation).
 */
export function glitchPiano(bus, t0, dur, midi, vel, { seed = 1, crush = 0, hold = 1, p = null, gain = 0.32 } = {}) {
  const f0 = mtof(midi), R = rng(seed * 7919 + midi);
  const B = 0.00022 * 2 ** ((midi - 45) / 13);
  const tau0 = 3.2 * 2 ** (-(midi - 57) / 22);
  const release = 0.1 + 0.08 * (midi < 60 ? 1 : 0);
  const len = Math.round(Math.min(dur + release * 6, dur + tau0 * 1.2 + 0.2, 6) * SR) + 1;
  const out = new Float64Array(len);
  const P = Math.max(4, Math.min(26, Math.floor(15000 / f0)));
  const bright = 0.55 + 0.45 * vel;
  const strike = 0.118 + R() * 0.01; // hammer position: suppresses partials near n ≈ 1/strike
  const relAt = Math.round(dur * SR), relK = exp(-1 / (release * SR));
  for (let n = 1; n <= P; n++) {
    const fn = n * f0 * Math.sqrt(1 + B * n * n);
    if (fn > SR * 0.45) break;
    let amp = (1 / n ** 1.05) * Math.abs(sin(Math.PI * n * strike)) * bright ** (n * 0.18);
    if (amp < 1e-4) continue;
    const tauN = tau0 / (1 + 0.075 * n ** 1.35);
    const kp = exp(-1 / (tauN * 0.28 * SR)), ka = exp(-1 / (tauN * 1.7 * SR));
    const strings = n <= 9 ? 2 : 1;
    for (let s = 0; s < strings; s++) {
      const det = strings === 2 ? (s ? 1 : -1) * (0.35 + 0.05 * n) : 0; // cents
      const w = TAU * fn * 2 ** (det / 1200) / SR;
      const cw = Math.cos(w), sw = Math.sin(w);
      let c = Math.cos(R() * TAU), q = Math.sin(R() * TAU), ep = 0.62 * amp / strings, ea = 0.38 * amp / strings, damp = 1;
      for (let i = 0; i < len; i++) {
        const nc = c * cw - q * sw; q = c * sw + q * cw; c = nc;
        if (i >= relAt) damp *= relK;
        out[i] += q * (ep + ea) * damp;
        ep *= kp; ea *= ka;
        if (damp < 1e-4 || ep + ea < 1e-6) break;
      }
    }
  }
  // hammer: a 6 ms band-limited thud and felt noise
  const hammer = Math.round(0.006 * SR), lp = new Biquad('lp', Math.min(9000, f0 * 7), 0.7);
  for (let i = 0; i < hammer && i < len; i++) out[i] += lp.tick((R() * 2 - 1) * 0.22 * vel * (1 - i / hammer) ** 2);
  // attack ramp (1.5 ms) — removes the phase-start click of the partials
  const ramp = Math.round(0.0015 * SR);
  for (let i = 0; i < ramp && i < len; i++) out[i] *= i / ramp;
  // ---- division damage: bit depth and sample-hold
  if (crush > 0 || hold > 1) {
    let peak = 1e-9; for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
    const bits = [16, 8, 7, 6, 5, 4][clamp(crush, 0, 5)], q = 2 ** (bits - 1), mix = crush > 0 ? 0.55 + 0.08 * crush : 0.6;
    let held = 0;
    const smooth = new Biquad('lp', 11000, 0.7);
    for (let i = 0; i < len; i++) {
      if (i % hold === 0) held = Math.round(out[i] / peak * q) / q * peak;
      out[i] = smooth.tick(out[i] * (1 - mix) + held * mix);
    }
  }
  put(bus, out, at(t0), gain * vel, p ?? clamp((midi - 64) / 34, -0.62, 0.62));
}

// ------------------------------------------------------------------------------------------ DRUMS
/** Hardcore kick: 330 → `tune` Hz pitch drop, click, tanh drive. Fundamental 55 Hz (spec 50–60). */
export function hardcoreKick(bus, t0, vel, { gain = 0.9, tune = 55, drive = 3.4, decay = 0.24, seed = 5 } = {}) {
  const len = Math.round((decay * 1.9 + 0.05) * SR), out = new Float64Array(len), R = rng(seed);
  let ph = 0;
  const norm = tanh(drive), lp = new Biquad('lp', 7200, 0.6), hp = new Biquad('hp', 2400, 0.7);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = tune + (330 - tune) * exp(-t / 0.027) + 1800 * exp(-t / 0.0022);
    ph += TAU * f / SR;
    const env = (1 - exp(-t / 0.0007)) * exp(-t / decay) * (1 + 0.35 * exp(-t / 0.018));
    const body = sin(ph) * env;
    const click = hp.tick(R() * 2 - 1) * exp(-t / 0.0016) * 0.32;
    out[i] = lp.tick(tanh(drive * (body + click)) / norm);
  }
  // 3 ms fade at the end of the tail
  const f = Math.round(0.003 * SR); for (let i = 0; i < f; i++) out[len - 1 - i] *= i / f;
  put(bus, out, at(t0), gain * vel, 0);
}

/** Break snare: two shell modes, filtered noise, a snap; soft clipped. */
export function breakSnare(bus, t0, vel, { gain = 0.5, ghost = false, roll = false, soft = false, seed = 11 } = {}) {
  const tail = ghost ? 0.06 : roll ? 0.075 : soft ? 0.11 : 0.15;
  const len = Math.round((tail * 3.2 + 0.02) * SR), R = rng(seed);
  const L = new Float64Array(len), Rr = new Float64Array(len);
  const bpL = new Biquad('bp', 3900, 0.75), bpR = new Biquad('bp', 4300, 0.75), hpL = new Biquad('hp', 950, 0.7), hpR = new Biquad('hp', 950, 0.7);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    p1 += TAU * 184 * (1 + 0.32 * exp(-t / 0.009)) / SR; p2 += TAU * 331 * (1 + 0.2 * exp(-t / 0.007)) / SR;
    const shell = (sin(p1) * exp(-t / 0.075) * 0.62 + sin(p2) * exp(-t / 0.045) * 0.3) * (ghost ? 0.5 : 1);
    const env = exp(-t / tail) * (1 + 1.6 * exp(-t / 0.0025));
    const nl = hpL.tick(bpL.tick(R() * 2 - 1)) * env, nr = hpR.tick(bpR.tick(R() * 2 - 1)) * env;
    L[i] = tanh(1.5 * (shell + nl * 1.25)); Rr[i] = tanh(1.5 * (shell + nr * 1.25));
  }
  put2(bus, L, Rr, at(t0), gain * vel);
}

/** Clap: four bursts 9 ms apart, then a short room tail, band-passed. */
export function clap(bus, t0, vel, { gain = 0.34, seed = 17 } = {}) {
  const len = Math.round(0.26 * SR), R = rng(seed), L = new Float64Array(len), Rr = new Float64Array(len);
  const bl = new Biquad('bp', 1250, 1.1), br = new Biquad('bp', 1420, 1.1);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    let env = 0;
    for (let k = 0; k < 4; k++) { const tk = t - k * 0.0092; if (tk >= 0) env = Math.max(env, exp(-tk / (k === 3 ? 0.06 : 0.0045))); }
    L[i] = bl.tick(R() * 2 - 1) * env * 1.8; Rr[i] = br.tick(R() * 2 - 1) * env * 1.8;
  }
  put2(bus, L, Rr, at(t0), gain * vel);
}

const METAL = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
function metal(len, scale, R) {
  const out = new Float64Array(len), ph = METAL.map(() => R());
  const inc = METAL.map(f => f * scale / SR);
  for (let i = 0; i < len; i++) {
    let s = 0;
    for (let k = 0; k < 6; k++) { ph[k] += inc[k]; if (ph[k] >= 1) ph[k] -= 1; s += ph[k] < 0.5 ? 1 : -1; }
    out[i] = s / 6;
  }
  return out;
}
/** Hats: an 808-style square cluster through band-pass + high-pass, with a little noise. */
export function metalHat(bus, t0, vel, { gain = 0.2, open = false, seed = 23, p = 0.22 } = {}) {
  const tau = open ? 0.16 : 0.024, len = Math.round(tau * 5 * SR), R = rng(seed);
  const m = metal(len, 1.6, R), bp = new Biquad('bp', open ? 9200 : 10400, 1.0), hp = new Biquad('hp', 7200, 0.7);
  for (let i = 0; i < len; i++) { const t = i / SR; m[i] = hp.tick(bp.tick(m[i] * 0.8 + (R() * 2 - 1) * 0.35)) * exp(-t / tau) * (1 - exp(-t / 0.0004)); }
  put(bus, m, at(t0), gain * vel, p);
}
export function ride(bus, t0, vel, { gain = 0.16, seed = 29 } = {}) {
  const len = Math.round(1.1 * SR), R = rng(seed), m = metal(len, 2.3, R);
  const bp = new Biquad('bp', 6400, 0.9), hp = new Biquad('hp', 3800, 0.7);
  let pp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR; pp += TAU * 3120 / SR;
    m[i] = hp.tick(bp.tick(m[i])) * exp(-t / 0.42) + sin(pp) * 0.18 * exp(-t / 0.22);
  }
  put(bus, m, at(t0), gain * vel, 0.32);
}
export function crash(bus, t0, vel, { gain = 0.2, seed = 31, reverse = false, len: lenSec = 2.6 } = {}) {
  const len = Math.round(lenSec * SR), R = rng(seed), L = new Float64Array(len), Rr = new Float64Array(len);
  const ml = metal(len, 3.1, R), mr = metal(len, 3.27, R);
  const hl = new Biquad('hp', 2600, 0.7), hr = new Biquad('hp', 2800, 0.7), sl = new Biquad('highshelf', 8000, 0.7, -3), sr2 = new Biquad('highshelf', 8000, 0.7, -3);
  for (let i = 0; i < len; i++) {
    const t = (reverse ? len - 1 - i : i) / SR, env = exp(-t / (lenSec * 0.36)) * (1 - exp(-t / 0.002));
    L[i] = sl.tick(hl.tick((R() * 2 - 1) * 0.7 + ml[i] * 0.5)) * env;
    Rr[i] = sr2.tick(hr.tick((R() * 2 - 1) * 0.7 + mr[i] * 0.5)) * env;
  }
  put2(bus, L, Rr, at(reverse ? t0 - lenSec : t0), gain * vel);
}
/** A single short tick: the NULL section's only percussion. */
export function glitchTick(bus, t0, vel, { gain = 0.22, p = 0 } = {}) {
  const len = Math.round(0.03 * SR), out = new Float64Array(len);
  let ph = 0;
  for (let i = 0; i < len; i++) { ph += TAU * 4200 / SR; out[i] = (i < 2 ? 1 : 0) * 0.6 + sin(ph) * exp(-i / SR / 0.004) * 0.5; }
  put(bus, out, at(t0), gain * vel, p);
}

// ------------------------------------------------------------------------------------------ LEAD
const pulseBlep = (ph, d, dt) => {
  // band-limited pulse = saw(ph) − saw(ph + d)
  let a = 2 * ph - 1 - polyblep(ph, dt);
  let p2 = ph + d; if (p2 >= 1) p2 -= 1;
  a -= 2 * p2 - 1 - polyblep(p2, dt);
  return a;
};
/**
 * The division synth. `duty` 0.5 / 0.25 / 0.125 — each section halves the pulse. Three unison
 * voices (−9, 0, +9 cents) spread L/C/R, an optional octave layer, keytracked low-pass with a
 * pluck envelope, ADSR, delayed vibrato on long notes, light drive.
 */
export function divisionLead(bus, t0, dur, midi, vel, { duty = 0.5, cutoff = 3200, octave = false, seed = 41, gain = 0.15 } = {}) {
  const R = rng(seed), rel = 0.09, len = Math.round((dur + rel * 5) * SR), relAt = Math.round(dur * SR);
  const L = new Float64Array(len), Rr = new Float64Array(len);
  const voices = [[-9, -0.6], [0, 0], [9, 0.6], ...(octave ? [[1200 - 4, -0.3], [1200 + 4, 0.3]] : [])];
  const f0 = mtof(midi), key = 2 ** ((midi - 72) / 24);
  const fl = new SVF(), fr = new SVF();
  const ph = voices.map(() => R()), gl = voices.map(([, p]) => pan(p));
  let env = 0, relEnv = 1;
  const vib = dur > 0.3;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    // ADSR: 4 ms attack, 120 ms decay to 0.72, 90 ms release
    env = t < 0.004 ? t / 0.004 : 0.72 + 0.28 * exp(-(t - 0.004) / 0.12);
    if (i >= relAt) relEnv *= exp(-1 / (rel * SR));
    const vibAmt = vib ? clamp((t - 0.18) / 0.25, 0, 1) * 0.11 : 0;
    const mod = 2 ** (vibAmt * sin(TAU * 5.3 * t) / 12);
    let l = 0, r = 0;
    for (let v = 0; v < voices.length; v++) {
      const f = f0 * 2 ** (voices[v][0] / 1200) * mod, dt = f / SR;
      ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
      const x = pulseBlep(ph[v], duty, dt) * (v >= 3 ? 0.45 : 1);
      l += x * gl[v][0]; r += x * gl[v][1];
    }
    if ((i & 15) === 0) {
      const fc = clamp(cutoff * key * (1 + 2.4 * exp(-t / 0.07)), 200, 16000);
      fl.set(fc, 1.05); fr.set(fc, 1.05);
    }
    const a = env * relEnv * vel;
    L[i] = tanh(1.35 * fl.lp(l * 0.5)) * a; Rr[i] = tanh(1.35 * fr.lp(r * 0.5)) * a;
  }
  put2(bus, L, Rr, at(t0), gain);
}

// ------------------------------------------------------------------------------------------ BASS
/** Clean sine sub with a whisper of 2nd harmonic. */
export function subBass(bus, t0, dur, midi, vel, { gain = 0.42, attack = 0.003, release = 0.05 } = {}) {
  const f = mtof(midi), len = Math.round((dur + release * 5) * SR), relAt = Math.round(dur * SR), out = new Float64Array(len);
  let ph = 0, g = 1;
  for (let i = 0; i < len; i++) {
    const t = i / SR; ph += TAU * f / SR;
    if (i >= relAt) g *= exp(-1 / (release * SR));
    out[i] = tanh(1.15 * sin(ph)) * Math.min(1, t / attack) * g;
  }
  put(bus, out, at(t0), gain * vel, 0);
}
/** Offbeat reese: detuned saw pair at the root and an octave, filtered and driven. */
export function reeseBass(bus, t0, dur, midi, vel, { gain = 0.16, cutoff = 1150, seed = 53 } = {}) {
  const R = rng(seed), len = Math.round((dur + 0.08) * SR), relAt = Math.round(dur * SR);
  const L = new Float64Array(len), Rr = new Float64Array(len), fl = new SVF(), fr = new SVF();
  const det = [[-13, 0, -0.25], [13, 0, 0.25], [-6, 12, -0.15], [6, 12, 0.15]];
  const ph = det.map(() => R()), f0 = mtof(midi);
  let g = 1;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    if (i >= relAt) g *= exp(-1 / (0.018 * SR));
    let l = 0, r = 0;
    for (let k = 0; k < 4; k++) {
      const f = f0 * 2 ** ((det[k][0] + det[k][1] * 100) / 1200), dt = f / SR;
      ph[k] += dt; if (ph[k] >= 1) ph[k] -= 1;
      const x = (2 * ph[k] - 1 - polyblep(ph[k], dt)) * (k < 2 ? 1 : 0.55);
      const [a, b] = pan(det[k][2]); l += x * a; r += x * b;
    }
    if ((i & 15) === 0) { const fc = cutoff * (1 + 1.6 * exp(-t / 0.045)); fl.set(fc, 1.3); fr.set(fc, 1.3); }
    const env = Math.min(1, t / 0.002) * exp(-t / 0.22) * g * vel;
    L[i] = tanh(2.1 * fl.lp(l * 0.5)) * env; Rr[i] = tanh(2.1 * fr.lp(r * 0.5)) * env;
  }
  put2(bus, L, Rr, at(t0), gain);
}

// ------------------------------------------------------------------------------------------ PAD / STAB / ARP / BELL
/** Slow PWM ensemble: three pulses per note with independent width LFOs, low-passed. */
export function pwmPad(bus, t0, dur, notes, { attack = 0.45, release = 1.2, gain = 0.05, bright = 2400, seed = 61 } = {}) {
  const R = rng(seed), len = Math.round((dur + release * 4) * SR), relAt = Math.round(dur * SR);
  const L = new Float64Array(len), Rr = new Float64Array(len), fl = new SVF(), fr = new SVF();
  fl.set(bright, 0.7); fr.set(bright, 0.7);
  const vs = notes.flatMap((m, ni) => [-7, 0, 7].map((c, k) => ({ f: mtof(m) * 2 ** (c / 1200), ph: R(), lfo: R(), rate: 0.17 + 0.09 * k + 0.03 * ni, p: (k - 1) * 0.7 + (ni % 2 ? 0.1 : -0.1) })));
  const gains = vs.map(v => pan(v.p));
  let g = 1;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    if (i >= relAt) g *= exp(-1 / (release * SR));
    let l = 0, r = 0;
    for (let k = 0; k < vs.length; k++) {
      const v = vs[k], dt = v.f / SR;
      v.ph += dt; if (v.ph >= 1) v.ph -= 1;
      const d = 0.5 + 0.32 * sin(TAU * (v.lfo + v.rate * t));
      const x = pulseBlep(v.ph, d, dt);
      l += x * gains[k][0]; r += x * gains[k][1];
    }
    const env = (1 - exp(-t / attack)) * g;
    L[i] = fl.lp(l) * env; Rr[i] = fr.lp(r) * env;
  }
  put2(bus, L, Rr, at(t0), gain / Math.sqrt(notes.length));
}
/** Resonant saw-stack stab: a fast 7 kHz → 900 Hz filter zap, 110 ms decay. */
export function stab(bus, t0, dur, notes, vel, { gain = 0.1, seed = 71 } = {}) {
  const R = rng(seed), len = Math.round((dur + 0.18) * SR), relAt = Math.round(dur * SR);
  const L = new Float64Array(len), Rr = new Float64Array(len), fl = new SVF(), fr = new SVF();
  const vs = notes.flatMap((m, ni) => [-10, 10].map((c, k) => ({ f: mtof(m) * 2 ** (c / 1200), ph: R(), p: (k ? 0.45 : -0.45) * (0.6 + 0.2 * ni) })));
  const gains = vs.map(v => pan(v.p));
  let g = 1;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    if (i >= relAt) g *= exp(-1 / (0.03 * SR));
    let l = 0, r = 0;
    for (let k = 0; k < vs.length; k++) {
      const v = vs[k], dt = v.f / SR;
      v.ph += dt; if (v.ph >= 1) v.ph -= 1;
      const x = 2 * v.ph - 1 - polyblep(v.ph, dt);
      l += x * gains[k][0]; r += x * gains[k][1];
    }
    if ((i & 15) === 0) { const fc = 900 + 6100 * exp(-t / 0.032); fl.set(fc, 2.1); fr.set(fc, 2.1); }
    const env = Math.min(1, t / 0.001) * exp(-t / 0.11) * g * vel;
    L[i] = tanh(1.8 * fl.lp(l / vs.length * 2)) * env; Rr[i] = tanh(1.8 * fr.lp(r / vs.length * 2)) * env;
  }
  put2(bus, L, Rr, at(t0), gain);
}
/** 2-op FM glass pluck, modulator ratio 3.5 (inharmonic), index falling 2.8 → 0.25. */
export function glassArp(bus, t0, midi, vel, { gain = 0.1, p = 0, seed = 83 } = {}) {
  const f = mtof(midi), len = Math.round(0.6 * SR), out = new Float64Array(len), R = rng(seed);
  let pc = R() * TAU, pm = R() * TAU;
  for (let i = 0; i < len; i++) {
    const t = i / SR; pc += TAU * f / SR; pm += TAU * f * 3.5 / SR;
    const I = 2.8 * exp(-t / 0.05) + 0.25;
    out[i] = sin(pc + I * sin(pm)) * Math.min(1, t / 0.0015) * exp(-t / 0.17);
  }
  put(bus, out, at(t0), gain * vel, p);
}
/** The light: inharmonic glass partials, slow detuned beating, long ring. */
export function lightBell(bus, t0, dur, midi, vel, { gain = 0.16, seed = 97 } = {}) {
  const f = mtof(midi), ring = Math.max(1.4, dur), len = Math.round((ring + 3) * SR), R = rng(seed);
  const L = new Float64Array(len), Rr = new Float64Array(len);
  const parts = [[1, 1, 1], [2.756, 0.42, 0.55], [5.404, 0.18, 0.32], [8.933, 0.07, 0.2]];
  for (const [ratio, a, decayK] of parts) {
    if (f * ratio > SR * 0.45) continue;
    for (const [cents, side] of [[-1.6, -1], [1.6, 1]]) {
      const w = TAU * f * ratio * 2 ** (cents / 1200) / SR;
      let ph = R() * TAU;
      const tau = ring * 0.9 * decayK, [gl, gr] = pan(side * 0.35);
      for (let i = 0; i < len; i++) {
        ph += w;
        const t = i / SR, x = sin(ph) * a * Math.min(1, t / 0.004) * exp(-t / tau) * 0.5;
        L[i] += x * gl; Rr[i] += x * gr;
      }
    }
  }
  put2(bus, L, Rr, at(t0), gain * vel);
}

// ------------------------------------------------------------------------------------------ FX
export function riser(bus, t0, t1, { amount = 1, gain = 0.14, seed = 101 } = {}) {
  const len = Math.round((t1 - t0) * SR), R = rng(seed), L = new Float64Array(len), Rr = new Float64Array(len);
  const fl = new SVF(), fr = new SVF();
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const u = i / len, fc = 250 * 2 ** (u * 5.4);
    if ((i & 15) === 0) { fl.set(fc, 2.4); fr.set(fc * 1.06, 2.4); }
    ph += TAU * 110 * 2 ** (u * 3 * amount) / SR;
    const saw = ((ph / TAU) % 1) * 2 - 1, env = u ** 1.7 * amount;
    L[i] = (fl.bp(R() * 2 - 1) * 1.4 + saw * 0.12) * env; Rr[i] = (fr.bp(R() * 2 - 1) * 1.4 + saw * 0.12) * env;
  }
  put2(bus, L, Rr, at(t0), gain);
}
export function impact(bus, t0, size = 1, { gain = 0.5, seed = 113 } = {}) {
  const len = Math.round(1.6 * SR), R = rng(seed), out = new Float64Array(len), lp = new SVF();
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR; ph += TAU * (32 + 70 * exp(-t / 0.09)) / SR;
    if ((i & 15) === 0) lp.set(200 + 5000 * exp(-t / 0.06), 0.8);
    // a 4 ms onset ramp: the body is the point; an instant full-scale noise edge is a click the MP3
    // encoder rings on (it set the decoded true peak at the drop downbeats)
    out[i] = tanh(1.6 * (sin(ph) * exp(-t / 0.5) + lp.lp(R() * 2 - 1) * exp(-t / 0.12) * 0.8)) * size * Math.min(1, t / 0.004);
  }
  put(bus, out, at(t0), gain, 0);
}
export function noiseBurst(bus, t0, len, vel, { gain = 0.12, seed = 127 } = {}) {
  const n = Math.round(len * SR), R = rng(seed), out = new Float64Array(n), bp = new Biquad('bp', 900 + R() * 6000, 2.5);
  for (let i = 0; i < n; i++) out[i] = bp.tick(R() * 2 - 1) * (i % 400 < 200 ? 1 : 0.3) * (1 - i / n);
  put(bus, out, at(t0), gain * vel, R() * 1.2 - 0.6);
}

// ------------------------------------------------------------------------------------------ PROCESSING
/**
 * Recursive stutter on [a, b) seconds: the first quarter of the window is played twice (½ of the
 * window), a sixteenth four times (¼), a sixty-fourth eight times (⅛) … `depth` levels; whatever
 * remains is silence — the remainder. Slices are frozen from the window's start.
 */
export function recursiveStutter(bus, a, b, depth = 3) {
  const s0 = at(a), s1 = Math.min(bus.n, at(b)), W = s1 - s0;
  const srcL = bus.L.slice(s0, s1), srcR = bus.R.slice(s0, s1), fade = Math.round(0.0015 * SR);
  let cur = s0;
  for (let k = 1; k <= depth; k++) {
    const part = Math.round(W / 2 ** k), reps = 2 ** k, sl = Math.max(8, Math.round(part / reps));
    for (let r = 0; r < reps && cur < s1; r++, cur += sl) for (let i = 0; i < sl && cur + i < s1; i++) {
      const e = Math.min(1, i / fade, (sl - i) / fade);
      bus.L[cur + i] = srcL[i] * e; bus.R[cur + i] = srcR[i] * e;
    }
  }
  for (let i = cur; i < s1; i++) { bus.L[i] = 0; bus.R[i] = 0; }
}
/** Tape stop over [a, b): playback slows to zero while bits drain away; one sample remains at b. */
export function tapeCollapse(bus, a, b, { click = 0.5 } = {}) {
  const s0 = at(a), s1 = Math.min(bus.n, at(b)), W = s1 - s0;
  const srcL = bus.L.slice(s0, s1), srcR = bus.R.slice(s0, s1);
  let pos = 0;
  for (let i = 0; i < W; i++) {
    const u = i / W, rate = (1 - u) ** 1.5;
    pos += rate;
    const j = Math.floor(pos), fr = pos - j;
    let l = j + 1 < W ? srcL[j] * (1 - fr) + srcL[j + 1] * fr : 0, r = j + 1 < W ? srcR[j] * (1 - fr) + srcR[j + 1] * fr : 0;
    const bits = 2 ** Math.max(1, 12 - 11 * u);
    l = Math.round(l * bits) / bits; r = Math.round(r * bits) / bits;
    const g = 1 - u ** 3;
    bus.L[s0 + i] = l * g; bus.R[s0 + i] = r * g;
  }
  if (s1 < bus.n) { bus.L[s1] += click; bus.R[s1] += click; } // the single sample
}
/** Freeze [a, b) of a bus into overlapping Hann grains of `grain` seconds cut from the window start. */
export function granularFreeze(bus, a, b, grain) {
  const s0 = at(a), s1 = Math.min(bus.n, at(b)), G = Math.round(grain * SR), hop = G >> 1;
  const srcL = bus.L.slice(s0, s0 + G), srcR = bus.R.slice(s0, s0 + G);
  // the original fades out with the falling half of the grain window while the first grain fades in
  for (let i = s0 + G - hop; i < s0 + G && i < s1; i++) { const w = 0.5 - 0.5 * Math.cos(TAU * (i - s0) / G); bus.L[i] *= w; bus.R[i] *= w; }
  for (let i = s0 + G; i < s1; i++) { bus.L[i] = 0; bus.R[i] = 0; }
  for (let g0 = s0 + G - hop; g0 < s1; g0 += hop) for (let i = 0; i < G && g0 + i < s1; i++) {
    const w = 0.5 - 0.5 * Math.cos(TAU * i / G);
    bus.L[g0 + i] += srcL[i] * w; bus.R[g0 + i] += srcR[i] * w;
  }
}

// ------------------------------------------------------------------------------------------ MASTERING
/**
 * Inter-sample peaks: the largest |value| at i + ¼, ½, ¾ by 4× windowed-sinc interpolation
 * (32 taps per phase — the estimator in tools/measure-audio.mjs). Only computed where a sample or
 * its neighbour exceeds `floor`; elsewhere 0.
 */
function interSamplePeaks(bus, floor) {
  const taps = 16, n = bus.n, out = new Float32Array(n);
  const kernel = [0.25, 0.5, 0.75].map(f => Float64Array.from({ length: 2 * taps }, (_, k) => {
    const x = k - taps + 1 - f, w = 0.5 + 0.5 * Math.cos(Math.PI * x / taps);
    return (x === 0 ? 1 : sin(Math.PI * x) / (Math.PI * x)) * w;
  }));
  for (const ch of [bus.L, bus.R]) for (let i = taps; i < n - taps; i++) {
    if (Math.abs(ch[i]) < floor && Math.abs(ch[i + 1]) < floor) continue;
    for (const k of kernel) {
      let v = 0;
      for (let j = 0; j < 2 * taps; j++) v += ch[i - taps + 1 + j] * k[j];
      const a = Math.abs(v);
      if (a > out[i]) out[i] = a;
    }
  }
  return out;
}

/**
 * True-peak limiter: same look-ahead / instant-attack / exponential-release design as the shared
 * `limiter` (tools/dsp/effects.mjs), but the gain each sample needs comes from the larger of its
 * own value and the inter-sample peaks after it, so the 4× oversampled peak stays under the ceiling.
 * The MP3 encoder still adds ≈ 1 dB of overshoot on top — the renderer budgets for it.
 */
export function truePeakLimiter(bus, { ceilingDb = -2, lookahead = 0.004, release = 0.06 } = {}) {
  const n = bus.n, c = 10 ** (ceilingDb / 20), La = Math.max(2, Math.round(lookahead * SR));
  const tp = interSamplePeaks(bus, 0.5 * c), req = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(bus.L[i]), Math.abs(bus.R[i]), tp[i]); req[i] = p > c ? c / p : 1; }
  const gmin = new Float32Array(n), dq = new Int32Array(n + La + 1); let h = 0, t = 0;
  for (let i = n - 1; i >= 0; i--) { // sliding-window minimum over [i, i + La]
    while (t > h && req[dq[t - 1]] >= req[i]) t--;
    dq[t++] = i;
    while (dq[h] > i + La) h++;
    gmin[i] = req[dq[h]];
  }
  const rc = exp(-1 / (release * SR)), ring = new Float32Array(La).fill(1);
  let g = 1, acc = La, ri = 0, minG = 1, over1 = 0, over3 = 0;
  for (let i = 0; i < n; i++) {
    g = gmin[i] < g ? gmin[i] : gmin[i] + (g - gmin[i]) * rc;
    acc += g - ring[ri]; ring[ri] = g; ri = (ri + 1) % La;
    const gg = Math.min(1, acc / La);
    if (gg < minG) minG = gg; if (gg < 0.891) over1++; if (gg < 0.708) over3++;
    bus.L[i] = clamp(bus.L[i] * gg, -c, c); bus.R[i] = clamp(bus.R[i] * gg, -c, c);
  }
  return { maxGrDb: -20 * Math.log10(minG), pctOver1dB: 100 * over1 / n, pctOver3dB: 100 * over3 / n };
}
