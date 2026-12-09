// Deterministic, frame-rate independent timeline primitives for directed GPU scenes.
// Everything here is a pure function of time: rendering at t=1.37s always produces the same state,
// whether the device runs at 30, 60 or 120 Hz, or the Look Lab scrubs backwards.

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => t * t * (3 - 2 * t);

export const EASE = {
  linear: t => t,
  in: t => t * t * t,
  out: t => 1 - (1 - t) ** 3,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  expoOut: t => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)),
  expoIn: t => (t <= 0 ? 0 : 2 ** (10 * t - 10)),
  expoInOut: t => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 2 ** (20 * t - 10) / 2 : (2 - 2 ** (-20 * t + 10)) / 2),
  backOut: t => { const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
  // a held value that jumps: graphic "cut" motion inside a shot
  step: t => (t < 1 ? 0 : 1),
  steps4: t => Math.min(1, Math.floor(t * 4 + 1e-6) / 4),
  steps8: t => Math.min(1, Math.floor(t * 8 + 1e-6) / 8),
};

const easeOf = e => (typeof e === 'function' ? e : EASE[e] ?? EASE.inOut);

/**
 * Keyframe track. keys: [[time, value, ease?], ...] sorted by time. value: number or number[].
 * The ease on key k shapes the segment that ENDS at key k.
 */
export function track(keys) {
  const k = keys.map(([t, v, e]) => [t, v, easeOf(e)]);
  for (let i = 1; i < k.length; i++) if (!(k[i][0] >= k[i - 1][0])) throw new Error('track keys must be sorted');
  return t => {
    if (t <= k[0][0]) return k[0][1];
    const last = k[k.length - 1];
    if (t >= last[0]) return last[1];
    let i = 1;
    while (k[i][0] < t) i++;
    const [t0, v0] = k[i - 1], [t1, v1, ease] = k[i];
    const u = t1 === t0 ? 1 : ease((t - t0) / (t1 - t0));
    return Array.isArray(v0) ? v0.map((a, j) => lerp(a, v1[j], u)) : lerp(v0, v1, u);
  };
}

/** Constant-or-track helper used by shot definitions. */
export const sampleValue = (v, t) => (typeof v === 'function' ? v(t) : v);

/**
 * A sequence of shots with hard cuts. Each shot: { id, start, end, sample(localT, shotT01) => partial state }.
 * Returns { shot, local, u, state } for absolute time t. Shots never blend across a cut.
 */
export function sequence(shots) {
  for (let i = 1; i < shots.length; i++) {
    if (Math.abs(shots[i].start - shots[i - 1].end) > 1e-9) throw new Error(`gap between ${shots[i - 1].id} and ${shots[i].id}`);
  }
  const end = shots[shots.length - 1].end;
  return {
    shots, end,
    at(t) {
      const tt = clamp(t, shots[0].start, end);
      let shot = shots[shots.length - 1];
      for (const s of shots) if (tt < s.end) { shot = s; break; }
      const local = tt - shot.start, dur = shot.end - shot.start;
      return { shot, local, u: dur > 0 ? clamp(local / dur) : 1 };
    },
  };
}

/** Deep merge of plain state objects (later wins). Arrays are replaced, not merged. */
export function merge(base, ...layers) {
  const out = structuredCloneSafe(base);
  for (const layer of layers) apply(out, layer);
  return out;
}
function apply(target, src) {
  if (!src) return;
  for (const [key, value] of Object.entries(src)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (!target[key] || typeof target[key] !== 'object' || Array.isArray(target[key])) target[key] = {};
      apply(target[key], value);
    } else target[key] = Array.isArray(value) ? value.slice() : value;
  }
}
function structuredCloneSafe(v) {
  if (Array.isArray(v)) return v.map(structuredCloneSafe);
  if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = structuredCloneSafe(v[k]); return o; }
  return v;
}

/** Deterministic hash noise in [0,1): used for grain seeds and per-piece jitter. */
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** A soft periodic pulse (heartbeat-like double bump) with period p seconds, value in [0,1]. */
export function heartbeat(t, p = 0.92) {
  const x = ((t % p) + p) % p / p;
  const a = Math.exp(-((x - 0.06) ** 2) / 0.0012);
  const b = 0.55 * Math.exp(-((x - 0.2) ** 2) / 0.0018);
  return clamp(a + b);
}
