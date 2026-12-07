// Library preview: the selected album's highlight, looped on whole bars, crossfaded between albums.
//
// * starts only after GameAudio.unlock() ran inside a user gesture (iOS Safari autoplay rule)
// * one voice per loop pass; a new album fades the old voices out while its own fades in, so fast
//   swipes never stack sound — every voice is stopped on schedule and disconnected when it ends
// * loop seams sit on a downbeat: the next pass starts exactly where the window's last bar ends
// * beat() gives the art the musical position it is hearing (output latency compensated)
import { previewWindow } from './library-model.js';

const FADE_IN = 0.28, ALBUM_FADE = 0.42, SEAM = 0.06, TAIL = 0.5;

export class PreviewPlayer {
  /** @param {import('./audio.js').GameAudio} audio */
  constructor(audio) {
    this.audio = audio;
    this.voices = new Set();
    this.current = null;   // { track, window, when } — the pass being heard
    this.timer = 0;
    this.revision = 0;
  }

  get playing() { return !!this.current; }
  get trackId() { return this.current?.track.id ?? null; }

  /** Crossfade to `track` (decoded = GameAudio.load result). */
  play(track, decoded) {
    const { ctx } = this.audio;
    const revision = ++this.revision;
    clearTimeout(this.timer);
    this.release(this.voices.size ? ALBUM_FADE : 0.05);
    const window = previewWindow(track);
    this.pass(revision, track, decoded, window, ctx.currentTime + 0.06, this.voices.size ? ALBUM_FADE : FADE_IN);
  }

  pass(revision, track, decoded, window, when, fadeIn) {
    const { ctx } = this.audio;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = decoded.buffer;
    src.connect(gain); gain.connect(this.audio.preview());
    const offset = Math.max(0, track.audio.leadInSec + decoded.decoderOffsetSec + window.at);
    const end = when + window.duration;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(1, when + fadeIn);
    // the pass keeps sounding past the seam and fades there, under the next pass's downbeat
    gain.gain.setValueAtTime(1, end);
    gain.gain.linearRampToValueAtTime(0, end + TAIL);
    src.start(when, offset);
    src.stop(end + TAIL + 0.02);
    const voice = { src, gain };
    this.voices.add(voice);
    src.onended = () => { src.disconnect(); gain.disconnect(); this.voices.delete(voice); };
    this.current = { track, window, when };
    // schedule the next pass a little before the seam
    this.timer = setTimeout(() => {
      if (revision === this.revision) this.pass(revision, track, decoded, window, end, SEAM);
    }, Math.max(0, (end - ctx.currentTime - 0.6) * 1000));
  }

  /** Fade every voice out over `fade` seconds. */
  release(fade) {
    const { ctx } = this.audio;
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const { src, gain } of this.voices) {
      const g = gain.gain;
      if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(now);
      else { const v = g.value; g.cancelScheduledValues(now); g.setValueAtTime(v, now); }
      g.linearRampToValueAtTime(0, now + fade);
      try { src.stop(now + fade + 0.02); } catch { /* already stopped */ }
    }
  }

  /** Stop the preview (leaving the library, opening a dialog, starting a stage). */
  stop(fade = 0.12) {
    ++this.revision;
    clearTimeout(this.timer);
    this.release(fade);
    this.current = null;
  }

  /** Song time being heard now, or null. */
  songTime() {
    const c = this.current, ctx = this.audio.ctx;
    if (!c || !ctx) return null;
    const heard = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) - c.when;
    if (heard < 0) return null;
    return c.window.at + (heard % c.window.duration);
  }

  /** { beat, phase } of the preview being heard (phase 0 on each beat), or null. */
  beat() {
    const t = this.songTime();
    if (t == null) return null;
    const beat = this.current.track.tempo.secToBeat(t);
    return { beat, phase: beat - Math.floor(beat), bar: Math.floor(beat / 4) };
  }
}
