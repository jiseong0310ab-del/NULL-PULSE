import { Conductor, AudioScheduler } from '../engine/conductor.js';
import { createAudioContext, loadTrackAudio } from '../engine/audio-loader.js';
import { AudioCache, AUDIO_BUDGET, decodedBytes } from './audio-cache.js';
import {
  playMusicalHit,
  releaseSustain as releaseMusicalSustain,
  resetSustains as resetMusicalSustains,
  stopAll as stopAllMusicalSfx,
  computeStereoPan,
  getTransientBank,
} from './musical-sfx.js';

export class GameAudio {
  constructor(settings, { cacheSize = 3 } = {}) {
    this.settings = settings;
    this.tones = new Set();
    this.sustains = new Map();
    this._activeTrack = null;
    this._onCtxStateChange = null;
    // decoded tracks, least recently used first: the library preview and the stage share them, so
    // moving between albums (or from the preview into the stage) never decodes twice. Bounded by an
    // estimated memory budget (smaller in low-spec mode) as well as a count: 13 albums of up to
    // ~60 MB of PCM each must never pile up on a phone.
    this.cache = new AudioCache({
      budget: () => (this.settings.low ? AUDIO_BUDGET.low : AUDIO_BUDGET.normal),
      maxEntries: cacheSize,
      onEvict: (id, entry) => entry.controller.abort(), // e.g. an in-flight download for an album the user already left
    });
  }

  async unlock() {
    if (!this.ctx) {
      try { if (typeof navigator !== 'undefined' && navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* optional on Safari */ }
      this.ctx = createAudioContext();
      this.sfx = this.ctx.createGain();
      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        this.sfxLimiter = this.ctx.createDynamicsCompressor();
        this.sfxLimiter.threshold.value = -8;
        this.sfxLimiter.knee.value = 6;
        this.sfxLimiter.ratio.value = 10;
        this.sfxLimiter.attack.value = 0.002;
        this.sfxLimiter.release.value = 0.06;
        this.sfx.connect(this.sfxLimiter);
        this.sfxLimiter.connect(this.ctx.destination);
      } else {
        this.sfxLimiter = null;
        this.sfx.connect(this.ctx.destination);
      }
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.65;
      this.bands = new Uint8Array(this.analyser.frequencyBinCount);
      this._onCtxStateChange = () => {
        if (this.ctx && this.ctx.state !== 'running') {
          this.resetSustains();
        }
      };
      this.ctx.addEventListener?.('statechange', this._onCtxStateChange);
      this.volume();
      // Prepare the shared per-context material bank during the intentional audio unlock,
      // not on the first judged input. No sounds are scheduled by this operation.
      getTransientBank(this.ctx);
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  /** Decoded audio for a track bundle (cached, LRU). Concurrent calls share one download. */
  load(track) {
    const key = track.audio?.cacheKey ?? track.id;
    const hit = this.cache.get(key);
    if (hit) return hit.promise;
    const controller = new AbortController();
    const entry = { controller };
    entry.promise = loadTrackAudio(this.ctx, track.audio.url, track.audio, { signal: controller.signal }).catch(error => {
      this.cache.delete(key, entry);
      throw error;
    });
    this.cache.put(key, entry, decodedBytes(track.audio, this.ctx?.sampleRate));
    return entry.promise;
  }

  /** Is this track's audio decoded (or decoding) already? */
  cached(id) { return this.cache.has(id); }

  attach(track, decoded, options) {
    this.stop();
    this._activeTrack = track ?? null;
    const { ctx } = this;
    const c = this.conductor = new Conductor({
      ctx, buffer: decoded.buffer, leadInSec: track.audio.leadInSec, songSec: track.endAt,
      decoderOffsetSec: decoded.decoderOffsetSec, userOffsetSec: this.settings.offset / 1000,
    });
    c.out.connect(this.analyser);
    c.oninterrupt = options.interrupt;
    c.onended = options.end;
    this.volume();
    return c;
  }

  volume() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime ?? 0;
    this.sfx?.gain?.setTargetAtTime?.(this.settings.sfx / 100, now, 0.02);
    this.conductor?.out?.gain?.setTargetAtTime?.(this.settings.music / 100, now, 0.02);
    this.previewBus?.gain?.setTargetAtTime?.(this.settings.music / 100, now, 0.02);
  }

  /** Music bus for library previews: follows the music volume, feeds the analyser for the art. */
  preview() {
    if (!this.previewBus) {
      this.previewBus = this.ctx.createGain();
      this.previewBus.gain.value = this.settings.music / 100;
      this.previewBus.connect(this.ctx.destination);
      this.previewBus.connect(this.analyser);
    }
    return this.previewBus;
  }

  bass() {
    if (!this.analyser || !this.bands) return 0;
    this.analyser.getByteFrequencyData(this.bands);
    // 0–550Hz at 44.1 or 48kHz. This band drives the backdrop only.
    return (this.bands[0] + this.bands[1] + this.bands[2]) / 765;
  }

  metronome(track, enabled) {
    this.scheduler?.stop();
    if (!enabled) return;
    const scheduler = this.scheduler = new AudioScheduler(this.conductor);
    scheduler.setEvents(metronomeClicks(track.tempo, track.bars).map(({ beat, down }) => ({
      t: track.tempo.beatToSec(beat), play: when => this.tone('beat', when, down),
    })));
    scheduler.start();
  }

  /**
   * Short judgement tones. Pitches are intervals above the song's tonic (`root`, MIDI), so a
   * PERFECT is always the tonic's octave rising to its fifth — consonant with the track's key.
   */
  tone(kind, when = this.ctx?.currentTime ?? 0, downbeat = false, root = 65) {
    if (!this.ctx || !this.sfx || this.settings?.sfx === 0 || this.tones.size >= 14) return;
    const hz = semis => 440 * 2 ** ((root + semis - 69) / 12);
    const spec = {
      PERFECT: [hz(12), hz(19), 0.085, 0.052],
      GREAT: [hz(7), hz(12), 0.065, 0.04],
      GOOD: [hz(3), hz(7), 0.055, 0.035],
      MISS: [hz(-12), hz(-17), 0.045, 0.022],
      link: [hz(19), hz(24), 0.07, 0.045],
      hold: [hz(12), hz(16), 0.13, 0.055],
      release: [hz(7), hz(4), 0.06, 0.025],
      phase: [hz(0), hz(19), 0.105, 0.06],
      denied: [hz(-5), hz(-7), 0.04, 0.026],
      just: [735, 1190, 0.11, 0.075],
      good: [620, 820, 0.07, 0.042],
      graze: [1530, 1020, 0.055, 0.025],
      dash: [430, 640, 0.07, 0.034],
      hit: [190, 70, 0.15, 0.12],
      beat: [downbeat ? 1200 : 840, 710, 0.04, 0.052],
    }[kind];
    if (!spec) return;
    const [pitch, target, duration, level] = spec;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    const node = { o, g };
    this.tones.add(node);
    o.type = kind === 'hit' || kind === 'denied' ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(pitch, when);
    o.frequency.exponentialRampToValueAtTime(target, when + duration);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(level, when + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    o.connect(g);
    g.connect(this.sfx);
    o.onended = () => this.disconnectTone(node);
    o.start(when);
    o.stop(when + duration + 0.01);
  }

  /** Optional safe StereoPannerNode helper (returns null if unsupported by AudioContext). */
  createPanner(pan = 0, when = this.ctx?.currentTime ?? 0) {
    if (!this.ctx || typeof this.ctx.createStereoPanner !== 'function') return null;
    const p = this.ctx.createStereoPanner();
    const clamped = Math.max(-1, Math.min(1, Number.isFinite(pan) ? pan : 0));
    if (p.pan) {
      if (typeof p.pan.setValueAtTime === 'function') p.pan.setValueAtTime(clamped, when);
      else p.pan.value = clamped;
    }
    return p;
  }

  /** Optional safe StereoPannerNode helper mapped from normalized arena coordinate x. */
  createPannerForX(x = 0.5, when = this.ctx?.currentTime ?? 0) {
    return this.createPanner(computeStereoPan(x), when);
  }

  /** Optional safe BiquadFilterNode helper (returns null if unsupported by AudioContext). */
  createFilter({ type = 'lowpass', frequency = 5000, Q = 1, gain = 0 } = {}, when = this.ctx?.currentTime ?? 0) {
    if (!this.ctx || typeof this.ctx.createBiquadFilter !== 'function') return null;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    if (f.frequency) {
      if (typeof f.frequency.setValueAtTime === 'function') f.frequency.setValueAtTime(frequency, when);
      else f.frequency.value = frequency;
    }
    if (f.Q) {
      if (typeof f.Q.setValueAtTime === 'function') f.Q.setValueAtTime(Q, when);
      else f.Q.value = Q;
    }
    if (f.gain && gain !== 0) {
      if (typeof f.gain.setValueAtTime === 'function') f.gain.setValueAtTime(gain, when);
      else f.gain.value = gain;
    }
    return f;
  }

  /** Track- and pitch-aware RE:SYNC hit feedback (falls back to tone() when unhandled). */
  musicalHit(event, options = {}) {
    const opts = this._activeTrack?.id && options.trackId === undefined
      ? { trackId: this._activeTrack.id, ...options }
      : options;
    if (!playMusicalHit(this, event, opts)) {
      this.tone(event?.rating, undefined, false, opts.root ?? event?.root ?? 65);
    }
  }

  /** Preview A/B transition: clear existing SFX voices without stopping music or scheduler. */
  setSfxMode(mode) {
    if (mode !== 'minimal' && mode !== 'musical') throw new RangeError('Unknown SFX mode');
    if ((this.settings.sfxMode ?? 'musical') === mode) return false;
    stopAllMusicalSfx(this);
    this.settings.sfxMode = mode;
    return true;
  }

  releaseSustain(id, when = this.ctx?.currentTime) {
    return releaseMusicalSustain(this, id, when);
  }

  resetSustains(when = this.ctx?.currentTime) {
    return resetMusicalSustains(this, when);
  }

  disconnectTone(node) {
    if (!node) return;
    if (node.o) {
      node.o.onended = null;
      try { node.o.disconnect(); } catch { /* already disconnected */ }
    }
    try { node.f?.disconnect(); } catch { /* already disconnected */ }
    try { node.carveFilter?.disconnect(); } catch { /* already disconnected */ }
    try { node.p?.disconnect(); } catch { /* already disconnected */ }
    try { node.g?.disconnect(); } catch { /* already disconnected */ }
    this.tones.delete(node);
  }

  silence() {
    this.scheduler?.stop();
    this.scheduler = null;
    resetMusicalSustains(this);
    for (const node of [...this.tones]) {
      if (node.isReleasing && this.ctx?.state === 'running') {
        this.tones.delete(node);
        continue;
      }
      if (!node.stopped) {
        node.stopped = true;
        try { node.o?.stop(); } catch { /* already stopped */ }
      }
      this.disconnectTone(node);
    }
    this.sustains.clear();
  }

  pause(at) {
    this.conductor?.pause(at);
    this.silence();
  }

  async suspend() {
    this.silence();
    if (typeof this.ctx?.suspend === 'function' && this.ctx.state === 'running') {
      await this.ctx.suspend();
    }
  }

  stop() {
    stopAllMusicalSfx(this);
    this.silence();
    this.conductor?.dispose();
    this.conductor = null;
    this._activeTrack = null;
  }
}

/**
 * Metronome clicks for `bars` bars: one per quarter-note beat, accented on every bar start. With an
 * E1 meter map a 7/8 bar clicks on 0, 1, 2, 3 and the next bar's downbeat lands half a beat later.
 */
export function metronomeClicks(tempo, bars) {
  if (!tempo.hasMeters) {
    const per = tempo.beatsPerBar;
    return Array.from({ length: bars * per }, (_, beat) => ({ beat, down: beat % per === 0 }));
  }
  const out = [];
  for (let bar = 1; bar <= bars; bar++) {
    const start = tempo.barStartBeat(bar), n = Math.ceil(tempo.beatsInBar(bar) - 1e-9);
    for (let k = 0; k < n; k++) out.push({ beat: start + k, down: k === 0 });
  }
  return out;
}
