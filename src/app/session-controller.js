// Universal Core run/session orchestration (RF-02, RF-ADR-09).
// Encapsulates audio/clock/StageRun lifecycle, async cancellation guards, AssetLifecycleManager
// tracking, pointer/sustain cleanup, and canonical PlayerFeedbackEvent emission (for musical-sfx
// and ArenaRenderer.resonate). Pure ESM with zero DOM dependencies so Node tests can mock lightly.
import { StageRun, MAX_CLOCK_GAP } from '../engine/stage.js';
import { eventAudioTime } from '../engine/rhythm/input.js';
import { ASSET_STATES, createPlayerFeedbackEvent } from '../core/contracts.js';
import { AssetLifecycleManager } from '../core/asset-lifecycle.js';
import { decodedBytes } from './audio-cache.js';
import { judgementFeedback, judgementTone } from './judgement.js';
import * as defaultMfx from './musical-sfx.js';

const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

export class SessionController {
  constructor({
    audio,
    arena = null,
    settings = { music: 90, sfx: 70, offset: 0, reduced: false, low: false, flash: false, haptics: false, preview: true },
    assets = null,
    createRun = opts => new StageRun(opts),
    mfx = defaultMfx,
    now = () => performance.now(),
    scheduleRaf = fn => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : 0),
    cancelRaf = id => { if (typeof cancelAnimationFrame === 'function' && id) cancelAnimationFrame(id); },
    isHidden = () => Boolean(globalThis.document?.hidden),
    isReducedMotion = () => Boolean(this.settings?.reduced),
    vibrate = pattern => globalThis.navigator?.vibrate?.(pattern),
    callbacks = {},
  } = {}) {
    this.audio = audio;
    this.arena = arena;
    this.settings = settings;
    this.assets = assets ?? new AssetLifecycleManager();
    this.createRun = createRun;
    this.mfx = mfx;
    this.now = now;
    this.scheduleRaf = scheduleRaf;
    this.cancelRaf = cancelRaf;
    this.isHidden = isHidden;
    this.isReducedMotion = isReducedMotion;
    this.vibrate = vibrate;
    this.callbacks = callbacks;

    this.revision = 0;
    this.busy = false;
    this.session = null;
    this.raf = 0;
    this.lastFrame = 0;
    this.paintTime = 0;
    this.lastTone = -Infinity;
    this.feedbackEnd = -Infinity;
    this.lastFeedback = null;
    this.frameStats = { averageMs: 16.7, stalls: 0 };
    this.inputResetters = new Set();
    this.disposed = false;
    this._loadingAudio = null;
    this._onFrameBound = ts => this.frame(ts);
  }

  registerInputReset(fn) {
    if (typeof fn !== 'function') return () => {};
    this.inputResetters.add(fn);
    return () => this.inputResetters.delete(fn);
  }

  resetInput() {
    for (const reset of this.inputResetters) {
      try { reset(); } catch { /* ignore cleanup failure */ }
    }
    this.callbacks.onResetInput?.();
    this.mfx?.resetSustains?.(this.audio);
  }

  scheduleFrame() {
    if (!this.raf && !this.disposed) this.raf = this.scheduleRaf(this._onFrameBound);
  }

  cancelFrame() {
    if (this.raf) {
      this.cancelRaf(this.raf);
      this.raf = 0;
    }
  }

  audioAssetKey(song) {
    return `audio:${song?.audio?.cacheKey ?? song?.id ?? 'unknown'}`;
  }

  estimateAudioBytes(song) {
    const pcm = decodedBytes(song?.audio, this.audio?.ctx?.sampleRate);
    return pcm > 0 ? pcm : Math.max(0, Number(song?.audio?.mp3Bytes) || 0);
  }

  retainEntryArt(session, bytes = 0) {
    if (!session?.entry?.art || !session.song) return null;
    const id = `entry:${session.song.id}`;
    this.assets.markReady(id, session.entry.art, { kind: 'art', trackId: session.song.id, bytes });
    this.assets.retain(id);
    session.entryAssetId = id;
    session.entryReleased = false;
    return id;
  }

  releaseEntryArt(session = this.session) {
    if (session?.entryAssetId && !session.entryReleased) {
      session.entryReleased = true;
      this.assets.release(session.entryAssetId);
    }
  }

  releaseSessionAssets(session = this.session) {
    if (session?.audioAssetId && !session.audioReleased) {
      session.audioReleased = true;
      this.assets.release(session.audioAssetId);
    }
    this.releaseEntryArt(session);
  }

  /** Load a playable registry entry's bundle while recording asset lifecycle state. */
  async loadTrackBundle(entry) {
    if (!entry || typeof entry.load !== 'function') return null;
    const id = `track:${entry.id}`;
    this.assets.markLoading(id, { kind: 'track', trackId: entry.id, bytes: 0 });
    try {
      const loaded = await entry.load();
      this.assets.markReady(id, loaded, { kind: 'track', trackId: entry.id, bytes: 0 });
      return loaded;
    } catch (err) {
      this.assets.markError(id, err);
      throw err;
    }
  }

  async start({
    track,
    difficulty,
    mode = 'stage',
    section = null,
    overrideDifficulty = null,
    prepareSong = null,
    autopilotFactory = null,
    metronome = false,
    guide = false,
    goal = null,
    from: explicitFrom = null,
    begin: explicitBegin = null,
  } = {}) {
    const activeDiff = overrideDifficulty ?? difficulty;
    if (this.disposed || this.busy || !track || !activeDiff) return null;
    const request = ++this.revision;
    this.cancelFrame();
    this.releaseSessionAssets();
    this.audio?.stop?.();
    this.mfx?.resetSustains?.(this.audio);
    if (this.session) this.session.state = 'loading';

    let song = {
      ...track,
      chart: activeDiff.chart,
      rhythm: activeDiff.rhythm,
      rhythmRules: ['stage', 'practice'].includes(mode) ? activeDiff.rhythmRules : undefined,
    };
    let activeSection = section;
    let activeGoal = goal;
    if (typeof prepareSong === 'function') {
      const custom = prepareSong(song, { mode, section: activeSection, goal: activeGoal });
      if (custom) {
        if (custom.song) song = custom.song;
        if (custom.section !== undefined) activeSection = custom.section;
        if (custom.goal !== undefined) activeGoal = custom.goal;
      }
    }
    song.rhythmById = new Map((song.rhythm ?? []).map(n => [n.id, n]));

    const beatsBefore = mode === 'tutorial' ? 1 : 3;
    const begin = explicitBegin ?? (activeSection ? song.tempo.secToBeat(activeSection.start) : 0);
    const from = explicitFrom ?? (
      mode === 'practice' && activeSection?.start > 0
        ? song.tempo.beatToSec(begin - beatsBefore)
        : -beatsBefore * song.tempo.spb(0)
    );

    const audioAssetId = this.audioAssetKey(song);
    const audioBytes = this.estimateAudioBytes(song);

    this.busy = true;
    this.callbacks.onBusyChange?.(true);
    this.callbacks.onStatus?.('음악을 준비하는 중…');
    this.callbacks.onBeforeLoad?.({ mode, song, activeDiff });

    try {
      await this.audio.unlock();
      this.callbacks.onAudioUnlocked?.(this.audio);
      if (request !== this.revision || this.isHidden() || this.disposed) return null;

      this._loadingAudio = { id: audioAssetId, request };
      this.assets.markLoading(audioAssetId, { kind: 'audio', trackId: song.id, bytes: audioBytes });
      let decoded;
      try {
        decoded = await this.audio.load(song);
      } catch (err) {
        if (this._loadingAudio?.request === request) {
          this._loadingAudio = null;
          this.assets.markError(audioAssetId, err);
        }
        throw err;
      }

      const stillSameLoader = !this._loadingAudio || this._loadingAudio.request === request;
      if (this._loadingAudio?.request === request) this._loadingAudio = null;
      if (stillSameLoader) {
        const actualBytes = this.estimateAudioBytes(song) || audioBytes;
        this.assets.markReady(audioAssetId, decoded, { kind: 'audio', trackId: song.id, bytes: actualBytes });
      }

      if (request !== this.revision || this.isHidden() || this.disposed) return null;

      const conductor = this.audio.attach(song, decoded, {
        interrupt: () => this.pause('오디오 재생이 일시 중단되었습니다.'),
        end: () => this.handleAudioEnded(),
      });
      const started = await conductor.play(from - (conductor.userOffsetSec ?? 0));
      if (request !== this.revision || this.isHidden() || this.disposed) {
        this.audio?.stop?.();
        return null;
      }
      if (!started) throw new Error('audio unavailable');

      this.callbacks.onBeforeSceneGame?.();
      this.assets.retain(audioAssetId);

      const run = this.createRun({
        track: song,
        rect: this.arena?.rect,
        from,
        mode,
        startAt: activeSection?.start ?? 0,
        endAt: activeSection?.end,
        feedback: (event, t, p) => this.emitFeedback(event, t, p),
      });

      let autopilot = false;
      if (autopilotFactory && ['stage', 'practice'].includes(mode)) {
        await autopilotFactory(run);
        autopilot = true;
      }

      const flashAt = song.presentation?.invertAt
        ? song.tempo.posToSec(...song.presentation.invertAt)
        : Infinity;

      const nextSession = {
        run,
        song,
        mode,
        section: activeSection,
        begin,
        autopilot,
        activeDiff,
        overrideDifficulty,
        state: 'playing',
        clockReady: false,
        flashAt,
        samples: new Map(),
        guide: Boolean(guide),
        entry: null,
        goal: activeGoal,
        log: { reached: false, dashes: [], rhythm: run.rhythm },
        audioAssetId,
        audioReleased: false,
        entryAssetId: null,
        entryReleased: false,
      };

      this.session = nextSession;
      this.paintTime = from;
      this.lastTone = this.feedbackEnd = -Infinity;
      this.lastFeedback = null;
      this.arena?.resetEffects?.();
      this.resetInput();
      this.audio?.metronome?.(song, Boolean(metronome));
      this.callbacks.onSessionReady?.(nextSession);
      if (nextSession.entry?.art) {
        const w = nextSession.entry.art.width || 0;
        const h = nextSession.entry.art.height || 0;
        this.retainEntryArt(nextSession, w * h * 4);
      }
      this.callbacks.onFrame?.(from, false, nextSession);
      this.lastFrame = this.now();
      this.scheduleFrame();
      this.callbacks.onStatus?.();
      return nextSession;
    } catch (err) {
      if (request === this.revision) {
        this.audio?.stop?.();
        this.mfx?.resetSustains?.(this.audio);
        this.releaseSessionAssets();
        this.callbacks.onStartError?.(err);
      }
      return null;
    } finally {
      if (request === this.revision) {
        this.busy = false;
        this.callbacks.onBusyChange?.(false);
      }
    }
  }

  emitFeedback(event, t, p) {
    const active = this.session;
    const song = active?.song;
    const run = active?.run;
    const meta = song?.rhythmById?.get(event.id) ?? null;
    const root = song?.sfxRoot?.(t) ?? 65;
    const combo = run?.rhythm?.combo ?? run?.keeper?.combo ?? 0;
    const feedback = createPlayerFeedbackEvent(event, meta, {
      trackId: song?.id ?? 'lost-signal',
      root,
      combo,
      t,
      player: p,
      rect: run?.rect ?? this.arena?.rect ?? null,
    });

    this.arena?.resonate?.(feedback);

    const { kind } = event;
    if (kind === 'denied') {
      this.lastFeedback = judgementFeedback(event, t);
      this.feedbackEnd = t + 0.3;
      this.audio?.tone?.('denied', undefined, false, root);
      this.callbacks.onFeedback?.(feedback, event, t, p, this.lastFeedback);
      return feedback;
    }

    if (kind === 'rhythm') {
      const phase = event.action === 'phase' && event.rating !== 'MISS';
      this.lastFeedback = judgementFeedback(event, t);
      this.feedbackEnd = t + 0.48;
      if (event.rating === 'RELEASE') {
        const sustainKey = feedback.id ?? feedback.group;
        if (sustainKey != null) this.mfx?.releaseSustain?.(this.audio, sustainKey);
        if (typeof this.audio?.musicalHit === 'function') {
          this.audio.musicalHit(feedback, {
            trackId: feedback.trackId,
            root,
            combo,
            sfxPalette: song?.sfxPalette,
          });
        } else if (typeof this.mfx?.releaseSustain !== 'function') {
          this.audio?.tone?.('release', undefined, false, root);
        }
      } else {
        if (event.rating === 'MISS' || event.rating === 'HOLD') {
          const sustainKey = feedback.id ?? feedback.group;
          if (sustainKey != null) this.mfx?.releaseSustain?.(this.audio, sustainKey);
        }
        // The engine clears active trace before dispatching its last checkpoint.
        const tracePts = run?.rhythm?.groups?.get(feedback.group);
        const isTraceEnd = feedback.action === 'trace-point' && Boolean(tracePts && tracePts.at(-1)?.id === feedback.id);
        const hitPayload = isTraceEnd ? Object.freeze({ ...feedback, sustainEnd: true }) : feedback;
        if (typeof this.audio?.musicalHit === 'function') {
          this.audio.musicalHit(hitPayload, {
            trackId: feedback.trackId,
            root,
            combo,
            sfxPalette: song?.sfxPalette,
          });
        } else {
          this.audio?.tone?.(judgementTone(event), undefined, false, root);
        }
      }
      if (!this.isReducedMotion() && event.rating !== 'MISS' && event.rating !== 'RELEASE') {
        const px = p?.x ?? feedback.px;
        const py = p?.y ?? feedback.py;
        this.arena?.burst?.(
          px,
          py,
          t,
          event.rating === 'PERFECT' || event.rating === 'HOLD' || phase ? 'just' : 'good',
          this.settings.low,
        );
      }
      if (this.settings.haptics && (phase || event.rating === 'PERFECT' || event.rating === 'HOLD')) {
        this.vibrate?.(phase ? [9, 18, 9] : 8);
      }
      this.callbacks.onFeedback?.(feedback, event, t, p, this.lastFeedback);
      return feedback;
    }

    if (!this.isReducedMotion()) {
      const px = p?.x ?? feedback.px;
      const py = p?.y ?? feedback.py;
      this.arena?.burst?.(px, py, t, kind, this.settings.low);
    }
    if (kind !== 'dash' && (kind !== 'graze' || t - this.lastTone > 0.075)) {
      this.audio?.tone?.(kind);
      this.lastTone = t;
    }
    if (kind === 'dash') {
      this.audio?.tone?.(kind);
      this.callbacks.onFeedback?.(feedback, event, t, p, null);
      return feedback;
    }
    if ((kind === 'just' || kind === 'hit') && this.settings.haptics) {
      this.vibrate?.(kind === 'just' ? 12 : 24);
    }
    if (kind === 'graze' && t < this.feedbackEnd - 0.16) {
      this.callbacks.onFeedback?.(feedback, event, t, p, null);
      return feedback;
    }
    this.lastFeedback = judgementFeedback(event, t);
    this.feedbackEnd = t + 0.48;
    this.callbacks.onFeedback?.(feedback, event, t, p, this.lastFeedback);
    return feedback;
  }

  sfxRoot(t) {
    return this.session?.song?.sfxRoot?.(t) ?? 65;
  }

  inputTime(stamp) {
    const now = this.audio?.conductor?.audibleTime?.() ?? 0;
    const lag = Number.isFinite(stamp) ? (this.now() - stamp) / 1000 : 0;
    return now - clamp(lag, 0, 0.1);
  }

  resyncSnapshot(stamp) {
    const active = this.session;
    if (!active?.run?.v2 || active.state !== 'playing' || !active.clockReady || !this.audio?.conductor?.playing) return null;
    const now = this.audio.conductor.audibleTime();
    const origin = globalThis.performance?.timeOrigin;
    const t = eventAudioTime(stamp, this.now(), now, origin);
    if (t === null) return null;
    if (!this.advanceInput(now)) return null;
    return t;
  }

  releasePointer(id) {
    const active = this.session;
    const run = active?.run;
    const trace = run?.rhythm?.trace;
    if (run?.v2 && trace?.pointerId === id) {
      const sustainKey = trace.group ?? trace.points?.[0]?.id;
      if (sustainKey != null) this.mfx?.releaseSustain?.(this.audio, sustainKey);
    }
    run?.releasePointer?.(id);
  }

  resetRhythmInput() {
    this.mfx?.resetSustains?.(this.audio);
    this.session?.run?.resetRhythmInput?.();
  }

  advanceInput(now) {
    const active = this.session;
    if (active?.state !== 'playing' || !active.clockReady || !this.audio?.conductor?.playing) return false;
    if (this.now() - this.lastFrame > MAX_CLOCK_GAP * 1000) return this.stall();
    const t = now ?? this.audio.conductor.audibleTime();
    if (!active.run.advance(t)) return this.stall();
    if (active.run.result) {
      this.complete();
      return false;
    }
    return true;
  }

  stall() {
    this.frameStats.stalls++;
    this.pause('화면과 음악의 싱크를 복구했습니다. 마지막 판정 위치부터 이어서 플레이합니다.');
    this.callbacks.onStall?.(this.session);
    return false;
  }

  pause(reason = '이어하기를 누르면 같은 위치에서 시작합니다.') {
    if (this.callbacks.isStageScene && !this.callbacks.isStageScene()) return false;
    if (!this.session || !['playing', 'resuming'].includes(this.session.state)) return false;
    ++this.revision;
    this.cancelFrame();
    this.session.state = 'paused';
    this.session.clockReady = false;
    this.audio?.conductor?.pause?.(this.session.run.t - (this.audio.conductor.userOffsetSec ?? 0));
    this.audio?.silence?.();
    this.resetInput();
    this.callbacks.onPause?.(reason, this.session);
    return true;
  }

  async resume({ metronome = false } = {}) {
    if (this.session?.state !== 'paused' || this.isHidden() || this.disposed) return false;
    const request = ++this.revision, active = this.session;
    active.state = 'resuming';
    this.callbacks.onResumeStart?.(active);
    try {
      await this.audio.unlock();
      if (request !== this.revision || active !== this.session || this.isHidden() || this.disposed) return false;
      const c = this.audio.conductor;
      c.userOffsetSec = (this.settings.offset ?? 0) / 1000;
      const offset = active.run.t - c.userOffsetSec;
      const started = await c.play(offset - 0.32, { margin: 0.1 });
      if (request !== this.revision || active !== this.session || this.disposed) return false;
      if (!started) throw new Error('audio unavailable');
      active.state = 'playing';
      active.clockReady = false;
      this.resetInput();
      this.lastFrame = this.now();
      this.callbacks.onResumed?.(active);
      this.audio?.metronome?.(active.song, Boolean(metronome));
      this.scheduleFrame();
      return true;
    } catch {
      if (request === this.revision) this.pause('오디오 출력을 확인한 후 이어하기를 다시 눌러 주세요.');
      return false;
    } finally {
      this.callbacks.onResumeFinally?.();
    }
  }

  handleAudioEnded() {
    if (this.session?.state === 'playing' && !this.session.run.result) {
      this.pause('오디오가 중단되었습니다. 이어하기를 눌러 주세요.');
    }
  }

  handleVisibilityBlur(reason = '화면을 벗어나 재생을 일시정지했습니다.') {
    if (this.session && ['playing', 'resuming'].includes(this.session.state) && (!this.callbacks.isStageScene || this.callbacks.isStageScene())) {
      return this.pause(reason);
    }
    if (this.busy) {
      this.abort();
      return true;
    }
    this.resetInput();
    return false;
  }

  frame(now) {
    this.raf = 0;
    if (this.callbacks.isStageScene && !this.callbacks.isStageScene()) return;
    const active = this.session;
    if (!active) return;
    const { run, state } = active;
    const c = this.audio?.conductor;
    if (state === 'playing' && c?.playing) {
      const wallGap = now - this.lastFrame;
      this.frameStats.averageMs = 0.94 * this.frameStats.averageMs + 0.06 * wallGap;
      const clock = c.audibleTime();
      if (wallGap > MAX_CLOCK_GAP * 1000 || (active.clockReady && clock < run.t - 0.055) || !run.advance(clock)) {
        this.stall();
      } else {
        active.clockReady ||= clock >= run.t;
        this.paintTime = Math.max(run.t, clock);
        if (run.result) {
          this.complete();
          return;
        }
      }
    }
    this.lastFrame = now;
    const moving = active.state === 'playing' && active.clockReady;
    const t = moving ? this.paintTime : run.t;
    this.callbacks.onFrame?.(t, moving, active);
    if (active.state === 'playing') this.scheduleFrame();
  }

  complete() {
    const completed = this.session;
    if (!completed) return;
    completed.state = 'over';
    this.cancelFrame();
    this.audio?.stop?.();
    this.resetInput();
    this.releaseSessionAssets(completed);
    this.callbacks.onComplete?.(completed, completed.run.result);
  }

  stopSession() {
    ++this.revision;
    if (this._loadingAudio && this.assets.get(this._loadingAudio.id)?.state === ASSET_STATES.LOADING) {
      this.assets.markError(this._loadingAudio.id, 'cancelled');
    }
    this._loadingAudio = null;
    const wasBusy = this.busy;
    this.busy = false;
    if (wasBusy) this.callbacks.onBusyChange?.(false);
    this.cancelFrame();
    this.audio?.stop?.();
    this.resetInput();
    this.releaseSessionAssets();
    this.session = null;
  }

  abort() {
    this.stopSession();
  }

  dispose() {
    this.disposed = true;
    this.stopSession();
    this.inputResetters.clear();
  }
}
