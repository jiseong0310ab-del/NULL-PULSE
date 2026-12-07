// Core DSP helpers for the offline renderer. Pure JS, deterministic, no dependencies.
export const SR = 44100;
export const TAU = Math.PI * 2;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const mtof = m => 440 * 2 ** ((m - 69) / 12);
export const dbToGain = d => 10 ** (d / 20);
export const gainToDb = g => 20 * Math.log10(Math.max(1e-12, g));
export const cents = c => 2 ** (c / 1200);

// Deterministic PRNG (mulberry32). Every random-looking detail in the track is seeded.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Stereo {
  constructor(n) { this.n = n; this.L = new Float32Array(n); this.R = new Float32Array(n); }
  mixInto(dst, gain = 1) { const { L, R } = this; for (let i = 0; i < this.n; i++) { dst.L[i] += L[i] * gain; dst.R[i] += R[i] * gain; } }
  scale(g) { for (let i = 0; i < this.n; i++) { this.L[i] *= g; this.R[i] *= g; } }
  clone() { const s = new Stereo(this.n); s.L.set(this.L); s.R.set(this.R); return s; }
}

// equal-power pan, p ∈ [-1, 1]
export function pan(p) { const a = (clamp(p, -1, 1) + 1) * Math.PI / 4; return [Math.cos(a), Math.sin(a)]; }

// add a mono Float64/32 buffer into a stereo bus at sample offset
export function addMono(bus, buf, offset, gain, p = 0) {
  const [gl, gr] = pan(p);
  const a = gain * gl, b = gain * gr;
  const end = Math.min(bus.n, offset + buf.length);
  for (let i = Math.max(0, offset); i < end; i++) { const x = buf[i - offset]; bus.L[i] += x * a; bus.R[i] += x * b; }
}
export function addStereo(bus, l, r, offset, gain) {
  const end = Math.min(bus.n, offset + l.length);
  for (let i = Math.max(0, offset); i < end; i++) { bus.L[i] += l[i - offset] * gain; bus.R[i] += r[i - offset] * gain; }
}

// piece-wise linear automation lane, breakpoints sorted by time (seconds)
export function lane(points) {
  const ts = points.map(p => p[0]), vs = points.map(p => p[1]);
  return t => {
    if (t <= ts[0]) return vs[0];
    if (t >= ts[ts.length - 1]) return vs[vs.length - 1];
    let lo = 0, hi = ts.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ts[m] <= t) lo = m; else hi = m; }
    const u = (t - ts[lo]) / (ts[hi] - ts[lo]);
    return vs[lo] + (vs[hi] - vs[lo]) * u;
  };
}

// PolyBLEP residual for band-limited saw/square
export function polyblep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}
