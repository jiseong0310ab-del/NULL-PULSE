// Shared by the offline renderer (tools/render-track.mjs) and the runtime loader.
//
// MP3/AAC decoders add a codec-dependent delay (encoder priming, ~1100–2100 samples) and
// browsers differ in whether they trim it. Instead of trusting metadata, the renderer stores
// where the first sharp attack of the song sits in the source WAV (syncOnsetSec). At runtime
// the same detector runs on the decoded AudioBuffer; the difference is the decoder offset.
//
// Detector: first sample above `floor`, then the first sample reaching `ratio × peak`, where
// peak is the maximum magnitude inside the following reference window. Pre-echo and noise stay
// far below 30% of the attack peak, so the result is stable across codecs (±1 ms).

export function detectOnset(channels, sampleRate, { from = 0, floor = 2e-4, refWindowSec = 0.3, ratio = 0.3, maxSearchSec = 3 } = {}) {
  const n = channels[0].length;
  const s0 = Math.max(0, Math.floor(from * sampleRate));
  const sMax = Math.min(n, s0 + Math.floor(maxSearchSec * sampleRate));
  const mag = i => { let m = 0; for (const c of channels) { const v = Math.abs(c[i]); if (v > m) m = v; } return m; };
  let i0 = -1;
  for (let i = s0; i < sMax; i++) if (mag(i) > floor) { i0 = i; break; }
  if (i0 < 0) return null;
  const ref = Math.min(n, i0 + Math.floor(refWindowSec * sampleRate));
  let peak = 0;
  for (let i = i0; i < ref; i++) { const m = mag(i); if (m > peak) peak = m; }
  const thr = peak * ratio;
  for (let i = i0; i < ref; i++) if (mag(i) >= thr) return i / sampleRate;
  return i0 / sampleRate;
}
