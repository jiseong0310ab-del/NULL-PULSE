import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { TRACKS } from '../src/tracks/registry.js';
import {
  getShowcase,
  resolveInitialTrackId,
  createAudioCandidatePilot,
  isExperimentalAudio,
  visualPilotView,
  resultVisualPilotFlag,
  runRecordPolicy,
  TR02_AUDIO_CANDIDATE_CACHE_KEY,
  TR02_AUDIO_ORIGINAL_CACHE_KEY,
  TR02_AUDIO_MOOD,
} from '../src/app/experiments.js';
import { GameAudio } from '../src/app/audio.js';

const ROOT = new URL('../', import.meta.url);

function walkJs(dirRel) {
  const base = join(ROOT.pathname, dirRel);
  const out = [];
  for (const entry of readdirSync(base, { withFileTypes: true })) {
    const rel = join(dirRel, entry.name);
    if (entry.isDirectory()) out.push(...walkJs(rel));
    else if (entry.name.endsWith('.js')) out.push(rel);
  }
  return out;
}

test('architecture boundary: game.js and engine modules never import track-specific modules', () => {
  const targets = ['src/app/game.js', ...walkJs('src/engine')];
  for (const rel of targets) {
    const src = readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
    const imports = [
      ...src.matchAll(/\bfrom\s+['"]([^'"]*tracks\/[^'"]+)['"]/g),
      ...src.matchAll(/\bimport\(\s*['"]([^'"]*tracks\/[^'"]+)['"]\s*\)/g),
    ].map(m => m[1]);
    for (const spec of imports) {
      assert.equal(spec, '../tracks/registry.js', `${rel} must not directly import track module "${spec}"`);
    }
  }
});

test('showcase registry builds valid practice-only V2 charts without mutating track bundles', async () => {
  for (const id of ['lost-signal', 'afterlight', 'zero-division']) {
    const spec = getShowcase(id);
    assert.ok(spec, `${id} has showcase`);
    const entry = TRACKS.find(t => t.id === id);
    const track = await entry.load();
    const beforeCounts = track.difficulties.map(d => [d.id, d.rhythm.length, d.chartVersion ?? null]);
    const built = spec.build(track);
    assert.equal(built.difficulty.rhythmRules, 'resync-1');
    assert.equal(built.difficulty.label, 'SHOWCASE');
    assert.ok(built.difficulty.rhythm.length > 0);
    assert.ok(built.section.start < built.section.end);
    assert.deepEqual(
      track.difficulties.map(d => [d.id, d.rhythm.length, d.chartVersion ?? null]),
      beforeCounts,
      `${id} original difficulties untouched`,
    );
  }
  assert.equal(getShowcase('synaptic-error'), null);
  assert.equal(getShowcase('false-memory'), null);
  assert.equal(getShowcase('__proto__'), null);
});

test('resolveInitialTrackId prioritizes showcase > phantom > audio-candidate > fallback', () => {
  assert.equal(resolveInitialTrackId('?showcase=afterlight&phantom=1&audio-candidate=1', 'lost-signal'), 'afterlight');
  assert.equal(resolveInitialTrackId('?showcase=unknown&phantom=1', 'lost-signal'), 'false-memory');
  assert.equal(resolveInitialTrackId('?audio-candidate=true', 'lost-signal'), 'synaptic-error');
  assert.equal(resolveInitialTrackId('?audio-candidate=0&phantom=0', 'zero-division'), 'zero-division');
  assert.equal(resolveInitialTrackId('', 'afterlight'), 'afterlight');
});

test('TR02 audio candidate pilot preserves original audio, honors explicit toggles, and isolates cacheKey', async () => {
  const track = await TRACKS.find(t => t.id === 'synaptic-error').load();
  const originalFile = track.audio.file;
  const writes = [];
  const pilot = createAudioCandidatePilot({
    search: '?audio-candidate=1',
    read: (_k, fb) => fb,
    store: (k, v) => writes.push([k, v]),
  });

  // URL seeds candidate ON
  assert.equal(pilot.isActive(), true);
  assert.equal(pilot.viewForEntry({ id: 'synaptic-error', mood: 'BASE' }).mood, TR02_AUDIO_MOOD);
  assert.equal(pilot.viewForEntry({ id: 'lost-signal', mood: 'BASE' }).visible, false);

  const candTrack = pilot.applyToTrack(track);
  assert.notEqual(candTrack, track);
  assert.equal(candTrack.audio.cacheKey, TR02_AUDIO_CANDIDATE_CACHE_KEY);
  assert.equal(candTrack.audio.experimental, true);
  assert.match(candTrack.audio.file, /synaptic-error-neuro-v2\.mp3$/);
  assert.equal(track.audio.file, originalFile, 'original track object never mutated');

  // Explicit user toggle to OFF must override initial URL query (regression guard for PR #19 9309d5b)
  pilot.setActive(false);
  assert.equal(pilot.isActive(), false);
  assert.deepEqual(writes.at(-1), ['nullpulse.tr02.audioCandidate', false]);
  const restored = pilot.applyToTrack(candTrack);
  assert.equal(restored.audio.cacheKey, TR02_AUDIO_ORIGINAL_CACHE_KEY);
  assert.equal(restored.audio.experimental, false);
  assert.equal(restored.audio.file, originalFile);

  // Non-TR02 tracks pass through untouched by identity
  const otherTrack = { id: 'afterlight', audio: { file: 'assets/audio/afterlight.mp3' } };
  assert.equal(pilot.applyToTrack(otherTrack), otherTrack);
});

test('visual pilot facade stays scoped to false-memory and defaults off in Node', () => {
  assert.deepEqual(visualPilotView({ id: 'lost-signal', mood: 'X' }), { visible: false, active: false, mood: null });
  const view = visualPilotView({ id: 'false-memory', mood: 'ORIG' });
  assert.equal(view.visible, true);
  assert.equal(view.active, false);
  assert.equal(view.mood, 'ORIG');
  assert.equal(resultVisualPilotFlag({ id: 'lost-signal' }), undefined);
  assert.equal(resultVisualPilotFlag({ id: 'false-memory' }), false);
});

test('runRecordPolicy enforces record isolation across autopilot, experimental audio, and showcases', () => {
  const expSong = { audio: { cacheKey: TR02_AUDIO_CANDIDATE_CACHE_KEY, experimental: true } };
  const origSong = { audio: { cacheKey: TR02_AUDIO_ORIGINAL_CACHE_KEY, experimental: false } };

  assert.equal(isExperimentalAudio(expSong), true);
  assert.equal(isExperimentalAudio(origSong), false);

  assert.equal(runRecordPolicy({ autopilot: true, overrideDifficulty: {}, song: expSong }).reason, 'autopilot');
  assert.equal(runRecordPolicy({ autopilot: false, overrideDifficulty: {}, song: expSong }).reason, 'experimental-audio');
  assert.equal(runRecordPolicy({ autopilot: false, overrideDifficulty: { label: 'SHOWCASE' }, song: origSong }).reason, 'showcase');
  const ok = runRecordPolicy({ autopilot: false, overrideDifficulty: null, song: origSong });
  assert.equal(ok.skipStore, false);
  assert.equal(ok.reason, 'eligible');
});

test('GameAudio.unlock routes SFX through a fast safety compressor when available and falls back cleanly', async () => {
  const prevWindow = globalThis.window;
  try {
    const calls = [];
    class MockWithLimiter {
      destination = { name: 'dest' };
      state = 'suspended';
      currentTime = 0;
      createGain() {
        const g = { gain: { value: 1, setTargetAtTime() {} }, connect(target) { calls.push(['gain->target', target]); } };
        return g;
      }
      createDynamicsCompressor() {
        const comp = {
          name: 'sfxLimiter',
          threshold: { value: 0 },
          knee: { value: 0 },
          ratio: { value: 1 },
          attack: { value: 0 },
          release: { value: 0 },
          connect(target) { calls.push(['comp->target', target]); },
        };
        return comp;
      }
      createAnalyser() { return { fftSize: 0, smoothingTimeConstant: 0, frequencyBinCount: 8 }; }
      async resume() { this.state = 'running'; }
    }
    globalThis.window = { AudioContext: MockWithLimiter };
    const audio = new GameAudio({ music: 90, sfx: 70, offset: 0, low: false });
    await audio.unlock();
    assert.ok(audio.sfxLimiter);
    assert.equal(audio.sfxLimiter.threshold.value, -8);
    assert.equal(audio.sfxLimiter.ratio.value, 10);
    assert.equal(calls[0][1], audio.sfxLimiter);
    assert.equal(calls[1][1], audio.ctx.destination);

    const fallbackCalls = [];
    class MockNoLimiter extends MockWithLimiter {
      createGain() {
        return { gain: { value: 1, setTargetAtTime() {} }, connect(target) { fallbackCalls.push(['gain->target', target]); } };
      }
    }
    MockNoLimiter.prototype.createDynamicsCompressor = undefined;
    globalThis.window = { AudioContext: MockNoLimiter };
    const audioFallback = new GameAudio({ music: 90, sfx: 70, offset: 0, low: false });
    await audioFallback.unlock();
    assert.equal(audioFallback.sfxLimiter, null);
    assert.equal(fallbackCalls[0][1], audioFallback.ctx.destination);
  } finally {
    globalThis.window = prevWindow;
  }
});
