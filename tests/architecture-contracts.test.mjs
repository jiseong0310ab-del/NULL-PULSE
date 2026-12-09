import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ASSET_STATES,
  CORE_CONTRACT_VERSION,
  createAudioClockSnapshot,
  createInputEvent,
  createJudgementEvent,
  createMusicalEvent,
  createNoteIdentity,
  createPlayerFeedbackEvent,
  createRenderSnapshot,
  validateTrackCapability,
} from '../src/core/contracts.js';
import {
  AssetLifecycleManager,
  DEFAULT_MOBILE_MAX_BYTES,
  DEFAULT_MOBILE_WARN_BYTES,
} from '../src/core/asset-lifecycle.js';
import { releaseResync, resyncVersion } from '../src/chart/resync-release.js';
import { SessionController } from '../src/app/session-controller.js';
import { TempoMap } from '../src/engine/tempo-map.js';
import { AUDIO_WARN_BYTES, AUDIO_HARD_CEILING_BYTES } from '../tools/track-gate.mjs';

// ------------------------------------------------------------------ 1. Core Contracts (9 contracts)
test('contracts: ASSET_STATES and CORE_CONTRACT_VERSION are frozen canonical values', () => {
  assert.equal(CORE_CONTRACT_VERSION, 'rf-contracts-1');
  assert.deepEqual(ASSET_STATES, {
    IDLE: 'idle',
    LOADING: 'loading',
    READY: 'ready',
    ERROR: 'error',
    EVICTED: 'evicted',
  });
  assert.ok(Object.isFrozen(ASSET_STATES));
});

test('contracts: createAudioClockSnapshot validates finite numbers and freezes snapshot', () => {
  const ok = createAudioClockSnapshot({ audibleTime: 12.5, songTime: 12.6, wallTime: 1000, playing: 1, offsetSec: -0.02 });
  assert.deepEqual(ok, { audibleTime: 12.5, songTime: 12.6, wallTime: 1000, playing: true, offsetSec: -0.02 });
  assert.ok(Object.isFrozen(ok));

  const fallback = createAudioClockSnapshot({ audibleTime: NaN, songTime: Infinity, wallTime: 'bad', playing: 0, offsetSec: undefined });
  assert.deepEqual(fallback, { audibleTime: 0, songTime: 0, wallTime: 0, playing: false, offsetSec: 0 });
});

test('contracts: createInputEvent, createJudgementEvent, createMusicalEvent, createNoteIdentity', () => {
  const inp = createInputEvent({ seq: 3, pointerId: 2, x: 120, y: 240, audioTime: 4.5, phase: 'move' });
  assert.deepEqual(inp, { seq: 3, pointerId: 2, x: 120, y: 240, audioTime: 4.5, phase: 'move' });
  assert.deepEqual(createInputEvent(), { seq: 0, pointerId: 0, x: 0, y: 0, audioTime: 0, phase: 'down' });

  const j = createJudgementEvent({ kind: 'rhythm', id: 'n1', action: 'flow', rating: 'PERFECT', errorMs: -4.2, combo: 12, dash: 1, link: 0 });
  assert.equal(j.action, 'flow');
  assert.equal(j.rating, 'PERFECT');
  assert.equal(j.errorMs, -4.2);
  assert.equal(j.combo, 12);
  assert.equal(j.dash, true);
  assert.equal(j.link, false);
  assert.ok(Object.isFrozen(j));

  const jBad = createJudgementEvent({ errorMs: NaN, x: Infinity, combo: 'no', at: undefined });
  assert.equal(jBad.errorMs, null);
  assert.equal(jBad.x, null);
  assert.equal(jBad.at, null);
  assert.equal(jBad.combo, 0);

  const m = createMusicalEvent({ id: 'm1', beat: 16, pos: 0, midi: 77, role: 'bell', intensity: 1.1, cadence: 1, cue: 'melody', sourceId: 's1' });
  assert.equal(m.role, 'bell');
  assert.equal(m.midi, 77);
  assert.equal(m.cadence, true);
  assert.ok(Object.isFrozen(m));

  const mBad = createMusicalEvent({ beat: NaN, pos: Infinity, midi: 'x', role: '', intensity: NaN });
  assert.equal(mBad.beat, 0);
  assert.equal(mBad.pos, null);
  assert.equal(mBad.midi, null);
  assert.equal(mBad.role, 'piano');
  assert.equal(mBad.intensity, 1);

  const nid = createNoteIdentity({ id: 'u1', type: 'pulse', beat: 4, at: 2, x: 0.5, y: 0.5 });
  assert.deepEqual(nid, { id: 'u1', type: 'pulse', beat: 4, at: 2, x: 0.5, y: 0.5, group: null, sourceId: null });
  assert.ok(Object.isFrozen(nid));
});

test('contracts: createPlayerFeedbackEvent normalizes Classic->V2 actions, ratings, coordinates, and positivity', () => {
  const mapCases = [
    ['node', 'pulse', 'piano'],
    ['chain', 'flow', 'flow'],
    ['hold', 'trace', 'arp'],
    ['phase', 'phase', 'kick'],
    ['release', 'trace-point', 'arp'],
  ];
  for (const [classicAction, v2Action, expectedRole] of mapCases) {
    const fb = createPlayerFeedbackEvent(
      { kind: 'rhythm', id: 'id-1', action: classicAction, rating: 'PERFECT', errorMs: 2 },
      null,
      { trackId: 'zero-division', root: 62, combo: 9, t: 3.5, player: { x: 200, y: 300 }, rect: { l: 0, t: 0, w: 400, h: 600 } },
    );
    assert.equal(fb.action, v2Action);
    assert.equal(fb.role, expectedRole);
    assert.equal(fb.isPositive, true);
    assert.equal(fb.isHit, false);
    assert.equal(fb.x, 0.5);
    assert.equal(fb.y, 0.5);
    assert.equal(fb.px, 200);
    assert.equal(fb.py, 300);
    assert.equal(fb.root, 62);
    assert.equal(fb.combo, 9);
    assert.ok(Object.isFrozen(fb));
  }

  // Negative & boundary cases: MISS / BAD / RELEASE / hit / coordinate clamping
  assert.equal(createPlayerFeedbackEvent({ kind: 'rhythm', rating: 'MISS' }).isPositive, false);
  assert.equal(createPlayerFeedbackEvent({ kind: 'rhythm', rating: 'BAD' }).isPositive, false);
  assert.equal(createPlayerFeedbackEvent({ kind: 'rhythm', rating: 'RELEASE' }).isPositive, false);

  const hitFb = createPlayerFeedbackEvent({ kind: 'hit', x: -0.4, y: 1.7 }, null, { rect: { l: 10, t: 20, w: 100, h: 200 } });
  assert.equal(hitFb.isHit, true);
  assert.equal(hitFb.isPositive, false);
  assert.equal(hitFb.x, 0);
  assert.equal(hitFb.y, 1);
  assert.equal(hitFb.px, 10);
  assert.equal(hitFb.py, 220);

  const justFb = createPlayerFeedbackEvent({ kind: 'just' });
  assert.equal(justFb.rating, 'PERFECT');
  assert.equal(justFb.isPositive, true);

  const enriched = createPlayerFeedbackEvent(
    { kind: 'rhythm', id: 'u9', action: 'pulse', rating: 'GREAT' },
    { id: 'u9', midi: 84, role: 'bell', intensity: 1.12, cadence: true, group: 'g1', sustain: true, x: 0.25, y: 0.75 },
    { trackId: 'afterlight', root: 58, combo: 15, t: 10 },
  );
  assert.equal(enriched.midi, 84);
  assert.equal(enriched.role, 'bell');
  assert.equal(enriched.intensity, 1.12);
  assert.equal(enriched.cadence, true);
  assert.equal(enriched.group, 'g1');
  assert.equal(enriched.sustain, true);
});

test('contracts: createRenderSnapshot & validateTrackCapability positive and negative cases', () => {
  const snap = createRenderSnapshot({ bass: NaN, game: 1 });
  assert.equal(snap.game, true);
  assert.equal(snap.bass, 0);
  assert.deepEqual(snap.notes, []);
  assert.deepEqual(snap.resolved, []);
  assert.equal(snap.lastHitT, -Infinity);

  assert.deepEqual(validateTrackCapability({
    id: 'test-track',
    resync: { version: 'v1', compile: () => [] },
    art: { album: () => {} },
    sfxPalette: { name: 'TEST' },
  }), []);

  assert.match(validateTrackCapability(null)[0], /must be an object/);
  const bad = validateTrackCapability({ id: '', resync: { version: '', compile: null }, art: {}, sfxPalette: 'nope' });
  assert.equal(bad.length, 5);
  assert.ok(bad.some(p => /non-empty id/.test(p)));
  assert.ok(bad.some(p => /resync\.version/.test(p)));
  assert.ok(bad.some(p => /resync\.compile/.test(p)));
  assert.ok(bad.some(p => /art\.album/.test(p)));
  assert.ok(bad.some(p => /sfxPalette/.test(p)));
});

// ------------------------------------------------------------------ 2. AssetLifecycleManager
test('asset-lifecycle: state transitions, retain/release protection, LRU eviction under ceiling, stats()', () => {
  let clock = 100;
  const evictedCalls = [];
  const mgr = new AssetLifecycleManager({
    warnBytes: 150,
    maxBytes: 200,
    now: () => ++clock,
    onEvict: (id, res, entry) => {
      evictedCalls.push({ id, res, state: entry.state });
      if (id === 'thrower') throw new Error('cleanup boom');
    },
  });

  assert.equal(DEFAULT_MOBILE_WARN_BYTES, 48 * 1024 * 1024);
  assert.equal(DEFAULT_MOBILE_MAX_BYTES, 128 * 1024 * 1024);

  const reg = mgr.register('a', { kind: 'audio', bytes: 80, trackId: 't1' });
  assert.equal(reg.state, ASSET_STATES.IDLE);
  assert.equal(mgr.residentBytes(), 0);

  mgr.markLoading('a');
  assert.equal(mgr.get('a').state, ASSET_STATES.LOADING);
  assert.equal(mgr.residentBytes(), 80);

  mgr.markReady('a', { buf: 'A' }, { bytes: 80, kind: 'audio', trackId: 't1' });
  mgr.retain('a'); // protected!
  mgr.markReady('thrower', { buf: 'T' }, { bytes: 80, kind: 'audio', trackId: 't2' });
  mgr.markReady('c', { buf: 'C' }, { bytes: 80, kind: 'audio', trackId: 't3' });
  // Total = 240 > maxBytes (200). 'a' is oldest but retained (refs=1), so 'thrower' (oldest unretained) must evict!
  assert.equal(mgr.get('a').state, ASSET_STATES.READY);
  assert.equal(mgr.get('thrower').state, ASSET_STATES.EVICTED);
  assert.equal(mgr.get('thrower').resource, null);
  assert.equal(mgr.get('c').state, ASSET_STATES.READY);
  assert.equal(mgr.residentBytes(), 160);
  assert.equal(evictedCalls.length, 1);
  assert.equal(evictedCalls[0].id, 'thrower');

  // Error transition clears resource and drops from residentBytes
  mgr.markLoading('err', { bytes: 90 });
  assert.equal(mgr.stats().warnExceeded, true); // 160 + 90 = 250 > warnBytes(150)
  mgr.markError('err', new Error('network down'));
  assert.equal(mgr.get('err').state, ASSET_STATES.ERROR);
  assert.equal(mgr.get('err').error, 'network down');
  assert.equal(mgr.residentBytes(), 160);

  // Release 'a', touch 'a' so 'c' becomes LRU, then force evictLRU(100)
  assert.equal(mgr.release('missing'), false);
  assert.equal(mgr.release('a'), true);
  assert.equal(mgr.touch('a'), true);
  const evicted = mgr.evictLRU(100);
  assert.deepEqual(evicted, ['c']);
  assert.equal(mgr.get('a').state, ASSET_STATES.READY);

  const st = mgr.stats();
  assert.equal(st.total, 4);
  assert.equal(st.ready, 1);
  assert.equal(st.loading, 0);
  assert.equal(st.errored, 1);
  assert.equal(st.evicted, 2);
  assert.equal(st.residentBytes, 80);
  assert.equal(st.warnExceeded, false);
  assert.equal(st.maxBytes, 200);
});

// ------------------------------------------------------------------ 3. Capability-driven resync-release
function makeMockTrack(overrides = {}) {
  const tempo = new TempoMap({ bpm: 120 });
  const unit = { id: 'n1', type: 'pulse', beat: 2, at: tempo.beatToSec(2), warnAt: tempo.beatToSec(1), x: 0.5, y: 0.5 };
  const diff = {
    id: 'normal',
    label: 'NORMAL',
    level: 4,
    chart: [],
    rhythm: [{ id: 'n1', type: 'node', beat: 2, at: tempo.beatToSec(2), warnAt: tempo.beatToSec(1), x: 0.5, y: 0.5 }],
  };
  return {
    id: 'synthetic-track',
    tempo,
    clearAt: 9,
    endAt: 10,
    audio: { mp3Sha256_16: '0123456789abcdef', leadInSec: 0, syncOnsetSec: 0, songSec: 10, fileSec: 10 },
    difficulties: [diff],
    _v2Unit: unit,
    ...overrides,
  };
}

test('resync-release: capability-driven resolution (compile, build, profile, resyncVersion, mismatch guard)', () => {
  assert.equal(resyncVersion(null), null);
  assert.equal(resyncVersion('unknown-track'), null);
  assert.equal(typeof resyncVersion('lost-signal'), 'string');
  assert.equal(typeof resyncVersion('afterlight'), 'string');
  assert.equal(resyncVersion({ id: 'lost-signal', resync: null }), null);

  // 1) track.resync.compile(track, diff)
  const compileTrack = makeMockTrack({
    resync: {
      version: 'syn-compile-v1',
      compile: (t, d) => ({ ...d, rhythm: [t._v2Unit], rhythmRules: 'resync-1', chartVersion: 'syn-compile-v1' }),
    },
  });
  assert.equal(resyncVersion(compileTrack), 'syn-compile-v1');
  const outCompile = releaseResync(compileTrack);
  assert.equal(outCompile.difficulties[0].chartVersion, 'syn-compile-v1');
  assert.match(outCompile.difficulties[0].recordIdentity, /^syn-compile-v1-f1-[0-9a-f]{16}$/);
  assert.equal(compileTrack.difficulties[0].recordIdentity, undefined, 'does not mutate original track');

  // 2) track.resync.build (both 1-arg and 2-arg)
  const build1Track = makeMockTrack({
    resync: {
      version: 'syn-build1-v1',
      build: d => ({ ...d, rhythm: [compileTrack._v2Unit], rhythmRules: 'resync-1', chartVersion: 'syn-build1-v1' }),
    },
  });
  assert.equal(releaseResync(build1Track).difficulties[0].chartVersion, 'syn-build1-v1');

  const build2Track = makeMockTrack({
    resync: {
      version: 'syn-build2-v1',
      build: (t, d) => ({ ...d, rhythm: [t._v2Unit], rhythmRules: 'resync-1', chartVersion: 'syn-build2-v1' }),
    },
  });
  assert.equal(releaseResync(build2Track).difficulties[0].chartVersion, 'syn-build2-v1');

  // 3) track.resync.profile
  const profileTrack = makeMockTrack({
    resync: {
      profile: {
        version: 'syn-prof-v2',
        maxFlow: 0.25,
        hold: () => false,
        trace: () => false,
        flow: () => false,
        description: 'Synthetic profile',
      },
    },
  });
  const expectedProfVersion = 'syn-prof-v2-0123456789abcdef';
  assert.equal(resyncVersion(profileTrack), expectedProfVersion);
  const outProf = releaseResync(profileTrack);
  assert.equal(outProf.difficulties[0].chartVersion, expectedProfVersion);
  assert.equal(outProf.difficulties[0].rhythmRules, 'resync-1');

  // 4) Capability overrides Wave 1 legacy id fallback when attached
  const overrideTrack = makeMockTrack({
    id: 'lost-signal',
    resync: {
      version: 'ls-override-v9',
      compile: (t, d) => ({ ...d, rhythm: [t._v2Unit], rhythmRules: 'resync-1', chartVersion: 'ls-override-v9' }),
    },
  });
  assert.equal(resyncVersion(overrideTrack), 'ls-override-v9');
  assert.equal(releaseResync(overrideTrack).difficulties[0].chartVersion, 'ls-override-v9');

  // 5) Version mismatch & malformed capability guards
  const mismatchTrack = makeMockTrack({
    resync: {
      version: 'expected-v2',
      compile: (t, d) => ({ ...d, rhythm: [t._v2Unit], rhythmRules: 'resync-1', chartVersion: 'wrong-v1' }),
    },
  });
  assert.throws(() => releaseResync(mismatchTrack), /RE:SYNC release version mismatch/);
  assert.throws(() => releaseResync(makeMockTrack({ resync: { version: '' } })), /missing version/);
  assert.throws(() => releaseResync(makeMockTrack({ resync: { version: 'v1' } })), /requires compile, build, or profile/);
});

// ------------------------------------------------------------------ 4. SessionController & boundary checks
test('architecture boundary: session-controller.js never imports track-specific modules', () => {
  const src = readFileSync(new URL('../src/app/session-controller.js', import.meta.url), 'utf8');
  const imports = [
    ...src.matchAll(/\bfrom\s+['"]([^'"]*tracks\/[^'"]+)['"]/g),
    ...src.matchAll(/\bimport\(\s*['"]([^'"]*tracks\/[^'"]+)['"]\s*\)/g),
  ].map(m => m[1]);
  assert.deepEqual(imports, []);
});

test('SessionController: cancellation during async unlock/load leaves no zombie session or retained asset', async () => {
  let resolveUnlock;
  let resolveLoad;
  let attachCalled = 0;
  let stopCalled = 0;
  let resetSustainsCalls = 0;
  const assets = new AssetLifecycleManager({ warnBytes: 1024, maxBytes: 4096 });

  const audio = {
    ctx: { sampleRate: 44100 },
    unlock: () => new Promise(r => { resolveUnlock = r; }),
    load: () => new Promise(r => { resolveLoad = r; }),
    attach: () => { attachCalled++; return { play: async () => true, pause() {} }; },
    stop: () => { stopCalled++; },
    silence() {},
  };

  const controller = new SessionController({
    audio,
    arena: { rect: { l: 0, t: 0, w: 390, h: 600 }, resetEffects() {} },
    assets,
    mfx: { resetSustains: () => { resetSustainsCalls++; } },
    scheduleRaf: () => 1,
    cancelRaf: () => {},
  });

  let inputResetCount = 0;
  controller.registerInputReset(() => { inputResetCount++; });

  const track = {
    id: 'mock-track',
    title: 'MOCK',
    tempo: new TempoMap({ bpm: 120 }),
    audio: { fileSec: 1, channels: 1, mp3Bytes: 1200 },
    clearAt: 4,
    endAt: 5,
  };
  const diff = { id: 'normal', label: 'NORMAL', chart: [], rhythm: [] };

  // Case 1: abort during audio.unlock()
  const p1 = controller.start({ track, difficulty: diff });
  assert.equal(controller.busy, true);
  controller.abort();
  assert.equal(controller.busy, false);
  resolveUnlock();
  assert.equal(await p1, null);
  assert.equal(controller.session, null);
  assert.equal(attachCalled, 0);
  assert.ok(inputResetCount >= 1);
  assert.ok(resetSustainsCalls >= 1);

  // Case 2: blur during audio.load()
  const audio2 = {
    ctx: { sampleRate: 44100 },
    unlock: async () => {},
    load: () => new Promise(r => { resolveLoad = r; }),
    attach: () => { attachCalled++; return { play: async () => true, pause() {} }; },
    stop: () => { stopCalled++; },
    silence() {},
  };
  const c2 = new SessionController({
    audio: audio2,
    arena: { rect: { l: 0, t: 0, w: 390, h: 600 }, resetEffects() {} },
    assets: new AssetLifecycleManager({ warnBytes: 1024, maxBytes: 4096 }),
    scheduleRaf: () => 1,
    cancelRaf: () => {},
  });
  const p2 = c2.start({ track, difficulty: diff });
  await new Promise(r => setTimeout(r, 0)); // let unlock resolve and enter load
  assert.equal(c2.assets.get('audio:mock-track').state, ASSET_STATES.LOADING);
  c2.handleVisibilityBlur('blur');
  assert.equal(c2.busy, false);
  assert.equal(c2.assets.residentBytes(), 0);
  resolveLoad({ buffer: {} });
  assert.equal(await p2, null);
  assert.equal(attachCalled, 0);
  assert.equal(c2.session, null);
});

test('SessionController: tracks AssetLifecycleManager retain/release, feedback emission, sustain hooks, and cleanup', async () => {
  const resonated = [];
  const bursted = [];
  const musicalHits = [];
  const tones = [];
  const sustainReleases = [];
  let sustainResets = 0;
  let rafCancelled = 0;
  let completedPayload = null;

  const conductor = {
    playing: true,
    userOffsetSec: 0,
    play: async () => true,
    pause() { this.playing = false; },
    audibleTime: () => 1.0,
  };
  const audio = {
    ctx: { sampleRate: 44100 },
    conductor,
    unlock: async () => {},
    load: async () => ({ buffer: { duration: 2 }, decoderOffsetSec: 0 }),
    attach: () => conductor,
    metronome() {},
    silence() {},
    stop() { conductor.playing = false; },
    tone: (...args) => tones.push(args),
    musicalHit: (ev, opts) => musicalHits.push({ ev, opts }),
  };
  const arena = {
    rect: { l: 0, t: 0, w: 390, h: 600 },
    resetEffects() {},
    resonate: fb => resonated.push(fb),
    burst: (...args) => bursted.push(args),
  };
  const assets = new AssetLifecycleManager({ warnBytes: 1e9, maxBytes: 1e9 });

  let feedbackCb;
  let traceActive = true;
  const mockRun = {
    v2: true,
    t: 1.0,
    rect: arena.rect,
    player: { x: 195, y: 300 },
    keeper: { integrityLeft: 4, mercyUntil: -1 },
    rhythm: {
      combo: 4,
      trace: { group: 'tr-1', pointerId: 7 },
      releasePointer: () => { traceActive = false; },
      resetInput() {},
    },
    advance: () => true,
    releasePointer: () => { traceActive = false; },
    resetRhythmInput() {},
    result: null,
  };

  const controller = new SessionController({
    audio,
    arena,
    assets,
    settings: { music: 90, sfx: 70, offset: 0, reduced: false, low: false, flash: false, haptics: false },
    mfx: {
      releaseSustain: (_a, fb) => sustainReleases.push(fb),
      resetSustains: () => { sustainResets++; },
    },
    createRun: opts => {
      feedbackCb = opts.feedback;
      return mockRun;
    },
    scheduleRaf: () => 42,
    cancelRaf: id => { if (id === 42) rafCancelled++; },
    callbacks: {
      onComplete: (sess, res) => { completedPayload = { sess, res }; },
    },
  });

  const track = {
    id: 'afterlight',
    title: 'AFTERLIGHT',
    tempo: new TempoMap({ bpm: 146 }),
    sfxRoot: () => 58,
    sfxPalette: { name: 'FELT' },
    audio: { fileSec: 2, channels: 2, mp3Bytes: 2048 },
    clearAt: 8,
    endAt: 10,
  };
  const diff = {
    id: 'normal',
    label: 'NORMAL',
    rhythmRules: 'resync-1',
    chart: [],
    rhythm: [{ id: 'u1', type: 'pulse', beat: 2, at: 1, warnAt: 0.2, x: 0.5, y: 0.5, midi: 74, role: 'bell', intensity: 1.1, cadence: true }],
  };

  const session = await controller.start({ track, difficulty: diff, mode: 'stage' });
  assert.ok(session);
  const audioEntry = assets.get('audio:afterlight');
  assert.equal(audioEntry.state, ASSET_STATES.READY);
  assert.equal(audioEntry.refs, 1);
  // Retained asset cannot be evicted while active
  assert.deepEqual(assets.evictLRU(0), []);

  // Emit V2 rhythm feedback -> enriches from rhythmById + resonates + musicalHit
  feedbackCb({ kind: 'rhythm', id: 'u1', action: 'pulse', rating: 'PERFECT', errorMs: -2 }, 1.0, { x: 195, y: 300 });
  assert.equal(resonated.length, 1);
  assert.equal(resonated[0].midi, 74);
  assert.equal(resonated[0].role, 'bell');
  assert.equal(resonated[0].cadence, true);
  assert.equal(resonated[0].trackId, 'afterlight');
  assert.equal(resonated[0].root, 58);
  assert.equal(musicalHits.length, 1);
  assert.equal(musicalHits[0].ev, resonated[0]);
  assert.equal(bursted.length, 1);

  // Release active trace pointer triggers mfx.releaseSustain cleanly with group key
  controller.releasePointer(7);
  assert.deepEqual(sustainReleases, ['tr-1']);
  assert.equal(traceActive, false);

  // Classic hold + RELEASE event maps hold->trace, rating='RELEASE', isPositive=false, and calls mfx.releaseSustain
  feedbackCb({ kind: 'rhythm', id: 'h1', action: 'hold', rating: 'RELEASE', group: 'g-hold' }, 1.2, { x: 195, y: 300 });
  assert.deepEqual(sustainReleases, ['tr-1', 'h1']);
  assert.equal(resonated.at(-1).action, 'trace');
  assert.equal(resonated.at(-1).isPositive, false);

  // Denied dash triggers tone('denied') and resonates
  feedbackCb({ kind: 'denied', charge: 0.4 }, 1.3, { x: 195, y: 300 });
  assert.equal(tones.at(-1)[0], 'denied');

  // Pause & complete & dispose release asset and cancel RAF + resetSustains
  controller.pause('test pause');
  assert.equal(session.state, 'paused');
  assert.equal(rafCancelled, 1);
  const resetsAfterPause = sustainResets;

  mockRun.result = { cleared: true, score: 1000000, rank: 'S', mode: 'stage' };
  controller.complete();
  assert.equal(session.state, 'over');
  assert.equal(completedPayload.res.rank, 'S');
  assert.equal(assets.get('audio:afterlight').refs, 0);
  assert.ok(sustainResets > resetsAfterPause);

  // Now unretained asset can be evicted under byte ceiling!
  assert.deepEqual(assets.evictLRU(0), ['audio:afterlight']);
  assert.equal(assets.get('audio:afterlight').state, ASSET_STATES.EVICTED);

  controller.dispose();
  assert.equal(controller.disposed, true);

  // Minimal controller without arena.resonate and with failing audio.load clears busy & marks ERROR
  let startErrorCaught = null;
  const errAssets = new AssetLifecycleManager();
  const errController = new SessionController({
    audio: {
      ctx: { sampleRate: 44100 },
      unlock: async () => {},
      load: async () => { throw new Error('decode failed'); },
      stop() {},
    },
    arena: { rect: { l: 0, t: 0, w: 390, h: 600 } }, // no resonate() method
    assets: errAssets,
    callbacks: { onStartError: e => { startErrorCaught = e; } },
  });
  assert.equal(await errController.start({ track, difficulty: diff }), null);
  assert.equal(errController.busy, false);
  assert.equal(errAssets.get('audio:afterlight').state, ASSET_STATES.ERROR);
  assert.match(startErrorCaught.message, /decode failed/);
  assert.doesNotThrow(() => errController.emitFeedback({ kind: 'just' }, 0, { x: 0, y: 0 }));
});

test('track-gate: RF-ADR-10 exports 4.5 MB warn and 12 MB mobile OOM hard ceiling', () => {
  assert.equal(AUDIO_WARN_BYTES, Math.round(4.5 * 1024 * 1024));
  assert.equal(AUDIO_HARD_CEILING_BYTES, 12 * 1024 * 1024);
  assert.ok(AUDIO_WARN_BYTES < AUDIO_HARD_CEILING_BYTES);
});

test('architecture boundary: resync-release.js has zero track-specific imports and all 5 playable tracks advertise valid capabilities', async () => {
  const src = readFileSync(new URL('../src/chart/resync-release.js', import.meta.url), 'utf8');
  const imports = [
    ...src.matchAll(/\bfrom\s+['"]([^'"]*tracks\/[^'"]+)['"]/g),
    ...src.matchAll(/\bimport\(\s*['"]([^'"]*tracks\/[^'"]+)['"]\s*\)/g),
  ].map(m => m[1]);
  assert.deepEqual(imports, ['../tracks/registry.js']);

  const { TRACKS } = await import('../src/tracks/registry.js');
  const { artProblems } = await import('../src/render/track-art.js');
  const playable = TRACKS.filter(t => t.status === 'playable');
  assert.equal(playable.length, 5);
  for (const entry of playable) {
    assert.equal(entry.art, 'module', `${entry.id} uses modular art`);
    const { ART } = await import(`../src/tracks/${entry.id}/art.js`);
    assert.deepEqual(artProblems(ART), [], `${entry.id} artProblems`);
    const track = await entry.load();
    assert.deepEqual(validateTrackCapability(track), [], `${entry.id} validateTrackCapability`);
    assert.ok(track.resync && typeof track.resync.compile === 'function', `${entry.id} exposes track.resync`);
    assert.equal(entry.resyncVersion, track.resync.version, `${entry.id} manifest.resyncVersion matches track.resync.version`);
  }
});
