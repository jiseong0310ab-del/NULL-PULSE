import { SR, Stereo, clamp, dbToGain } from './core.mjs';
import { Biquad, OnePole } from './filters.mjs';

// ---------------------------------------------------------------------------
// FDN reverb: 4 input allpass diffusers → 8-line feedback delay network with a
// Hadamard mixing matrix and per-line high-frequency damping.
const FDN_MS = [37.3, 43.9, 51.7, 59.3, 67.1, 73.7, 83.3, 97.1];
export function fdnReverb(input, { rt60 = 3, size = 1, damp = 5500, predelay = 0.02, hp = 180, width = 1 } = {}) {
  const n = input.n, out = new Stereo(n);
  const lens = FDN_MS.map(ms => Math.round(ms * size * SR / 1000));
  const bufs = lens.map(l => new Float64Array(l)), idx = lens.map(() => 0);
  const gains = lens.map(l => 10 ** (-3 * l / (rt60 * SR)));
  const lpa = Math.exp(-2 * Math.PI * damp / SR), lpz = lens.map(() => 0);
  const apLen = [142, 107, 379, 277].map(l => Math.round(l * size)), apBuf = apLen.map(l => new Float64Array(l)), apIdx = apLen.map(() => 0);
  const pd = Math.max(1, Math.round(predelay * SR)), pdBuf = new Float64Array(pd); let pdI = 0;
  const hpf = new Biquad('hp', hp, 0.7);
  const x = new Float64Array(8);
  const s8 = 1 / Math.sqrt(8);
  for (let i = 0; i < n; i++) {
    let v = hpf.tick((input.L[i] + input.R[i]) * 0.5);
    const d = pdBuf[pdI]; pdBuf[pdI] = v; pdI = (pdI + 1) % pd; v = d;
    for (let k = 0; k < 4; k++) { // Schroeder allpass, g = 0.7
      const b = apBuf[k], j = apIdx[k], z = b[j], y = -0.7 * v + z;
      b[j] = v + 0.7 * y; apIdx[k] = (j + 1) % apLen[k]; v = y;
    }
    for (let k = 0; k < 8; k++) {
      const s = bufs[k][idx[k]];
      lpz[k] = s * (1 - lpa) + lpz[k] * lpa;
      x[k] = lpz[k] * gains[k];
    }
    out.L[i] = (x[0] - x[2] + x[4] - x[6]) * 0.5;
    out.R[i] = (x[1] - x[3] + x[5] - x[7]) * 0.5;
    // fast Walsh–Hadamard transform (in place)
    for (let h = 1; h < 8; h <<= 1) for (let a = 0; a < 8; a += h << 1) for (let b = a; b < a + h; b++) {
      const p = x[b], q = x[b + h]; x[b] = p + q; x[b + h] = p - q;
    }
    for (let k = 0; k < 8; k++) {
      bufs[k][idx[k]] = x[k] * s8 + v * (k & 1 ? 0.5 : -0.5);
      idx[k] = (idx[k] + 1) % lens[k];
    }
  }
  if (width !== 1) for (let i = 0; i < n; i++) { const m = (out.L[i] + out.R[i]) / 2, s = (out.L[i] - out.R[i]) / 2 * width; out.L[i] = m + s; out.R[i] = m - s; }
  return out;
}

// Tempo-synced ping-pong delay with filtered feedback
export function pingPong(input, { time = 0.35, feedback = 0.38, lp = 3800, hp = 280 } = {}) {
  const n = input.n, out = new Stereo(n), d = Math.round(time * SR);
  const bl = new Float64Array(d), br = new Float64Array(d);
  const fl = new OnePole(lp), fr = new OnePole(lp), hl = new OnePole(hp, 'hp'), hr = new OnePole(hp, 'hp');
  let j = 0;
  for (let i = 0; i < n; i++) {
    const inM = (input.L[i] + input.R[i]) * 0.5;
    const yl = bl[j], yr = br[j];
    bl[j] = hl.tick(fl.tick(inM + yr * feedback));
    br[j] = hr.tick(fr.tick(yl * feedback));
    out.L[i] = yl; out.R[i] = yr;
    j = (j + 1) % d;
  }
  return out;
}

// Sidechain gain curve from trigger times (seconds). depth 0..1
export function duckCurve(n, triggers, { depth = 0.6, attack = 0.004, release = 0.13, hold = 0.01 } = {}) {
  const g = new Float32Array(n).fill(1);
  for (const t of triggers) {
    const s = Math.round(t * SR), len = Math.round((hold + release * 5) * SR);
    for (let i = 0; i < len && s + i < n; i++) {
      const u = i / SR;
      const amt = u < attack ? u / attack : u < attack + hold ? 1 : Math.exp(-(u - attack - hold) / release);
      const v = 1 - depth * amt;
      if (v < g[s + i]) g[s + i] = v;
    }
    // pre-attack ramp so the duck starts with the kick, not before it
  }
  return g;
}
export function applyGain(bus, g) { for (let i = 0; i < bus.n; i++) { bus.L[i] *= g[i]; bus.R[i] *= g[i]; } }

// Feed-forward stereo-linked compressor with soft knee
export function compressor(bus, { threshold = -18, ratio = 3, attack = 0.005, release = 0.12, knee = 6, makeup = 0 } = {}) {
  const aA = Math.exp(-1 / (attack * SR)), aR = Math.exp(-1 / (release * SR));
  let env = 0; const mk = dbToGain(makeup);
  for (let i = 0; i < bus.n; i++) {
    const x = Math.max(Math.abs(bus.L[i]), Math.abs(bus.R[i]));
    env = x > env ? aA * env + (1 - aA) * x : aR * env + (1 - aR) * x;
    const lv = 20 * Math.log10(env + 1e-9);
    let over = lv - threshold, gr = 0;
    if (over > knee / 2) gr = over * (1 - 1 / ratio);
    else if (over > -knee / 2) gr = (1 - 1 / ratio) * (over + knee / 2) ** 2 / (2 * knee);
    const g = dbToGain(-gr) * mk;
    bus.L[i] *= g; bus.R[i] *= g;
  }
}

// Look-ahead brick-wall limiter (sample peak). Gain reaches its target before the peak.
export function limiter(bus, { ceilingDb = -1, lookahead = 0.004, release = 0.09 } = {}) {
  const n = bus.n, c = dbToGain(ceilingDb), La = Math.max(2, Math.round(lookahead * SR));
  const req = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(bus.L[i]), Math.abs(bus.R[i])); req[i] = p > c ? c / p : 1; }
  // sliding-window minimum over [i, i+La]
  const gmin = new Float32Array(n), dq = new Int32Array(n + La + 1); let h = 0, t = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (t > h && req[dq[t - 1]] >= req[i]) t--;
    dq[t++] = i;
    while (dq[h] > i + La) h++;
    gmin[i] = req[dq[h]];
  }
  const rc = Math.exp(-1 / (release * SR));
  // s ≤ gmin always (instant attack, exponential release); a trailing box average of s over La
  // samples is therefore ≤ the gain required at every peak inside the look-ahead window.
  let s = 1, acc = La; const ring = new Float32Array(La).fill(1); let ri = 0;
  let minG = 1, over1 = 0, over3 = 0;
  for (let i = 0; i < n; i++) {
    s = gmin[i] < s ? gmin[i] : gmin[i] + (s - gmin[i]) * rc;
    acc += s - ring[ri]; ring[ri] = s; ri = (ri + 1) % La;
    const gg = Math.min(1, acc / La);
    if (gg < minG) minG = gg; if (gg < 0.891) over1++; if (gg < 0.708) over3++;
    let l = bus.L[i] * gg, r = bus.R[i] * gg;
    // safety: should never engage
    if (l > c) l = c; else if (l < -c) l = -c;
    if (r > c) r = c; else if (r < -c) r = -c;
    bus.L[i] = l; bus.R[i] = r;
  }
  return { maxGrDb: -20 * Math.log10(minG), pctOver1dB: 100 * over1 / n, pctOver3dB: 100 * over3 / n };
}

// Beat-repeat ("stutter") inside [a,b) seconds. slices are lengths in seconds.
export function stutter(bus, a, b, slices, { crush = false, pitchDrop = false } = {}) {
  const s0 = Math.round(a * SR), s1 = Math.min(bus.n, Math.round(b * SR));
  const srcL = bus.L.slice(s0, s1), srcR = bus.R.slice(s0, s1);
  const fade = Math.round(0.0025 * SR);
  let cur = s0, k = 0;
  while (cur < s1) {
    const sl = Math.round((slices[Math.min(k, slices.length - 1)]) * SR);
    const rate = pitchDrop ? Math.max(0.45, 1 - 0.12 * k) : 1;
    for (let i = 0; i < sl && cur + i < s1; i++) {
      const sp = i * rate, i0 = Math.floor(sp), fr = sp - i0;
      if (i0 + 1 >= srcL.length) break;
      let l = srcL[i0] * (1 - fr) + srcL[i0 + 1] * fr, r = srcR[i0] * (1 - fr) + srcR[i0 + 1] * fr;
      const e = Math.min(1, i / fade, (sl - i) / fade);
      if (crush) { const q = 10 - Math.min(6, k); l = Math.round(l * q) / q; r = Math.round(r * q) / q; }
      bus.L[cur + i] = l * e; bus.R[cur + i] = r * e;
    }
    cur += sl; k++;
  }
}

// Gate drop-outs (seconds) with short ramps
export function dropout(bus, a, len) {
  const s0 = Math.round(a * SR), s1 = Math.min(bus.n, Math.round((a + len) * SR)), r = Math.round(0.003 * SR);
  for (let i = s0 - r; i < s1 + r; i++) {
    if (i < 0 || i >= bus.n) continue;
    const g = i < s0 ? (s0 - i) / r : i >= s1 ? (i - s1) / r : 0;
    bus.L[i] *= g; bus.R[i] *= g;
  }
}

// Time-varying bit-crush/sample-hold mix; amountAt(t) 0..1
export function crushAutomation(bus, amountAt, from, to) {
  const s0 = Math.round(from * SR), s1 = Math.min(bus.n, Math.round(to * SR));
  let hl = 0, hr = 0;
  for (let i = s0; i < s1; i++) {
    const a = amountAt(i / SR);
    if (a <= 0) continue;
    const hold = 1 + Math.round(a * 9), q = 2 ** (12 - a * 8);
    if (i % hold === 0) { hl = Math.round(bus.L[i] * q) / q; hr = Math.round(bus.R[i] * q) / q; }
    bus.L[i] = bus.L[i] * (1 - a) + hl * a; bus.R[i] = bus.R[i] * (1 - a) + hr * a;
  }
}

export function peakOf(bus) { let p = 0; for (let i = 0; i < bus.n; i++) p = Math.max(p, Math.abs(bus.L[i]), Math.abs(bus.R[i])); return p; }
export function rmsOf(bus, a = 0, b = bus.n) { let s = 0; for (let i = a; i < b; i++) s += bus.L[i] ** 2 + bus.R[i] ** 2; return Math.sqrt(s / (2 * Math.max(1, b - a))); }
