// Independent Neuro / Glitch D&B DSP voice bank for TRACK 02 (SYNAPTIC ERROR) Remaster Candidate.
// Zero overlap with TRACK 01's `instruments.mjs` acoustic piano or warm EDM supersaw:
//   - fmCyberLead    2-op through-zero FM + soft wavefolder lead (razor-bright cybernetic bite)
//   - rhodesTine     glassy electric bell-tine keyboard (used in SWITCH/BREAK/CODA, never solo intro)
//   - neuroBass      mono sub + dual-peak moving-notch/bandpass stereo Reese growl
//   - formantChop    synthetic 3-formant vocal-tract micro-chop stabs (100% deterministic DSP)
//   - acidPluck      resonant 303/FM tech-arpeggio pluck
//   - glassHollowPad cool airy odd-harmonic cyber pad
import { SR, TAU, clamp, mtof, cents, rng, pan, addMono, addStereo, polyblep } from './core.mjs';
import { Biquad, SVF, OnePole } from './filters.mjs';

const secToS = s => Math.round(s * SR);

/** 2-operator FM + wavefolder cyber lead: crisp attack, glassy harmonic bite, stereo width. */
export function fmCyberLead(bus, t0, dur, midi, vel, {
  gain = 0.16, ratio = 2.0, index = 2.6, fold = 1.65, cutoff = 5200, seed = 11,
} = {}) {
  const f0 = mtof(midi);
  const rel = 0.16, len = secToS(dur + rel) + 32, off = secToS(dur);
  const rnd = rng(seed * 9973 + midi * 41 + Math.round(t0 * 1000));
  const L = new Float32Array(len), R = new Float32Array(len);
  const fl = new SVF(), fr = new SVF();
  const det = [cents(-9), cents(9)];
  let cL = rnd() * TAU, mL = rnd() * TAU, cR = rnd() * TAU, mR = rnd() * TAU;
  let env = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const target = i < off ? (t < 0.003 ? t / 0.003 : 0.68 + 0.32 * Math.exp(-(t - 0.003) / 0.14)) : 0;
    env = i < off ? target : env * Math.exp(-1 / (rel * 0.3 * SR));
    const idx = index * (0.28 + 0.72 * Math.exp(-t / 0.085)) * (0.65 + 0.35 * vel);
    const vib = t > 0.18 ? Math.sin(TAU * 6.0 * t) * (cents(5) - 1) * Math.min(1, (t - 0.18) / 0.2) : 0;
    const fL = f0 * det[0] * (1 + vib), fR = f0 * det[1] * (1 + vib);
    mL += TAU * fL * ratio / SR;
    mR += TAU * fR * ratio / SR;
    cL += TAU * fL / SR;
    cR += TAU * fR / SR;
    const rawL = Math.sin(cL + idx * Math.sin(mL)) + 0.28 * Math.sin(cL * 2 + idx * 0.4 * Math.sin(mL * 1.5));
    const rawR = Math.sin(cR + idx * Math.sin(mR)) + 0.28 * Math.sin(cR * 2 + idx * 0.4 * Math.sin(mR * 1.5));
    // Soft metallic wavefold shimmer
    const wL = Math.sin(rawL * fold) * 0.65 + Math.tanh(rawL * 1.4) * 0.35;
    const wR = Math.sin(rawR * fold) * 0.65 + Math.tanh(rawR * 1.4) * 0.35;
    if ((i & 31) === 0) {
      const fc = clamp(f0 * 1.8 + cutoff * (0.42 + 0.58 * Math.exp(-t / 0.16)) * (0.65 + 0.35 * vel), 320, 14500);
      fl.set(fc, 1.05); fr.set(fc * 1.03, 1.05);
    }
    L[i] = fl.lp(wL) * env;
    R[i] = fr.lp(wR) * env;
  }
  addStereo(bus, L, R, secToS(t0), gain * (0.55 + 0.45 * vel));
}

/** Glassy electric Rhodes / DX bell-tine voice (replaces TR01 piano in SWITCH, BREAK, and CODA). */
export function rhodesTine(bus, t0, dur, midi, vel, { gain = 0.22, tremRate = 5.2, seed = 23 } = {}) {
  const f0 = mtof(midi), v = clamp(vel, 0.08, 1);
  const rel = 0.38, len = secToS(dur + rel) + 32, off = secToS(dur);
  const rnd = rng(seed * 5381 + midi * 13);
  const L = new Float32Array(len), R = new Float32Array(len);
  const p = clamp((midi - 62) / 42, -0.5, 0.5);
  const [gL, gR] = pan(p);
  let ph1 = rnd() * TAU, ph2 = rnd() * TAU, phTine = rnd() * TAU, phMod = rnd() * TAU;
  const tineRatio = midi > 76 ? 7.0 : 14.0;
  let env = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const bodyEnv = i < off
      ? Math.min(1, t / 0.0025) * (0.42 * Math.exp(-t / 0.45) + 0.58 * Math.exp(-t / 1.9))
      : env * Math.exp(-1 / (rel * 0.35 * SR));
    env = bodyEnv;
    const tineEnv = Math.min(1, t / 0.0012) * Math.exp(-t / 0.055) * (0.22 + 0.55 * v);
    ph1 += TAU * f0 / SR;
    ph2 += TAU * (f0 * 2.002) / SR;
    phMod += TAU * (f0 * tineRatio) / SR;
    phTine += TAU * f0 / SR;
    const body = Math.sin(ph1) + 0.16 * Math.sin(ph2) * Math.exp(-t / 0.35);
    const tine = Math.sin(phTine + 2.4 * tineEnv * Math.sin(phMod)) * tineEnv * 0.5;
    const sig = Math.tanh((body + tine) * (1.15 + 0.5 * v)) * bodyEnv;
    const trem = 0.86 + 0.14 * Math.sin(TAU * tremRate * t);
    const tremR = 0.86 - 0.14 * Math.sin(TAU * tremRate * t);
    L[i] = sig * gL * trem;
    R[i] = sig * gR * tremR;
  }
  addStereo(bus, L, R, secToS(t0), gain * (0.5 + 0.5 * v));
}

/** Dual-layer Neuro Reese: moving stereo notch + bandpass growl for unmistakable D&B weight. */
export function neuroBass(bus, t0, dur, midi, vel, {
  gain = 0.16, cutoffAt = () => 1100, notchAt = () => 620, drive = 2.8, seed = 41,
} = {}) {
  const f = mtof(midi), len = secToS(dur + 0.05), off = secToS(dur);
  const rnd = rng(seed * 7331 + midi * 19 + Math.round(t0 * 1000));
  const det = [cents(-22), cents(-8), cents(9), cents(23)];
  const ph = det.map(() => rnd());
  let subPh = 0;
  const L = new Float32Array(len), R = new Float32Array(len);
  const lpL = new SVF(), lpR = new SVF();
  const bpL = new SVF(), bpR = new SVF();
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    let s = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const dt = f * det[k] / SR;
      ph[k] += dt; if (ph[k] >= 1) ph[k] -= 1;
      const saw = 2 * ph[k] - 1 - polyblep(ph[k], dt);
      const sq = ph[k] < 0.38 ? 0.65 : -0.65;
      s[k] = k % 2 ? saw * 0.72 + sq * 0.28 : saw;
    }
    subPh += TAU * f / SR;
    if ((i & 31) === 0) {
      const fc = clamp(cutoffAt(t0 + t), 180, 4800);
      const nc = clamp(notchAt(t0 + t), 220, 2600);
      lpL.set(fc, 1.35); lpR.set(fc * 1.05, 1.35);
      bpL.set(nc, 2.2);  bpR.set(nc * 1.12, 2.2);
    }
    const e = Math.min(1, t / 0.004) * (i < off ? 1 : Math.exp(-(i - off) / (0.015 * SR)));
    const rawL = 0.56 * s[0] + 0.44 * s[1];
    const rawR = 0.56 * s[2] + 0.44 * s[3];
    // Sculpted neuro mid-bite: LP body minus partial notch + resonant upper formant peak
    const midL = Math.tanh(drive * (lpL.lp(rawL) - 0.38 * bpL.bp(rawL) + 0.42 * Math.tanh(bpL.hp(rawL) * 1.2)));
    const midR = Math.tanh(drive * (lpR.lp(rawR) - 0.38 * bpR.bp(rawR) + 0.42 * Math.tanh(bpR.hp(rawR) * 1.2)));
    const sub = Math.sin(subPh) * 0.22;
    L[i] = (midL * 0.85 + sub) * e;
    R[i] = (midR * 0.85 + sub) * e;
  }
  addStereo(bus, L, R, secToS(t0), gain * vel);
}

// Synthetic vocal-tract formant frequencies (F1, F2, F3 Hz) for non-lexical glitch micro-chops
const VOWELS = [
  [720, 1280, 2650], // ah
  [520, 1950, 2750], // eh
  [360, 2320, 3050], // ih
  [440, 920,  2550], // oo
];

/** Synthetic non-lexical vocal-formant chop stab (gives high-tech neuro-liquid vocal chop texture). */
export function formantChop(bus, t0, dur, midi, vel, { vowel = 0, panPos = 0, gain = 0.14, seed = 53 } = {}) {
  const f0 = mtof(midi);
  const len = secToS(dur + 0.06), off = secToS(dur);
  const rnd = rng(seed * 3571 + midi * 29 + Math.round(t0 * 1000));
  const [f1, f2, f3] = VOWELS[((vowel % VOWELS.length) + VOWELS.length) % VOWELS.length];
  const b1 = new Biquad('bp', f1, 4.5), b2 = new Biquad('bp', f2, 5.5), b3 = new Biquad('bp', f3, 6.0);
  const buf = new Float64Array(len);
  let ph = rnd();
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    // Slight pitch glide into target for authentic chopped-vocal inflection
    const glide = 1 - 0.07 * Math.exp(-t / 0.025);
    const dt = (f0 * glide) / SR;
    ph += dt; if (ph >= 1) ph -= 1;
    // Bright glottal pulse + tiny breath noise
    const exc = (2 * ph - 1 - polyblep(ph, dt)) + (rnd() * 2 - 1) * 0.08;
    const vox = b1.tick(exc) * 1.15 + b2.tick(exc) * 0.9 + b3.tick(exc) * 0.45;
    const env = Math.min(1, t / 0.005) * (i < off ? (0.8 + 0.2 * Math.exp(-t / 0.09)) : Math.exp(-(i - off) / (0.016 * SR)));
    buf[i] = Math.tanh(vox * 1.9) * env;
  }
  addMono(bus, buf, secToS(t0), gain * vel, panPos);
}

/** Resonant FM/303 acid-tech arp pluck (dry, percussive, zero TR01 harp-pluck overlap). */
export function acidPluck(bus, t0, midi, vel, { base = 1800, p = 0, gain = 0.15 } = {}) {
  const f0 = mtof(midi);
  const len = secToS(0.19);
  const buf = new Float64Array(len);
  const fl = new SVF();
  let ph = 0, mod = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.0018) * Math.exp(-t / 0.052);
    const pitchSnap = 1 + 0.05 * Math.exp(-t / 0.007);
    const dt = (f0 * pitchSnap) / SR;
    ph += dt; if (ph >= 1) ph -= 1;
    mod += TAU * (f0 * 3.0) / SR;
    const saw = 2 * ph - 1 - polyblep(ph, dt);
    const x = saw * 0.72 + Math.sin(TAU * ph + 1.1 * env * Math.sin(mod)) * 0.28;
    if ((i & 15) === 0) fl.set(clamp(f0 * 1.2 + base * (0.25 + 1.5 * Math.exp(-t / 0.032)), 260, 12000), 2.4);
    buf[i] = Math.tanh(fl.lp(x) * 1.35) * env;
  }
  addMono(bus, buf, secToS(t0), gain * (0.55 + 0.45 * vel), p);
}

/** Cool hollow metallic glass pad for cybernetic tension (keeps midrange clean for breaks). */
export function glassHollowPad(bus, t0, dur, notes, { attack = 0.45, release = 0.9, gain = 0.048, seed = 17 } = {}) {
  const rnd = rng(seed * 13 + Math.round(t0 * 100));
  const len = secToS(dur + release), off = secToS(dur);
  const L = new Float32Array(len), R = new Float32Array(len);
  const voices = [];
  for (const m of notes) {
    for (const [dc, panPos] of [[-11, -0.78], [11, 0.78]]) {
      voices.push({ f: mtof(m) * cents(dc), ph: rnd() * TAU, mPh: rnd() * TAU, g: pan(panPos) });
    }
  }
  const relCoef = Math.exp(-1 / (release * 0.28 * SR));
  let env = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    env = i < off ? Math.min(1, t / Math.max(0.02, attack)) : env * relCoef;
    const lfo = 0.35 + 0.25 * Math.sin(TAU * 0.45 * t);
    let l = 0, r = 0;
    for (const v of voices) {
      v.ph += TAU * v.f / SR;
      v.mPh += TAU * (v.f * 3.0) / SR;
      const x = Math.sin(v.ph + lfo * Math.sin(v.mPh)) * 0.7 + Math.sin(v.ph * 2) * 0.18;
      l += x * v.g[0]; r += x * v.g[1];
    }
    const sc = env / Math.sqrt(Math.max(1, voices.length));
    L[i] = l * sc; R[i] = r * sc;
  }
  addStereo(bus, L, R, secToS(t0), gain);
}

/** Tight transient-shaped breakbeat hi-hat & metallic neuro shaker (distinct from TR01 hat). */
export function neuroHat(bus, t0, vel, { open = false, gain = 0.16, p = 0.18 } = {}) {
  const len = secToS(open ? 0.22 : 0.055);
  const buf = new Float64Array(len);
  const rnd = rng(91 + Math.round(t0 * 2000));
  const hp = new OnePole(7200, 'hp');
  const bp = new Biquad('bp', open ? 9400 : 11200, 1.4);
  const decay = open ? 0.068 : 0.015;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const n = rnd() * 2 - 1;
    const env = Math.min(1, t / 0.0005) * Math.exp(-t / decay);
    buf[i] = (hp.tick(n) * 0.55 + bp.tick(n) * 0.65) * env;
  }
  addMono(bus, buf, secToS(t0), gain * vel, p);
}
