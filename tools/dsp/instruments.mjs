// Instrument voices. Each function renders one event into a Stereo bus.
import { SR, TAU, clamp, mtof, cents, rng, pan, addMono, addStereo, polyblep } from './core.mjs';
import { Biquad, SVF, OnePole } from './filters.mjs';

const secToS = s => Math.round(s * SR);

// ---------------------------------------------------------------------------
// PIANO — modal synthesis. Each partial is two slightly detuned "strings", each with a
// fast (prompt) and slow (after-sound) exponential decay → the double decay and gentle
// beating of a real piano. Partials are stretched by string inharmonicity (B), the
// hammer position removes the ~8th partial, velocity controls brightness.
export function piano(bus, t0, dur, midi, vel, seed = 1) {
  const f0 = mtof(midi), v = clamp(vel, 0.05, 1);
  const B = 0.00013 * 2 ** ((midi - 60) / 22);
  const tau1 = clamp(2.9 * (262 / f0) ** 0.58, 0.4, 7.5);
  const relTau = midi < 48 ? 0.24 : midi < 72 ? 0.14 : 0.1;
  const off = secToS(dur);
  const len = Math.min(off + secToS(relTau * 7), secToS(tau1 * 8)) + 64;
  const A = new Float64Array(len), Bf = new Float64Array(len);
  const tilt = 0.08 + 0.30 * (1 - v);
  const x0 = 0.1215;
  const maxF = Math.min(9500, SR * 0.45);
  let norm = 0;
  for (let n = 1; n <= 28; n++) {
    const fn = n * f0 * Math.sqrt(1 + B * n * n);
    if (fn > maxF) break;
    let a = Math.abs(Math.sin(Math.PI * n * x0)) / n ** 0.85 * Math.exp(-(n - 1) * tilt);
    a /= 1 + (fn / 5200) ** 2;
    norm += a;
    const tauS = tau1 / (1 + 0.10 * (n - 1) + (fn / 2600) ** 1.5);
    const tauF = tauS * 0.21;
    const d = cents(0.28 + 0.06 * n + (midi > 80 ? 0.4 : 0));
    const comps = [
      [fn * d, tauF, 0.62 * a, A], [fn * d, tauS, 0.38 * a, A],
      [fn / d, tauF, 0.62 * a, Bf], [fn / d, tauS, 0.38 * a, Bf],
    ];
    for (const [f, tau, amp, buf] of comps) {
      const r = Math.exp(-1 / (tau * SR)), w = TAU * f / SR;
      const c = r * Math.cos(w), s = r * Math.sin(w);
      let re = amp, im = 0;
      const m = Math.min(len, secToS(tau * 9));
      for (let i = 0; i < m; i++) { const nr = re * c - im * s; im = re * s + im * c; re = nr; buf[i] += im; }
    }
  }
  // hammer noise
  const rnd = rng(seed * 7919 + midi);
  const lp = new OnePole(1400 + 4200 * v);
  const hn = Math.min(len, secToS(0.03));
  for (let i = 0; i < hn; i++) {
    const e = Math.exp(-i / (0.0032 * SR));
    const x = lp.tick(rnd() * 2 - 1) * e * (0.05 + 0.10 * v) * norm;
    A[i] += x; Bf[i] += x;
  }
  // attack ramp + damper release
  const atk = secToS(0.0015 + 0.0025 * (1 - v));
  const rel = Math.exp(-1 / (relTau * SR));
  let g = 1;
  for (let i = 0; i < len; i++) {
    let e = i < atk ? i / atk : 1;
    if (i >= off) g *= rel;
    e *= g;
    A[i] *= e; Bf[i] *= e;
  }
  const gain = 0.34 * v ** 1.45 / Math.max(0.6, norm);
  const p = clamp((midi - 64) / 46, -0.55, 0.55);
  const o = secToS(t0);
  addMono(bus, A, o, gain, p - 0.18);
  addMono(bus, Bf, o, gain, p + 0.18);
}

// ---------------------------------------------------------------------------
// SUPERSAW LEAD — 7 PolyBLEP saws, stereo spread, per-channel ZDF lowpass, delayed vibrato
const SS_DETUNE = [-21, -13, -6, 0, 6, 13, 21];
const SS_PAN = [-0.85, -0.55, -0.25, 0, 0.25, 0.55, 0.85];
const SS_W = [0.62, 0.78, 0.9, 1, 0.9, 0.78, 0.62];
export function superSaw(bus, t0, dur, midi, vel, { cutoff = 3200, seed = 3, gain = 0.16 } = {}) {
  const f0 = mtof(midi);
  const rel = 0.22, len = secToS(dur + rel) + 32, off = secToS(dur);
  const rnd = rng(seed * 104729 + midi * 31 + Math.round(t0 * 1000));
  const L = new Float32Array(len), R = new Float32Array(len);
  const fl = new SVF(), fr = new SVF();
  const phases = SS_DETUNE.map(() => rnd());
  const wsum = SS_W.reduce((a, b) => a + b, 0);
  const pg = SS_PAN.map(p => pan(p));
  let env = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    // ADSR
    let target;
    if (i < off) target = t < 0.006 ? t / 0.006 : 0.74 + 0.26 * Math.exp(-(t - 0.006) / 0.28);
    else target = 0;
    env = i < off ? target : env * Math.exp(-1 / (rel * 0.35 * SR));
    const vib = t > 0.28 ? Math.sin(TAU * 5.2 * t) * (cents(7) - 1) * Math.min(1, (t - 0.28) / 0.3) : 0;
    let l = 0, r = 0;
    for (let k = 0; k < 7; k++) {
      const f = f0 * cents(SS_DETUNE[k]) * (1 + vib), dt = f / SR;
      let ph = phases[k] + dt; if (ph >= 1) ph -= 1; phases[k] = ph;
      const x = (2 * ph - 1 - polyblep(ph, dt)) * SS_W[k];
      l += x * pg[k][0]; r += x * pg[k][1];
    }
    if ((i & 31) === 0) {
      const fc = clamp(f0 * 1.6 + cutoff * (0.55 + 0.45 * Math.exp(-t / 0.22)) * (0.6 + 0.4 * vel), 200, 15000);
      fl.set(fc, 0.8); fr.set(fc, 0.8);
    }
    L[i] = fl.lp(l / wsum) * env; R[i] = fr.lp(r / wsum) * env;
  }
  addStereo(bus, L, R, secToS(t0), gain * (0.55 + 0.45 * vel));
}

// ---------------------------------------------------------------------------
// PAD — three detuned saws per chord tone, slow attack, long release (raw; filtered on the bus)
export function padChord(bus, t0, dur, notes, { attack = 0.8, release = 1.6, gain = 0.05, seed = 5 } = {}) {
  const rnd = rng(seed * 7 + Math.round(t0 * 100));
  const len = secToS(dur + release), off = secToS(dur), o = secToS(t0);
  const L = new Float32Array(len), R = new Float32Array(len);
  const voices = [];
  for (const m of notes) for (const [dc, p] of [[-8, -0.7], [0, 0], [8, 0.7]]) {
    voices.push({ f: mtof(m) * cents(dc + (rnd() - 0.5) * 2), ph: rnd(), g: pan(p) });
  }
  const relCoef = Math.exp(-1 / (release * 0.3 * SR));
  let rel = 1;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const a = t < attack ? Math.sin(0.5 * Math.PI * t / attack) ** 2 : 1;
    if (i >= off) rel *= relCoef;
    const e = a * rel;
    let l = 0, r = 0;
    for (const v of voices) {
      const dt = v.f / SR; v.ph += dt; if (v.ph >= 1) v.ph -= 1;
      const x = 2 * v.ph - 1 - polyblep(v.ph, dt);
      l += x * v.g[0]; r += x * v.g[1];
    }
    L[i] = l * e; R[i] = r * e;
  }
  addStereo(bus, L, R, o, gain);
}

// ---------------------------------------------------------------------------
// PLUCK (arpeggio) — saw+square, fast filter envelope
export function pluck(bus, t0, midi, vel, { base = 2500, seed = 9, gain = 0.11, p = 0 } = {}) {
  const f0 = mtof(midi), len = secToS(0.42);
  const buf = new Float64Array(len);
  const rnd = rng(seed + midi * 13 + Math.round(t0 * 997));
  let p1 = rnd(), p2 = rnd();
  const f = new SVF();
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const dt1 = f0 / SR, dt2 = f0 * cents(7) / SR;
    p1 += dt1; if (p1 >= 1) p1 -= 1; p2 += dt2; if (p2 >= 1) p2 -= 1;
    const saw = 2 * p1 - 1 - polyblep(p1, dt1);
    let sq = (p2 < 0.5 ? 1 : -1) + polyblep(p2, dt2) - polyblep((p2 + 0.5) % 1, dt2);
    if ((i & 15) === 0) f.set(clamp(base * (0.45 + (1.4 + vel) * Math.exp(-t / 0.045)), 120, 14000), 1.1);
    const env = (t < 0.0015 ? t / 0.0015 : 1) * Math.exp(-t / (0.11 + 0.06 * vel));
    buf[i] = f.lp(0.55 * saw + 0.35 * sq) * env;
  }
  addMono(bus, buf, secToS(t0), gain * vel, p);
}

// ---------------------------------------------------------------------------
// SUB BASS — sine + low harmonics, softly saturated so it stays audible on phone speakers
export function sub(bus, t0, dur, midi, vel, { gain = 0.42 } = {}) {
  const f = mtof(midi), len = secToS(dur + 0.04), off = secToS(dur);
  const buf = new Float64Array(len);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    ph += TAU * f / SR;
    const a = Math.min(1, i / (0.004 * SR)) * (i < off ? 1 : Math.exp(-(i - off) / (0.012 * SR)));
    const x = Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.07 * Math.sin(3 * ph);
    buf[i] = Math.tanh(1.5 * x) / Math.tanh(1.5) * a;
  }
  addMono(bus, buf, secToS(t0), gain * vel, 0);
}

// MID BASS — two detuned saws an octave above the sub, lowpassed (drops only)
export function midBass(bus, t0, dur, midi, vel, { gain = 0.13, cutoff = 620 } = {}) {
  const f = mtof(midi + 12), len = secToS(dur + 0.05), off = secToS(dur);
  const L = new Float32Array(len), R = new Float32Array(len);
  const fl = new SVF(), fr = new SVF();
  let a1 = 0.1, a2 = 0.6;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const d1 = f * cents(-11) / SR, d2 = f * cents(11) / SR;
    a1 += d1; if (a1 >= 1) a1 -= 1; a2 += d2; if (a2 >= 1) a2 -= 1;
    const s1 = 2 * a1 - 1 - polyblep(a1, d1), s2 = 2 * a2 - 1 - polyblep(a2, d2);
    if ((i & 31) === 0) { const fc = cutoff * (1 + 1.2 * Math.exp(-t / 0.08)); fl.set(fc, 0.9); fr.set(fc, 0.9); }
    const e = Math.min(1, i / (0.003 * SR)) * (i < off ? 1 : Math.exp(-(i - off) / (0.015 * SR)));
    L[i] = Math.tanh(1.4 * fl.lp(s1 * 0.8 + s2 * 0.2)) * e;
    R[i] = Math.tanh(1.4 * fr.lp(s2 * 0.8 + s1 * 0.2)) * e;
  }
  addStereo(bus, L, R, secToS(t0), gain * vel);
}

// ---------------------------------------------------------------------------
// DRUMS
export function kick(bus, t0, vel, { gain = 0.9 } = {}) {
  const len = secToS(0.5), buf = new Float64Array(len);
  const rnd = rng(11 + Math.round(t0 * 1000));
  const hp = new OnePole(2500, 'hp');
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 47 + 125 * Math.exp(-t / 0.026) + 38 * Math.exp(-t / 0.11);
    ph += TAU * f / SR;
    const env = Math.min(1, t / 0.0015) * Math.exp(-t / 0.30) * (t > 0.38 ? Math.max(0, 1 - (t - 0.38) / 0.12) : 1);
    const click = hp.tick(rnd() * 2 - 1) * Math.exp(-t / 0.0022) * 0.45;
    buf[i] = Math.tanh(2.1 * (Math.sin(ph) * env + click)) * 0.92;
  }
  addMono(bus, buf, secToS(t0), gain * vel, 0);
}

export function snare(bus, t0, vel, { gain = 0.55, roll = false, seed = 13 } = {}) {
  const len = secToS(roll ? 0.22 : 0.45);
  const L = new Float32Array(len), R = new Float32Array(len);
  const rl = rng(seed + Math.round(t0 * 1000)), rr = rng(seed * 3 + Math.round(t0 * 1000));
  const hpL = new Biquad('hp', 1100, 0.7), hpR = new Biquad('hp', 1100, 0.7);
  const lpL = new Biquad('lp', 9000, 0.7), lpR = new Biquad('lp', 9000, 0.7);
  const nt = roll ? 0.07 : 0.15;
  let ph1 = 0, ph2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    ph1 += TAU * 188 * (1 + 0.45 * Math.exp(-t / 0.012)) / SR; ph2 += TAU * 331 / SR;
    const tone = Math.sin(ph1) * Math.exp(-t / 0.065) * 0.55 + Math.sin(ph2) * Math.exp(-t / 0.045) * 0.22;
    const ne = Math.min(1, t / 0.001) * Math.exp(-t / nt) * 0.75;
    const nl = lpL.tick(hpL.tick(rl() * 2 - 1)) * ne, nr = lpR.tick(hpR.tick(rr() * 2 - 1)) * ne;
    L[i] = Math.tanh(1.3 * (tone + nl)); R[i] = Math.tanh(1.3 * (tone + nr));
  }
  addStereo(bus, L, R, secToS(t0), gain * vel);
}

export function clap(bus, t0, vel, { gain = 0.32, seed = 17 } = {}) {
  const len = secToS(0.4);
  const L = new Float32Array(len), R = new Float32Array(len);
  const rl = rng(seed + Math.round(t0 * 1000)), rr = rng(seed * 5 + Math.round(t0 * 1000));
  const bl = new Biquad('bp', 1350, 1.1), br = new Biquad('bp', 1500, 1.1);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    let e = 0;
    for (const o of [0, 0.0085, 0.017]) if (t >= o) e += Math.exp(-(t - o) / 0.0055);
    if (t >= 0.024) e += 0.8 * Math.exp(-(t - 0.024) / 0.11);
    L[i] = bl.tick(rl() * 2 - 1) * e * 1.6; R[i] = br.tick(rr() * 2 - 1) * e * 1.6;
  }
  addStereo(bus, L, R, secToS(t0), gain * vel);
}

const METAL = [2, 3, 4.16, 5.43, 6.79, 8.21].map(r => r * 412);
function metalNoise(len, seed, hpFreq, decay, mixNoise = 0.55) {
  const buf = new Float64Array(len), rnd = rng(seed);
  const hp1 = new Biquad('hp', hpFreq, 0.7), hp2 = new Biquad('hp', hpFreq, 0.7), pk = new Biquad('peak', 10500, 1.2, 4);
  const ph = METAL.map(() => rnd());
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    let m = 0;
    for (let k = 0; k < 6; k++) { ph[k] += METAL[k] / SR; if (ph[k] >= 1) ph[k] -= 1; m += ph[k] < 0.5 ? 1 : -1; }
    const x = mixNoise * (rnd() * 2 - 1) + (1 - mixNoise) * m / 6;
    buf[i] = pk.tick(hp2.tick(hp1.tick(x))) * Math.min(1, t / 0.0008) * decay(t);
  }
  return buf;
}
export function hat(bus, t0, vel, { open = false, gain = 0.2 } = {}) {
  const len = secToS(open ? 0.7 : 0.13);
  const buf = metalNoise(len, 23 + Math.round(t0 * 1000), open ? 6800 : 7600, open ? (t => Math.exp(-t / 0.19)) : (t => Math.exp(-t / 0.021)));
  addMono(bus, buf, secToS(t0), gain * vel, open ? -0.22 : 0.24);
}
export function crash(bus, t0, vel, { gain = 0.22, reverse = false, len: lenSec = 2.8 } = {}) {
  const len = secToS(lenSec);
  const dec = t => Math.exp(-t / 1.05) * (t > lenSec - 0.3 ? Math.max(0, (lenSec - t) / 0.3) : 1);
  const l = metalNoise(len, 31 + Math.round(t0 * 100), 3200, dec, 0.7);
  const r = metalNoise(len, 37 + Math.round(t0 * 100), 3400, dec, 0.7);
  if (reverse) { l.reverse(); r.reverse(); }
  addStereo(bus, l, r, secToS(t0), gain * vel);
}
export function tom(bus, t0, vel, tone, { gain = 0.5 } = {}) {
  const base = [196, 160, 128, 100][tone] || 120, len = secToS(0.5), buf = new Float64Array(len);
  const rnd = rng(41 + Math.round(t0 * 1000));
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    ph += TAU * base * (1 + 0.55 * Math.exp(-t / 0.035)) / SR;
    buf[i] = Math.tanh(1.5 * (Math.sin(ph) * Math.exp(-t / 0.22) + (rnd() * 2 - 1) * Math.exp(-t / 0.01) * 0.2));
  }
  addMono(bus, buf, secToS(t0), gain * vel, [-0.4, -0.15, 0.15, 0.4][tone] || 0);
}
export function rim(bus, t0, vel, { gain = 0.3 } = {}) {
  const len = secToS(0.08), buf = new Float64Array(len), rnd = rng(43 + Math.round(t0 * 1000));
  const bp = new Biquad('bp', 2100, 2);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR; ph += TAU * 820 / SR;
    buf[i] = (Math.sin(ph) * 0.6 + bp.tick(rnd() * 2 - 1) * 1.5) * Math.exp(-t / 0.011);
  }
  addMono(bus, buf, secToS(t0), gain * vel, 0.15);
}

// "signal pulse" click: tiny sine ping with a bit-reduced edge
export function signalClick(bus, t0, vel, p, { gain = 0.22 } = {}) {
  const len = secToS(0.05), buf = new Float64Array(len);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR; ph += TAU * 1240 / SR;
    const x = Math.sin(ph) * Math.exp(-t / 0.006);
    buf[i] = Math.round(x * 24) / 24;
  }
  addMono(bus, buf, secToS(t0), gain * vel, p);
}

// ---------------------------------------------------------------------------
// FX
export function riser(bus, t0, t1, { amount = 1, saw = true, gain = 0.2 } = {}) {
  const len = secToS(t1 - t0), T = t1 - t0;
  const L = new Float32Array(len), R = new Float32Array(len);
  const rl = rng(51 + Math.round(t0)), rr = rng(53 + Math.round(t0));
  const fl = new SVF(), fr = new SVF();
  const sawF = [0, 7, 12].map(s => mtof(53 + s));
  const sp = sawF.map(() => 0);
  for (let i = 0; i < len; i++) {
    const t = i / SR, u = t / T;
    if ((i & 31) === 0) { const fc = 260 * (9200 / 260) ** (u ** 1.3); fl.set(fc, 1.2 + 3 * u); fr.set(fc * 1.04, 1.2 + 3 * u); }
    const ng = u ** 2.1 * 0.9;
    let s = 0;
    if (saw) for (let k = 0; k < 3; k++) {
      const f = sawF[k] * 4 ** (u ** 1.6), dt = f / SR;
      sp[k] += dt; if (sp[k] >= 1) sp[k] -= 1; s += (2 * sp[k] - 1 - polyblep(sp[k], dt)) * 0.33;
    }
    const sg = saw ? u ** 2.6 * 0.35 : 0;
    const fadeOut = len - i < 200 ? (len - i) / 200 : 1;
    L[i] = (fl.bp(rl() * 2 - 1) * ng + s * sg) * fadeOut;
    R[i] = (fr.bp(rr() * 2 - 1) * ng + s * sg) * fadeOut;
  }
  addStereo(bus, L, R, secToS(t0), gain * amount);
}

export function impact(bus, t0, size = 1, { gain = 0.55 } = {}) {
  const len = secToS(2.6), buf = new Float64Array(len), nz = new Float64Array(len);
  const rnd = rng(61 + Math.round(t0 * 10));
  const lp = new Biquad('lp', 2600, 0.7);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    ph += TAU * (30 + 52 * Math.exp(-t / 0.18)) / SR;
    buf[i] = Math.tanh(1.8 * Math.sin(ph)) * Math.exp(-t / 0.7) * Math.min(1, t / 0.002);
    nz[i] = lp.tick(rnd() * 2 - 1) * Math.exp(-t / 0.22) * 0.5;
  }
  addMono(bus, buf, secToS(t0), gain * size, 0);
  addMono(bus, nz, secToS(t0), gain * size * 0.6, 0);
}

// radio-static bed with crackle; levelAt(t) gives amplitude
export function staticBed(bus, levelAt, from, to, seed = 71) {
  const s0 = secToS(from), s1 = Math.min(bus.n, secToS(to));
  const rl = rng(seed), rr = rng(seed + 1);
  const bl = new Biquad('bp', 2300, 0.45), br = new Biquad('bp', 2600, 0.45);
  const hl = new Biquad('hp', 400, 0.7), hr = new Biquad('hp', 400, 0.7);
  let lvl = 0, wh = 0;
  for (let i = s0; i < s1; i++) {
    const t = i / SR;
    if ((i & 63) === 0) lvl = levelAt(t);
    if (lvl <= 0) { continue; }
    const am = 0.75 + 0.25 * Math.sin(TAU * 0.37 * t) * Math.sin(TAU * 0.11 * t + 1);
    let l = hl.tick(bl.tick(rl() * 2 - 1)) * am, r = hr.tick(br.tick(rr() * 2 - 1)) * am;
    if (rl() < 0.0009) l += (rl() - 0.5) * 6; // crackle
    if (rr() < 0.0009) r += (rr() - 0.5) * 6;
    // faint tuning whistle during the intro
    if (t < 7.5) { wh += TAU * (950 + 380 * Math.sin(TAU * 0.09 * t)) / SR; const w = Math.sin(wh) * 0.10 * Math.sin(Math.PI * Math.min(1, t / 7.5)); l += w; r += w * 0.7; }
    bus.L[i] += l * lvl; bus.R[i] += r * lvl;
  }
}

export function beep(bus, t0, midi, vel, p = 0, { gain = 0.5, len: lenSec = 0.075 } = {}) {
  const f = mtof(midi), len = secToS(lenSec), buf = new Float64Array(len);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    ph += f / SR; if (ph >= 1) ph -= 1;
    const e = Math.min(1, i / 40) * Math.min(1, (len - i) / 120);
    buf[i] = Math.round((ph < 0.5 ? 0.6 : -0.6) * e * 12) / 12; // 4-bit-ish
  }
  // soften the square a bit
  const lp = new OnePole(5200); for (let i = 0; i < len; i++) buf[i] = lp.tick(buf[i]);
  addMono(bus, buf, secToS(t0), gain * vel, p);
}

export function blip(bus, t0, midi, vel, p = 0, { gain = 0.5 } = {}) {
  const f = mtof(midi), len = secToS(0.045), buf = new Float64Array(len);
  let pc = 0, pm = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    pm += TAU * f * 2.01 / SR; pc += TAU * f / SR + 0.0;
    buf[i] = Math.sin(pc + 2.2 * Math.exp(-t / 0.01) * Math.sin(pm)) * Math.exp(-t / 0.012);
  }
  addMono(bus, buf, secToS(t0), gain * vel, p);
}

export function glitchBurst(bus, t0, vel, { gain = 0.28, seed = 81, len: lenSec = 0.06 } = {}) {
  const len = secToS(lenSec), L = new Float32Array(len), R = new Float32Array(len);
  const rnd = rng(seed + Math.round(t0 * 1000));
  let hl = 0, hr = 0;
  const hold = 6 + Math.floor(rnd() * 10);
  for (let i = 0; i < len; i++) {
    if (i % hold === 0) { hl = rnd() * 2 - 1; hr = rnd() * 2 - 1; }
    const e = i < len * 0.85 ? 1 : (len - i) / (len * 0.15);
    const gate = ((i / 220) | 0) % 3 === 1 ? 0.2 : 1;
    L[i] = Math.round(hl * 6) / 6 * e * gate; R[i] = Math.round(hr * 6) / 6 * e * gate;
  }
  addStereo(bus, L, R, secToS(t0), gain * vel);
}
