// Bespoke deterministic DSP voices & spatial FX for TRACK 03 — AFTERLIGHT.
// Kept apart from instruments.mjs & dnb.mjs so TRACK 01 and TRACK 02 renders stay bit-identical.
// Zero samples, 100% seeded pure JS synthesis.
import { SR, TAU, clamp, mtof, cents, rng, pan, addMono, addStereo, polyblep, Stereo } from './core.mjs';
import { Biquad, SVF, OnePole } from './filters.mjs';
import { fdnReverb } from './effects.mjs';

const secToS = s => Math.round(s * SR);

// ---------------------------------------------------------------------------
// FELT PIANO — intimate modal synthesis with softened felt hammer, warm wood-body
// resonance, stretched piano partials, double decay & gentle key-release hush.
export function feltPiano(bus, t0, dur, midi, vel, seed = 1) {
  const f0 = mtof(midi), v = clamp(vel, 0.05, 1);
  const B = 0.00014 * 2 ** ((midi - 60) / 22);
  const tau1 = clamp(3.3 * (262 / f0) ** 0.56, 0.45, 7.8);
  const relTau = midi < 48 ? 0.28 : midi < 72 ? 0.17 : 0.12;
  const off = secToS(dur);
  const len = Math.min(off + secToS(relTau * 7.5), secToS(tau1 * 8.5)) + 64;
  const A = new Float64Array(len), Bf = new Float64Array(len);

  // Felt damping: softer velocities are warmer/mellower; forte opens up clearly
  const tilt = 0.15 + 0.38 * (1 - v);
  const rollF = 2400 + 3800 * v ** 1.2;
  const x0 = 0.132;
  const maxF = Math.min(8200, SR * 0.44);
  let norm = 0;

  for (let n = 1; n <= 22; n++) {
    const fn = n * f0 * Math.sqrt(1 + B * n * n);
    if (fn > maxF) break;
    let a = (Math.abs(Math.sin(Math.PI * n * x0)) * 0.82 + 0.18 / n) / n ** 0.92 * Math.exp(-(n - 1) * tilt);
    a /= 1 + (fn / rollF) ** 2.1;
    // Slight warm fundamental boost for felt intimacy
    if (n === 1) a *= 1.28;
    if (n === 2) a *= 1.08;
    norm += a;
    const tauS = tau1 / (1 + 0.12 * (n - 1) + (fn / 2200) ** 1.6);
    const tauF = tauS * 0.24;
    const d = cents(0.32 + 0.055 * n + (midi > 78 ? 0.35 : 0));
    const comps = [
      [fn * d, tauF, 0.54 * a, A],  [fn * d, tauS, 0.46 * a, A],
      [fn / d, tauF, 0.54 * a, Bf], [fn / d, tauS, 0.46 * a, Bf],
    ];
    for (const [f, tau, amp, buf] of comps) {
      const r = Math.exp(-1 / (tau * SR)), w = TAU * f / SR;
      const c = r * Math.cos(w), s = r * Math.sin(w);
      let re = amp, im = 0;
      const m = Math.min(len, secToS(tau * 8.5));
      for (let i = 0; i < m; i++) {
        const nr = re * c - im * s;
        im = re * s + im * c;
        re = nr;
        buf[i] += im;
      }
    }
  }

  // Soft felt hammer thump (warm lowpassed puff + faint mechanical wood resonance)
  const rnd = rng(seed * 7919 + midi * 37);
  const feltLp = new OnePole(680 + 1800 * v);
  const bodyBp = new Biquad('bp', 230 + (midi - 48) * 3, 1.8);
  const hn = Math.min(len, secToS(0.045));
  for (let i = 0; i < hn; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.0025) * Math.exp(-t / 0.0075);
    const raw = rnd() * 2 - 1;
    const x = (feltLp.tick(raw) * 0.042 + bodyBp.tick(raw) * 0.025) * env * (0.6 + 0.6 * v) * norm;
    A[i] += x; Bf[i] += x * 0.92;
  }

  // Rounded felt attack ramp + gentle damper release
  const atk = Math.max(20, secToS(0.0032 + 0.0042 * (1 - v)));
  const rel = Math.exp(-1 / (relTau * SR));
  let g = 1;
  for (let i = 0; i < len; i++) {
    const eAtk = i < atk ? 0.5 - 0.5 * Math.cos(Math.PI * i / atk) : 1;
    if (i >= off) g *= rel;
    const e = eAtk * g;
    A[i] *= e; Bf[i] *= e;
  }

  const gain = 0.36 * v ** 1.38 / Math.max(0.65, norm);
  const p = clamp((midi - 66) / 44, -0.52, 0.52);
  const o = secToS(t0);
  addMono(bus, A, o, gain, p - 0.16);
  addMono(bus, Bf, o, gain, p + 0.16);
}

// ---------------------------------------------------------------------------
// GLASS FM BELL — crystalline, luminous chime for the 3-step echo canon.
// Pure 1:2 + 1:3 harmonic FM (glassy, zero clang), opposite-panned micro-detune pair.
export function glassBell(bus, t0, dur, midi, vel, { seed = 17, panPos = 0, gain = 0.24 } = {}) {
  const f0 = mtof(midi), v = clamp(vel, 0.05, 1);
  const tail = clamp(1.6 + dur * 0.7, 1.5, 4.2);
  const len = secToS(tail) + 32;
  const L = new Float32Array(len), R = new Float32Array(len);
  const det = [cents(-3.5), cents(3.5)];
  const cPh = [0, 0], m2Ph = [0, 0], m3Ph = [0, 0], shPh = [0, 0];
  const atk = secToS(0.0045);

  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const eAtk = i < atk ? 0.5 - 0.5 * Math.cos(Math.PI * i / atk) : 1;
    const eBody = Math.exp(-t / (0.65 + dur * 0.45));
    const eShimmer = Math.exp(-t / (0.28 + dur * 0.15));
    const idx2 = (1.35 * v + 0.35) * Math.exp(-t / 0.14);
    const idx3 = (0.45 * v) * Math.exp(-t / 0.065);
    const endFade = i > len - 400 ? (len - i) / 400 : 1;

    for (let ch = 0; ch < 2; ch++) {
      const f = f0 * det[ch];
      cPh[ch] += TAU * f / SR;
      m2Ph[ch] += TAU * (f * 2.0) / SR;
      m3Ph[ch] += TAU * (f * 3.0) / SR;
      shPh[ch] += TAU * (f * 4.0) / SR;
      // Only add upper partials well below Nyquist
      const mod = (f * 2 < 14000 ? idx2 * Math.sin(m2Ph[ch]) : 0) + (f * 3 < 14000 ? idx3 * Math.sin(m3Ph[ch]) : 0);
      const body = Math.sin(cPh[ch] + mod) * eBody;
      const glint = (f * 4 < 15000 ? Math.sin(shPh[ch]) * 0.14 * eShimmer : 0);
      const val = (body + glint) * eAtk * endFade;
      if (ch === 0) L[i] = val; else R[i] = val;
    }
  }
  const [gl, gr] = pan(panPos);
  const sc = gain * v ** 1.15;
  const o = secToS(t0);
  const end = Math.min(bus.n, o + len);
  for (let i = Math.max(0, o); i < end; i++) {
    const k = i - o;
    bus.L[i] += L[k] * sc * gl * 1.35;
    bus.R[i] += R[k] * sc * gr * 1.35;
  }
}

// ---------------------------------------------------------------------------
// BOWED STRING PAD — warm wide ensemble strings with slow bow pressure, staggered
// organic vibrato, octave sheen and silky wooden-body filtering.
export function bowedPad(bus, t0, dur, notes, { attack = 0.85, release = 1.8, gain = 0.048, seed = 23, octaveAir = 0.25 } = {}) {
  const rnd = rng(seed * 97 + Math.round(t0 * 100));
  const len = secToS(dur + release) + 32, off = secToS(dur), o = secToS(t0);
  const L = new Float32Array(len), R = new Float32Array(len);
  const voices = [];

  for (const m of notes) {
    for (const [dc, p, w] of [[-9, -0.78, 0.85], [0, 0, 1.0], [9, 0.78, 0.85]]) {
      voices.push({
        f: mtof(m) * cents(dc + (rnd() - 0.5) * 2.5),
        ph: rnd(),
        vRate: 4.5 + rnd() * 1.1,
        vPh: rnd() * TAU,
        vDepth: cents(6 + rnd() * 4) - 1,
        g: pan(p),
        w,
      });
    }
    // Delicate octave-up violin air layer on upper chord tones
    if (octaveAir > 0 && m >= 55) {
      voices.push({
        f: mtof(m + 12) * cents((rnd() - 0.5) * 8),
        ph: rnd(),
        vRate: 5.0 + rnd() * 0.9,
        vPh: rnd() * TAU,
        vDepth: cents(8) - 1,
        g: pan((rnd() - 0.5) * 1.3),
        w: octaveAir,
      });
    }
  }

  const relCoef = Math.exp(-1 / (release * 0.34 * SR));
  let rel = 1;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const a = t < attack ? Math.sin(0.5 * Math.PI * t / attack) ** 2 : 1;
    if (i >= off) rel *= relCoef;
    const vibFade = Math.min(1, t / 0.7);
    const e = a * rel * (i > len - 300 ? (len - i) / 300 : 1);
    let l = 0, r = 0;
    for (const v of voices) {
      const vib = 1 + Math.sin(v.vPh + TAU * v.vRate * t) * v.vDepth * vibFade;
      const dt = v.f * vib / SR;
      v.ph += dt; if (v.ph >= 1) v.ph -= 1;
      // Blend warm saw + soft triangle for bowed string smoothness (less buzz than raw supersaw)
      const saw = 2 * v.ph - 1 - polyblep(v.ph, dt);
      const tri = 4 * Math.abs(v.ph - 0.5) - 1;
      const x = (0.68 * saw + 0.32 * tri) * v.w;
      l += x * v.g[0]; r += x * v.g[1];
    }
    L[i] = l * e; R[i] = r * e;
  }
  addStereo(bus, L, R, o, gain);
}

// ---------------------------------------------------------------------------
// FORMANT CHOIR SYNTH — sample-free 3-band parallel vocal formant bank ('ah'/'oo'/'eh')
// driven by a chorused vibrato ensemble + gentle airy breath. Ethereal & luminous.
const VOWELS = {
  ah: [[730, 4.2, 1.0], [1090, 5.8, 0.72], [2440, 7.2, 0.34]],
  oo: [[320, 4.0, 1.0], [860,  5.5, 0.56], [2240, 7.0, 0.24]],
  eh: [[530, 4.2, 1.0], [1840, 6.2, 0.62], [2480, 7.2, 0.30]],
};

export function formantChoir(bus, t0, dur, notes, { vowel = 'ah', vel = 0.8, attack = 0.55, release = 1.4, gain = 0.14, seed = 41 } = {}) {
  const rnd = rng(seed * 131 + Math.round(t0 * 100));
  const len = secToS(dur + release) + 32, off = secToS(dur), o = secToS(t0);
  const L = new Float32Array(len), R = new Float32Array(len);
  const voices = [];

  for (const m of notes) {
    for (const [dc, p] of [[-11, -0.75], [-3, -0.25], [3, 0.25], [11, 0.75]]) {
      voices.push({
        f: mtof(m) * cents(dc + (rnd() - 0.5) * 3),
        ph: rnd(),
        vRate: 4.9 + rnd() * 0.85,
        vPh: rnd() * TAU,
        vDepth: cents(11 + rnd() * 5) - 1,
        g: pan(p),
      });
    }
  }

  const formants = VOWELS[vowel] || VOWELS.ah;
  const fL = formants.map(([fc, q]) => { const f = new SVF(); f.set(fc, q); return f; });
  const fR = formants.map(([fc, q]) => { const f = new SVF(); f.set(fc * 1.018, q); return f; });
  const breathHpL = new OnePole(1800, 'hp'), breathHpR = new OnePole(1800, 'hp');
  const breathLpL = new OnePole(5200, 'lp'), breathLpR = new OnePole(5200, 'lp');
  const relCoef = Math.exp(-1 / (release * 0.35 * SR));
  let rel = 1;

  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const a = t < attack ? Math.sin(0.5 * Math.PI * t / attack) ** 2 : 1;
    if (i >= off) rel *= relCoef;
    const vibFade = Math.min(1, t / 0.45);
    const e = a * rel * (i > len - 300 ? (len - i) / 300 : 1);
    let srcL = 0, srcR = 0;
    for (const v of voices) {
      const vib = 1 + Math.sin(v.vPh + TAU * v.vRate * t) * v.vDepth * vibFade;
      const dt = v.f * vib / SR;
      v.ph += dt; if (v.ph >= 1) v.ph -= 1;
      // Glottal-like rich saw + soft pulse mix
      const saw = 2 * v.ph - 1 - polyblep(v.ph, dt);
      const pw = (v.ph < 0.35 ? 1 : -1) + polyblep(v.ph, dt) - polyblep((v.ph + 0.65) % 1, dt);
      const x = 0.65 * saw + 0.35 * pw;
      srcL += x * v.g[0]; srcR += x * v.g[1];
    }
    const norm = 1 / Math.max(1, voices.length * 0.55);
    // Subtle airy vocal breath
    const bL = breathLpL.tick(breathHpL.tick(rnd() * 2 - 1)) * 0.05;
    const bR = breathLpR.tick(breathHpR.tick(rnd() * 2 - 1)) * 0.05;
    const inL = srcL * norm + bL, inR = srcR * norm + bR;
    let outL = 0, outR = 0;
    for (let k = 0; k < 3; k++) {
      const w = formants[k][2];
      outL += fL[k].bp(inL) * w;
      outR += fR[k].bp(inR) * w;
    }
    L[i] = outL * e; R[i] = outR * e;
  }
  addStereo(bus, L, R, o, gain * vel);
}

// ---------------------------------------------------------------------------
// GLASS PLUCK (Arpeggio) — crystalline dreamy pluck (triangle-FM + soft filtered saw)
export function glassPluck(bus, t0, midi, vel, { base = 3200, seed = 53, gain = 0.13, p = 0 } = {}) {
  const f0 = mtof(midi), len = secToS(0.46);
  const buf = new Float64Array(len);
  const rnd = rng(seed + midi * 17 + Math.round(t0 * 997));
  let p1 = rnd(), pm = 0, pc = 0;
  const f = new SVF();
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const dt1 = f0 / SR;
    p1 += dt1; if (p1 >= 1) p1 -= 1;
    pc += TAU * f0 / SR;
    pm += TAU * f0 * 2.0 / SR;
    const saw = 2 * p1 - 1 - polyblep(p1, dt1);
    const fm = Math.sin(pc + 1.1 * Math.exp(-t / 0.028) * Math.sin(pm));
    if ((i & 15) === 0) f.set(clamp(base * (0.45 + (1.2 + vel) * Math.exp(-t / 0.055)), 180, 14000), 0.9);
    const env = Math.min(1, t / 0.0025) * Math.exp(-t / (0.14 + 0.07 * vel));
    buf[i] = (f.lp(saw) * 0.42 + fm * 0.58) * env;
  }
  addMono(bus, buf, secToS(t0), gain * vel, p);
}

// ---------------------------------------------------------------------------
// LUMINOUS LEAD (LIGHT B Counter-Melody) — warm singing vocal-synth lead with
// silky lowpass bloom, stereo chorus and delayed vibrato.
const LEAD_DET = [-12, -4.5, 0, 4.5, 12];
const LEAD_PAN = [-0.68, -0.32, 0, 0.32, 0.68];
const LEAD_W = [0.65, 0.88, 1.0, 0.88, 0.65];

export function luminousLead(bus, t0, dur, midi, vel, { cutoff = 3400, seed = 67, gain = 0.14 } = {}) {
  const f0 = mtof(midi), rel = 0.32, len = secToS(dur + rel) + 32, off = secToS(dur);
  const rnd = rng(seed * 4099 + midi * 29 + Math.round(t0 * 1000));
  const L = new Float32Array(len), R = new Float32Array(len);
  const fl = new SVF(), fr = new SVF();
  const ph = LEAD_DET.map(() => rnd());
  const pg = LEAD_PAN.map(p => pan(p));
  const wsum = LEAD_W.reduce((a, b) => a + b, 0);
  let env = 0, sinPh = 0;

  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const target = i < off ? (t < 0.022 ? 0.5 - 0.5 * Math.cos(Math.PI * t / 0.022) : 0.82 + 0.18 * Math.exp(-(t - 0.022) / 0.35)) : 0;
    env = i < off ? target : env * Math.exp(-1 / (rel * 0.35 * SR));
    const vib = t > 0.22 ? Math.sin(TAU * 5.4 * t) * (cents(10) - 1) * Math.min(1, (t - 0.22) / 0.28) : 0;
    sinPh += TAU * f0 * (1 + vib) / SR;
    const pure = Math.sin(sinPh) * 0.26;
    let l = 0, r = 0;
    for (let k = 0; k < 5; k++) {
      const f = f0 * cents(LEAD_DET[k]) * (1 + vib), dt = f / SR;
      ph[k] += dt; if (ph[k] >= 1) ph[k] -= 1;
      const saw = 2 * ph[k] - 1 - polyblep(ph[k], dt);
      const tri = 4 * Math.abs(ph[k] - 0.5) - 1;
      const x = (0.72 * saw + 0.28 * tri) * LEAD_W[k];
      l += x * pg[k][0]; r += x * pg[k][1];
    }
    if ((i & 31) === 0) {
      const fc = clamp(f0 * 1.4 + cutoff * (0.48 + 0.52 * Math.exp(-t / 0.28)) * (0.65 + 0.35 * vel), 260, 12000);
      fl.set(fc, 0.78); fr.set(fc, 0.78);
    }
    L[i] = (fl.lp(l / wsum) + pure) * env;
    R[i] = (fr.lp(r / wsum) + pure) * env;
  }
  addStereo(bus, L, R, secToS(t0), gain * (0.6 + 0.4 * vel));
}

// ---------------------------------------------------------------------------
// WARM SUB — silky deep sub bass with subtle 2nd-harmonic warmth for small speakers
export function warmSub(bus, t0, dur, midi, vel, { gain = 0.42 } = {}) {
  const f = mtof(midi), len = secToS(dur + 0.06), off = secToS(dur);
  const buf = new Float64Array(len);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    ph += TAU * f / SR;
    const a = Math.min(1, i / (0.008 * SR)) * (i < off ? 1 : Math.exp(-(i - off) / (0.018 * SR)));
    const x = Math.sin(ph) + 0.16 * Math.sin(2 * ph) + 0.035 * Math.sin(3 * ph);
    buf[i] = Math.tanh(1.3 * x) / Math.tanh(1.3) * a;
  }
  addMono(bus, buf, secToS(t0), gain * vel, 0);
}

// ---------------------------------------------------------------------------
// ARTCORE SWING BREAKBEAT DRUMS — warm, driving, never harsh or industrial
export function softKick(bus, t0, vel, { gain = 0.88 } = {}) {
  const len = secToS(0.32), buf = new Float64Array(len);
  const rnd = rng(71 + Math.round(t0 * 1000));
  const bp = new Biquad('bp', 2400, 0.8);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 48 + 132 * Math.exp(-t / 0.020) + 26 * Math.exp(-t / 0.085);
    ph += TAU * f / SR;
    const env = Math.min(1, t / 0.0018) * Math.exp(-t / 0.175) * (t > 0.25 ? Math.max(0, 1 - (t - 0.25) / 0.07) : 1);
    const beater = bp.tick(rnd() * 2 - 1) * Math.min(1, t / 0.0008) * Math.exp(-t / 0.0032) * 0.28;
    buf[i] = Math.tanh(1.9 * (Math.sin(ph) * env + beater)) * 0.92;
  }
  addMono(bus, buf, secToS(t0), gain * vel, 0);
}

export function brushSnare(bus, t0, vel, { gain = 0.52, ghost = false, roll = false, seed = 79 } = {}) {
  const len = secToS(ghost ? 0.11 : roll ? 0.14 : 0.29);
  const L = new Float32Array(len), R = new Float32Array(len);
  const rl = rng(seed + Math.round(t0 * 1000)), rr = rng(seed * 3 + Math.round(t0 * 1000));
  const bpL = new Biquad('bp', ghost ? 2900 : 4400, 0.72), bpR = new Biquad('bp', ghost ? 3050 : 4600, 0.72);
  const lpL = new Biquad('lp', 9200, 0.7), lpR = new Biquad('lp', 9200, 0.7);
  const nt = ghost ? 0.028 : roll ? 0.042 : 0.115;
  let p1 = 0, p2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    p1 += TAU * 206 * (1 + 0.42 * Math.exp(-t / 0.01)) / SR;
    p2 += TAU * 348 / SR;
    const body = (Math.sin(p1) * Math.exp(-t / 0.055) * 0.52 + Math.sin(p2) * Math.exp(-t / 0.032) * 0.18) * (ghost ? 0.4 : 1);
    const ne = Math.min(1, t / 0.0012) * Math.exp(-t / nt) * (ghost ? 0.75 : 1.0);
    const nl = lpL.tick(bpL.tick(rl() * 2 - 1)) * 1.45 * ne;
    const nr = lpR.tick(bpR.tick(rr() * 2 - 1)) * 1.45 * ne;
    L[i] = Math.tanh(1.35 * (body + nl));
    R[i] = Math.tanh(1.35 * (body + nr));
  }
  addStereo(bus, L, R, secToS(t0), gain * vel);
}

const RIDE_F = [296, 431, 557, 683, 839, 1021];
export function shimmerRide(bus, t0, vel, { gain = 0.11, p = 0.28 } = {}) {
  const len = secToS(1.05), buf = new Float64Array(len);
  const rnd = rng(83 + Math.round(t0 * 1000));
  const hp = new Biquad('hp', 5600, 0.7), lp = new Biquad('lp', 13500, 0.7), bp = new Biquad('bp', 7800, 1.0);
  const ph = RIDE_F.map(() => rnd());
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    let x = 0;
    for (let k = 0; k < 6; k++) { ph[k] += RIDE_F[k] * 6.8 / SR; if (ph[k] >= 1) ph[k] -= 1; x += ph[k] < 0.5 ? 1 : -1; }
    const air = (rnd() * 2 - 1) * 0.45 + (x / 6) * 0.55;
    const e = Math.min(1, t / 0.0012) * (0.28 * Math.exp(-t / 0.016) + 0.72 * Math.exp(-t / 0.46));
    buf[i] = lp.tick(bp.tick(air) * 0.5 + hp.tick(air) * 0.5) * e;
  }
  addMono(bus, buf, secToS(t0), gain * vel, p);
}

export function crispHat(bus, t0, vel, { open = false, gain = 0.16 } = {}) {
  const len = secToS(open ? 0.52 : 0.10), buf = new Float64Array(len);
  const rnd = rng(89 + Math.round(t0 * 1000));
  const hp = new Biquad('hp', open ? 6200 : 7200, 0.7), lp = new Biquad('lp', 13000, 0.7);
  const dec = open ? 0.16 : 0.018;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.001) * Math.exp(-t / dec);
    buf[i] = lp.tick(hp.tick(rnd() * 2 - 1)) * env;
  }
  addMono(bus, buf, secToS(t0), gain * vel, open ? -0.24 : 0.22);
}

export function rimEcho(bus, t0, vel, { gain = 0.26, p = -0.18 } = {}) {
  const len = secToS(0.09), buf = new Float64Array(len), rnd = rng(97 + Math.round(t0 * 1000));
  const bp = new Biquad('bp', 2250, 2.2);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    p1 += TAU * 740 / SR; p2 += TAU * 1490 / SR;
    const wood = Math.sin(p1) * 0.55 + Math.sin(p2) * 0.25;
    buf[i] = (wood * Math.exp(-t / 0.014) + bp.tick(rnd() * 2 - 1) * 1.1 * Math.exp(-t / 0.008)) * Math.min(1, t / 0.0008);
  }
  addMono(bus, buf, secToS(t0), gain * vel, p);
}

export function warmTom(bus, t0, vel, tone = 1, { gain = 0.42 } = {}) {
  const base = [185, 146, 116, 92][tone] || 130, len = secToS(0.42), buf = new Float64Array(len);
  const rnd = rng(101 + Math.round(t0 * 1000));
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    ph += TAU * base * (1 + 0.45 * Math.exp(-t / 0.032)) / SR;
    buf[i] = Math.tanh(1.35 * (Math.sin(ph) * Math.exp(-t / 0.19) + (rnd() * 2 - 1) * Math.exp(-t / 0.008) * 0.14)) * Math.min(1, t / 0.0012);
  }
  addMono(bus, buf, secToS(t0), gain * vel, [-0.32, -0.12, 0.12, 0.32][tone] || 0);
}

export function warmCrash(bus, t0, vel, { gain = 0.20, reverse = false, len: lenSec = 2.6 } = {}) {
  const len = secToS(lenSec), L = new Float64Array(len), R = new Float64Array(len);
  const rl = rng(103 + Math.round(t0 * 100)), rr = rng(107 + Math.round(t0 * 100));
  const hpL = new Biquad('hp', 3400, 0.7), hpR = new Biquad('hp', 3600, 0.7);
  const lpL = new Biquad('lp', 12500, 0.7), lpR = new Biquad('lp', 12500, 0.7);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t / 0.95) * (t > lenSec - 0.35 ? Math.max(0, (lenSec - t) / 0.35) : 1);
    L[i] = lpL.tick(hpL.tick(rl() * 2 - 1)) * env;
    R[i] = lpR.tick(hpR.tick(rr() * 2 - 1)) * env;
  }
  if (reverse) { L.reverse(); R.reverse(); }
  addStereo(bus, L, R, secToS(t0), gain * vel);
}

// ---------------------------------------------------------------------------
// LUMINOUS FX — airy harmonic swells, warm impacts, soft film room air
export function airRiser(bus, t0, t1, { amount = 1, gain = 0.14 } = {}) {
  const len = secToS(t1 - t0), T = t1 - t0;
  const L = new Float32Array(len), R = new Float32Array(len);
  const rl = rng(113 + Math.round(t0 * 10)), rr = rng(127 + Math.round(t0 * 10));
  const fl = new SVF(), fr = new SVF();
  // Warm B♭maj9 harmonic shimmer tones rising gently inside the air swell
  const tones = [58, 62, 65, 69, 72].map(m => mtof(m));
  const ph = tones.map(() => 0);
  for (let i = 0; i < len; i++) {
    const t = i / SR, u = t / T;
    if ((i & 31) === 0) {
      const fc = 360 * (7800 / 360) ** (u ** 1.35);
      fl.set(fc, 1.0 + 1.8 * u); fr.set(fc * 1.04, 1.0 + 1.8 * u);
    }
    let chord = 0;
    for (let k = 0; k < tones.length; k++) {
      ph[k] += TAU * tones[k] * (1 + 0.003 * k) / SR;
      chord += Math.sin(ph[k]) * 0.2;
    }
    const airEnv = u ** 2.0 * 0.78;
    const chordEnv = u ** 2.4 * 0.36;
    const endFade = len - i < 240 ? (len - i) / 240 : 1;
    L[i] = (fl.bp(rl() * 2 - 1) * airEnv + chord * chordEnv) * endFade;
    R[i] = (fr.bp(rr() * 2 - 1) * airEnv + chord * chordEnv) * endFade;
  }
  addStereo(bus, L, R, secToS(t0), gain * amount);
}

export function warmImpact(bus, t0, size = 1, { gain = 0.42 } = {}) {
  const len = secToS(2.4), buf = new Float64Array(len), air = new Float64Array(len);
  const rnd = rng(131 + Math.round(t0 * 10));
  const lp = new Biquad('lp', 2200, 0.7);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    ph += TAU * (34 + 44 * Math.exp(-t / 0.20)) / SR;
    buf[i] = Math.tanh(1.45 * Math.sin(ph)) * Math.exp(-t / 0.72) * Math.min(1, t / 0.004);
    air[i] = lp.tick(rnd() * 2 - 1) * Math.exp(-t / 0.32) * 0.36 * Math.min(1, t / 0.005);
  }
  addMono(bus, buf, secToS(t0), gain * size, 0);
  addMono(bus, air, secToS(t0), gain * size * 0.55, 0);
}

export function filmAir(bus, levelAt, from, to, seed = 137) {
  const s0 = secToS(from), s1 = Math.min(bus.n, secToS(to));
  const rl = rng(seed), rr = rng(seed + 1);
  const bpL = new Biquad('bp', 1900, 0.45), bpR = new Biquad('bp', 2100, 0.45);
  const lpL = new OnePole(4200, 'lp'), lpR = new OnePole(4200, 'lp');
  let lvl = 0;
  for (let i = s0; i < s1; i++) {
    const t = i / SR;
    if ((i & 63) === 0) lvl = levelAt(t);
    if (lvl <= 0) continue;
    const drift = 0.85 + 0.15 * Math.sin(TAU * 0.23 * t);
    bus.L[i] += lpL.tick(bpL.tick(rl() * 2 - 1)) * drift * lvl;
    bus.R[i] += lpR.tick(bpR.tick(rr() * 2 - 1)) * drift * lvl;
  }
}

// ---------------------------------------------------------------------------
// SPATIAL FX — tempo-synced warm stereo echo, luminous shimmer reverb, clean breath silence
export function stereoEcho(input, { timeL = 0.308, timeR = 0.322, feedback = 0.38, lp = 3200, hp = 260 } = {}) {
  const n = input.n, out = new Stereo(n);
  const dL = Math.max(1, Math.round(timeL * SR)), dR = Math.max(1, Math.round(timeR * SR));
  const bL = new Float64Array(dL), bR = new Float64Array(dR);
  const lpL = new OnePole(lp), lpR = new OnePole(lp), hpL = new OnePole(hp, 'hp'), hpR = new OnePole(hp, 'hp');
  let jL = 0, jR = 0;
  for (let i = 0; i < n; i++) {
    const yl = bL[jL], yr = bR[jR];
    // Gentle cross-feed creates a warm sunlit ping-pong halo
    bL[jL] = hpL.tick(lpL.tick(input.L[i] * 0.7 + input.R[i] * 0.3 + yr * feedback));
    bR[jR] = hpR.tick(lpR.tick(input.R[i] * 0.7 + input.L[i] * 0.3 + yl * feedback));
    out.L[i] = yl; out.R[i] = yr;
    jL = (jL + 1) % dL; jR = (jR + 1) % dR;
  }
  return out;
}

// Octave-up shimmer pitch-shifter (dual Hann-windowed overlapping delay grains, deterministic)
function octaveShift(input, grainSec = 0.085) {
  const n = input.n, out = new Stereo(n);
  const G = Math.max(256, Math.round(grainSec * SR));
  const ringL = new Float32Array(G * 2), ringR = new Float32Array(G * 2);
  const mask = G * 2;
  let w = 0, ph1 = 0, ph2 = 0.5;
  const inc = 1 / G; // reading at 2x speed → +1 octave
  for (let i = 0; i < n; i++) {
    ringL[w] = input.L[i]; ringR[w] = input.R[i];
    let l = 0, r = 0;
    for (const ph of [ph1, ph2]) {
      const win = 0.5 - 0.5 * Math.cos(TAU * ph);
      // delay decreases from G → 0 as ph goes 0 → 1 (speed = 2x!)
      const d = (1 - ph) * G;
      let rp = w - d; if (rp < 0) rp += mask;
      const i0 = Math.floor(rp) % mask, i1 = (i0 + 1) % mask, fr = rp - Math.floor(rp);
      l += (ringL[i0] * (1 - fr) + ringL[i1] * fr) * win;
      r += (ringR[i0] * (1 - fr) + ringR[i1] * fr) * win;
    }
    out.L[i] = l; out.R[i] = r;
    w = (w + 1) % mask;
    ph1 += inc; if (ph1 >= 1) ph1 -= 1;
    ph2 += inc; if (ph2 >= 1) ph2 -= 1;
  }
  return out;
}

export function shimmerReverb(input, { rt60 = 3.8, size = 1.32, damp = 6200, predelay = 0.028, hp = 210, width = 1.18, shimmerMix = 0.22 } = {}) {
  const hall = fdnReverb(input, { rt60, size, damp, predelay, hp, width });
  if (shimmerMix <= 0) return hall;
  // Feed a soft band-limited octave-up image of the reverb into a second silky diffuser
  const up = octaveShift(hall, 0.09);
  const lpL = new Biquad('lp', 6800, 0.7), lpR = new Biquad('lp', 6800, 0.7);
  const hpL = new Biquad('hp', 550, 0.7), hpR = new Biquad('hp', 550, 0.7);
  for (let i = 0; i < up.n; i++) {
    up.L[i] = lpL.tick(hpL.tick(up.L[i]));
    up.R[i] = lpR.tick(hpR.tick(up.R[i]));
  }
  const cloud = fdnReverb(up, { rt60: 2.8, size: 1.15, damp: 5400, predelay: 0.04, hp: 420, width: 1.25 });
  cloud.mixInto(hall, shimmerMix);
  return hall;
}

/** Smoothly carves out a true silence window (bar 48 beat 4: inhaling the light). */
export function silenceWindow(bus, fromSec, toSec, fadeOutSec = 0.012, fadeInSec = 0.004) {
  const s0 = Math.max(0, secToS(fromSec)), s1 = Math.min(bus.n, secToS(toSec));
  const fOut = Math.max(1, secToS(fadeOutSec)), fIn = Math.max(1, secToS(fadeInSec));
  for (let i = Math.max(0, s0 - fOut); i < s0; i++) {
    const g = 0.5 + 0.5 * Math.cos(Math.PI * (i - (s0 - fOut)) / fOut);
    bus.L[i] *= g; bus.R[i] *= g;
  }
  for (let i = s0; i < s1; i++) { bus.L[i] = 0; bus.R[i] = 0; }
  for (let i = s1; i < Math.min(bus.n, s1 + fIn); i++) {
    const g = 0.5 - 0.5 * Math.cos(Math.PI * (i - s1) / fIn);
    bus.L[i] *= g; bus.R[i] *= g;
  }
}
