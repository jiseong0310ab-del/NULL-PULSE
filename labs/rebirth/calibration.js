// Latency calibration (RB1-06): audio and visual offsets are measured separately.
//   A (audio offset) = median(tap − click)      → judge time = raw input time − A
//   err_v            = median(tap − visual cue)  → render time = raw clock + (err_v − A)
// All times in ms on the audio clock. Pure.
export const CALIB = Object.freeze({ window: 250, keepLast: 12, minTaps: 8, maxSpread: 60 });

export function median(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
/** Offsets of taps to their nearest cue (only taps within ±window). */
export function tapOffsets(taps, cues, window = CALIB.window) {
  const out = [];
  for (const t of taps) {
    let best = null;
    for (const c of cues) if (best == null || Math.abs(t - c) < Math.abs(best)) best = t - c;
    if (best != null && Math.abs(best) <= window) out.push(best);
  }
  return out;
}
/** Median of the last taps with a spread check (median absolute deviation, ms). */
export function measure(taps, cues, o = {}) {
  const k = { ...CALIB, ...o };
  const offs = tapOffsets(taps, cues, k.window).slice(-k.keepLast);
  const m = median(offs);
  const spread = m == null ? null : median(offs.map(v => Math.abs(v - m)));
  return { offset: m == null ? null : Math.round(m), spread, count: offs.length, ok: offs.length >= k.minTaps && spread != null && spread <= k.maxSpread };
}
/** Visual render offset from the two measurements. */
export const visualOffsetFrom = (errV, audioOffset) => Math.round(errV - audioOffset);
