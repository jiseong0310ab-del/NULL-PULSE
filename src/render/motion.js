// Motion design toolkit. Everything is a pure function of time so scenes stay deterministic.
//
//   anticipation  backIn / anticipate(): compress just *before* a known musical hit
//   overshoot     backOut / spring(): pass the target, settle
//   follow-through  delayed(): each layer reacts to the same hit a few ms later
//   stagger       stagger(): pieces arrive one after another
//   rhythmic hold hold(): the move happens in the first slice of the beat, then stops dead
import { clamp } from './motifs.js';

export const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
export const expoOut = u => (u >= 1 ? 1 : 1 - 2 ** (-10 * clamp(u, 0, 1)));
export const backOut = (u, s = 1.9) => { u = clamp(u, 0, 1) - 1; return 1 + (s + 1) * u ** 3 + s * u ** 2; };
export const backIn = (u, s = 1.9) => { u = clamp(u, 0, 1); return (s + 1) * u ** 3 - s * u ** 2; };

/** Damped spring response to an impulse `age` seconds ago: 0 → peaks → settles at 0. */
export const spring = (age, freq = 7, damp = 9) => (age < 0 || !Number.isFinite(age) || age > 3 ? 0 : Math.exp(-damp * age) * Math.sin(2 * Math.PI * freq * age));

/** Ease confined to the first 1/k of a beat — the rest of the beat holds still. */
export const hold = (phase, k = 5, fn = expoOut) => fn(clamp(phase * k, 0, 1));

/** Progress of item i of n when the whole group moves over u ∈ 0..1 with `spread` overlap. */
export const stagger = (u, i, n, spread = 0.6) => {
  const span = 1 - spread, start = n > 1 ? (i / (n - 1)) * spread : 0;
  return clamp((u - start) / Math.max(1e-3, span), 0, 1);
};

/** -1..0 compression in the `lead` seconds before the next hit (anticipation). */
export const anticipate = (until, lead = 0.09) => (until > 0 && until < lead ? -backIn(1 - until / lead, 1.2) : 0);

/** Musical envelope for a list of hit times: age since last, time to next, index. */
export function hits(list, t) {
  let lo = 0, hi = list.length;
  while (lo < hi) { const mid = (lo + hi) >>> 1; if (list[mid] <= t) lo = mid + 1; else hi = mid; }
  const i = lo - 1;
  return { i, age: i < 0 ? Infinity : t - list[i], next: lo < list.length ? list[lo] - t : Infinity };
}

/** Same hit seen by a layer `delay` seconds later (follow-through). */
export const delayed = (env, delay) => ({ ...env, age: env.age - delay });

/** Classic "kick body": anticipation squeeze, then overshooting spring. Returns a scale offset. */
export const kickBody = (env, amount = 0.05) => anticipate(env.next) * amount * 0.6 + spring(env.age, 6, 10) * amount;
