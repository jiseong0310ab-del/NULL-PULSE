// Conductor — the single clock for music, chart and judgement.
//
// * Time source is AudioContext.currentTime (sample clock), never frame counts or setInterval sums.
// * songTime(): where the audio *scheduler* is (used to schedule sounds ahead of time).
// * audibleTime(): what the player is *hearing* right now (output latency compensated,
//   interpolated with performance.now() between audio callbacks) — used for visuals and judging.
// * Rendering (requestAnimationFrame) only *reads* the clock. Audio events are scheduled by
//   AudioScheduler with a look-ahead window, independently of frame rate.
//
// Song time 0 = bar 1 beat 1. File time = leadInSec + decoderOffsetSec + songTime.

export class Conductor {
  /**
   * @param {{ctx: AudioContext, buffer: AudioBuffer, leadInSec: number, songSec: number,
   *          decoderOffsetSec?: number, userOffsetSec?: number, tailSec?: number}} o
   */
  constructor({ ctx, buffer, leadInSec, songSec, decoderOffsetSec = 0, userOffsetSec = 0, tailSec = 2 }) {
    this.ctx = ctx; this.buffer = buffer; this.leadInSec = leadInSec; this.songSec = songSec;
    this.decoderOffsetSec = decoderOffsetSec; this.userOffsetSec = userOffsetSec; this.tailSec = tailSec;
    this.out = ctx.createGain(); this.out.connect(ctx.destination);
    this.state = 'stopped';  // stopped | playing | paused | ended
    this.revision = 0; this.disposed = false;
    this.source = null; this.when0 = 0; this.from = 0; this.pausedAt = 0; this._last = -Infinity;
    this.onended = null; this.oninterrupt = null;
    this._onState = () => { if (this.state === 'playing' && ctx.state !== 'running') { this.pause(); this.oninterrupt?.(ctx.state); } };
    ctx.addEventListener?.('statechange', this._onState);
  }

  get playing() { return this.state === 'playing'; }

  /** Start (or restart) playback so that song time `fromSec` is heard after a short scheduling margin. */
  async play(fromSec = this.pausedAt, { margin = 0.08 } = {}) {
    if (this.disposed) return false;
    const revision = ++this.revision;
    if (this.ctx.state !== 'running') await this.ctx.resume();
    if (revision !== this.revision || this.ctx.state !== 'running') return false;
    this._stopSource();
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer; src.connect(this.out);
    const when0 = this.ctx.currentTime + margin;
    let fileOffset = this.leadInSec + this.decoderOffsetSec + fromSec, when = when0;
    if (fileOffset < 0) { when -= fileOffset; fileOffset = 0; } // count-in before the file starts
    try { src.start(when, fileOffset); }
    catch (error) { src.disconnect(); throw error; }
    src.onended = () => {
      if (this.source !== src || this.state !== 'playing') return;
      this.pausedAt = this.songTime();
      this._stopSource();
      this.state = 'ended';
      this.onended?.();
    };
    this.source = src; this.when0 = when0; this.from = fromSec; this.state = 'playing'; this._last = -Infinity;
    return true;
  }

  pause(at) {
    this.revision++;
    if (this.state !== 'playing' && at === undefined) return;
    this.pausedAt = at ?? Math.max(this.from, this.songTime());
    this._stopSource(); this.state = 'paused';
  }
  async resume() { if (this.state === 'paused') await this.play(this.pausedAt); }
  async seek(sec) { const wasPlaying = this.state === 'playing'; this.pausedAt = sec; if (wasPlaying) await this.play(sec); }
  stop() { this.revision++; this._stopSource(); this.state = 'stopped'; this.pausedAt = 0; }
  dispose() { if (this.disposed) return; this.disposed = true; this.stop(); this.ctx.removeEventListener?.('statechange', this._onState); this.out.disconnect(); }

  /** Scheduler clock: song time at AudioContext.currentTime. */
  songTime() {
    if (this.state !== 'playing') return this.pausedAt;
    return this.from + (this.ctx.currentTime - this.when0);
  }

  /** Context time of the sample the listener hears *now*. */
  audibleContextTime() {
    const ctx = this.ctx;
    const latency = ctx.outputLatency || ctx.baseLatency || 0;
    const ts = ctx.getOutputTimestamp?.();
    if (ts?.contextTime > 0 && ts.performanceTime > 0) {
      const age = (performance.now() - ts.performanceTime) / 1000;
      const estimate = ts.contextTime + age;
      // Some engines report uninitialized, future, or stale timestamp pairs.
      // Only interpolate a recent output sample from this performance clock.
      if (age >= -0.02 && age <= 0.15 && estimate <= ctx.currentTime + 0.025 &&
          estimate >= ctx.currentTime - Math.max(0.5, latency + 0.1)) {
        return Math.min(estimate, ctx.currentTime);
      }
    }
    return ctx.currentTime - latency;
  }

  /** Visual / judgement clock (latency compensated, monotonic within a play segment). */
  audibleTime() {
    if (this.state !== 'playing') return this.pausedAt + this.userOffsetSec;
    let t = this.from + (this.audibleContextTime() - this.when0) + this.userOffsetSec;
    if (t < this._last && this._last - t < 0.03) t = this._last; // swallow tiny backwards jitter
    this._last = t;
    return t;
  }

  /** Convert a song time to AudioContext time (for scheduling sounds on the beat). */
  songToContextTime(songSec) { return this.when0 + (songSec - this.from); }

  get finished() { return this.state === 'ended' || this.songTime() >= this.songSec + this.tailSec; }

  _stopSource() {
    if (!this.source) return;
    try { this.source.onended = null; this.source.stop(); } catch { /* already stopped */ }
    this.source.disconnect(); this.source = null;
  }
}

/**
 * Look-ahead scheduler (Chris Wilson pattern): a coarse timer wakes every `interval` ms and
 * schedules every event whose song time falls inside [now, now + lookahead] at its exact
 * AudioContext time. Frame drops or slow timers never shift *when* a sound plays.
 */
export class AudioScheduler {
  constructor(conductor, { lookahead = 0.12, interval = 25 } = {}) {
    this.c = conductor; this.lookahead = lookahead; this.interval = interval;
    this.events = []; this.cursor = 0; this.timer = null;
  }
  /** events: [{t: songSec, play(ctxTime)}] sorted by t */
  setEvents(events) { this.events = [...events].sort((a, b) => a.t - b.t); this.resync(); }
  resync() { const now = this.c.songTime(); this.cursor = this.events.findIndex(e => e.t >= now - 0.001); if (this.cursor < 0) this.cursor = this.events.length; }
  start() { if (this.timer) return; this.resync(); this.timer = setInterval(() => this.tick(), this.interval); this.tick(); }
  stop() { clearInterval(this.timer); this.timer = null; }
  tick() {
    if (!this.c.playing) return;
    const now = this.c.songTime(), horizon = now + this.lookahead;
    while (this.cursor < this.events.length && this.events[this.cursor].t <= horizon) {
      const e = this.events[this.cursor++];
      if (e.t >= now - 0.005) e.play(Math.max(this.c.ctx.currentTime, this.c.songToContextTime(e.t)));
    }
  }
}
