// Phase IV — MUSIC LIBRARY data: shelf vs IN PRODUCTION, honest record summaries, preview loops.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../src/tracks/registry.js';
import { libraryModel, recordSummary, previewWindow, levelCells, duration, nearest } from '../src/app/library-model.js';
import { records } from '../src/engine/scoring.js';

function withStorage(entries, fn) {
  const data = new Map(entries);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) } });
  try { return fn(data); } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original); else delete globalThis.localStorage;
  }
}

test('the shelf holds only playable tracks; the rest is IN PRODUCTION', () => {
  const m = libraryModel(TRACKS);
  assert.deepEqual(m.shelf.map(t => t.id), ['lost-signal', 'synaptic-error', 'afterlight']);
  assert.deepEqual(m.production.map(t => t.id), ['zero-division', 'after-the-end']);
  assert.equal(m.countLabel, '03');
  assert.equal(m.total, 5);
  assert.ok(m.production.every(t => typeof t.load !== 'function'), 'nothing in production can be loaded');
});

test('record summary: unplayed, a pre-Phase IV record, and a new one', () => {
  assert.deepEqual(recordSummary(null), { played: false, rank: null, score: null, accuracy: null, maxCombo: null, noHit: null, cleared: null, legacy: null });
  // written before accuracy/noHit existed: those stay unknown, nothing is invented
  const old = recordSummary({ score: 812000, rank: 'B', cleared: true, progress: 1, at: 1 });
  assert.equal(old.accuracy, null);
  assert.equal(old.maxCombo, null);
  assert.equal(old.noHit, null);
  assert.equal(old.cleared, true);
  // an S rank requires a no-hit clear, so that much is known even for an old record
  const s = recordSummary({ score: 990000, rank: 'S', cleared: true, progress: 1 });
  assert.equal(s.noHit, true);
  const v2 = recordSummary(null, { score: '48210', rank: 'A' });
  assert.deepEqual(v2.legacy, { rank: 'A', score: 48210 });
  assert.equal(v2.played, false, 'a v2 score is not a v3 play');
});

test('records.put keeps best accuracy / max combo / no-hit from stage results only, and never adds them to old records', () => {
  withStorage([['nullpulse.stage.v3.best.lost-signal.normal', JSON.stringify({ score: 700000, rank: 'B', cleared: true, progress: 1, at: 1 })]], data => {
    // a practice run changes nothing
    records.put('lost-signal', 'normal', { mode: 'practice', score: 999999, rank: 'S', accuracy: 1, maxCombo: 99, noHit: true });
    assert.equal(JSON.parse(data.get('nullpulse.stage.v3.best.lost-signal.normal')).accuracy, undefined);
    // a lower-scoring stage run still brings its own measured fields
    records.put('lost-signal', 'normal', { mode: 'stage', score: 650000, rank: 'C', cleared: true, progress: 1, accuracy: 0.81, maxCombo: 40, noHit: false });
    let r = records.get('lost-signal', 'normal');
    assert.deepEqual([r.score, r.rank, r.accuracy, r.maxCombo, r.noHit], [700000, 'B', 0.81, 40, false]);
    records.put('lost-signal', 'normal', { mode: 'stage', score: 720000, rank: 'B', cleared: true, progress: 1, accuracy: 0.78, maxCombo: 52, noHit: true });
    r = records.get('lost-signal', 'normal');
    assert.deepEqual([r.score, r.accuracy, r.maxCombo, r.noHit], [720000, 0.81, 52, true], 'each field keeps its own best');
    // a result without the fields (older engine) leaves them as they were
    records.put('lost-signal', 'normal', { mode: 'stage', score: 10, rank: 'F', cleared: false, progress: 0.1 });
    r = records.get('lost-signal', 'normal');
    assert.deepEqual([r.accuracy, r.maxCombo, r.noHit], [0.81, 52, true]);
  });
  withStorage([], data => {
    records.put('synaptic-error', 'hard', { mode: 'stage', score: 10, rank: 'F', cleared: false, progress: 0.1 });
    const r = JSON.parse(data.get('nullpulse.stage.v3.best.synaptic-error.hard'));
    assert.ok(!('accuracy' in r) && !('noHit' in r), 'absent fields are not stored as null/undefined');
  });
});

test('preview loops are whole bars from bar 17, close to the authored length', async () => {
  for (const entry of TRACKS.filter(t => t.status === 'playable')) {
    const track = await entry.load();
    const w = previewWindow(track);
    assert.equal(w.at, track.tempo.posToSec(17), entry.id);
    assert.ok(Number.isInteger(w.bars) && w.bars >= 4);
    assert.ok(Math.abs(w.duration - track.sample.duration) <= w.barSec / 2 + 1e-9, `${entry.id}: ${w.bars} bars`);
    assert.ok(w.at + w.duration <= track.clearAt, 'the loop stays inside the song');
  }
});

test('level meter, duration label and carousel snapping', () => {
  assert.deepEqual(levelCells(5, 8), [true, true, true, true, true, false, false, false]);
  assert.equal(levelCells(11).filter(Boolean).length, 11);
  assert.equal(duration(105.290323), '01:45.3');
  assert.equal(duration(88.6), '01:28.6');
  assert.equal(nearest([100, 300, 500], 320), 1);
  assert.equal(nearest([100, 300, 500], 9999), 2);
});
