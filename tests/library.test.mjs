// Phase IV — MUSIC LIBRARY data: shelf vs IN PRODUCTION, honest record summaries, preview loops.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../src/tracks/registry.js';
import { libraryModel, recordSummary, previewWindow, levelCells, duration, nearest, sortTracks, filterTracks, byAct, numberSpan, rosterLines } from '../src/app/library-model.js';
import { TempoMap } from '../src/engine/tempo-map.js';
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
  // expectations follow the manifests, so activating a track (status 'playable') never breaks this test
  const m = libraryModel(TRACKS), playable = TRACKS.filter(t => t.status === 'playable');
  assert.deepEqual(m.shelf.map(t => t.id), playable.map(t => t.id));
  assert.deepEqual(m.shelf.slice(0, 3).map(t => t.id), ['lost-signal', 'synaptic-error', 'afterlight']);
  assert.deepEqual(m.production.map(t => t.no), TRACKS.filter(t => t.status !== 'playable').map(t => t.no));
  assert.equal(m.countLabel, String(playable.length).padStart(2, '0'));
  assert.equal(m.total, 13);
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

test('records are stamped with the chart generation; a re-charted track starts a fresh best and keeps the old one', () => {
  const key = 'nullpulse.stage.v3.best.false-memory.hard';
  const v1 = records.chartTag({ chartVersion: { chart: 1, audio: '2f800e4dfaee2bb7', tempo: 'anchor-1' } });
  const v2 = records.chartTag({ chartVersion: { chart: 2, audio: '2f800e4dfaee2bb7', tempo: 'anchor-1' } });
  assert.equal(v1, '1/2f800e4dfaee2bb7/anchor-1');
  assert.equal(records.chartTag({}), null, 'TRACK 01–03 do not version charts: nothing is stamped');
  withStorage([], data => {
    records.put('false-memory', 'hard', { mode: 'stage', score: 900000, rank: 'A', cleared: true, progress: 1 }, v1);
    assert.equal(records.get('false-memory', 'hard').chart, v1);
    assert.equal(records.stale(records.get('false-memory', 'hard'), v1), false);
    assert.equal(records.stale(records.get('false-memory', 'hard'), v2), true);
    // the chart changed: a lower score is still the new chart's best, the old best is kept apart
    const { newBest } = records.put('false-memory', 'hard', { mode: 'stage', score: 610000, rank: 'C', cleared: true, progress: 1 }, v2);
    const r = JSON.parse(data.get(key));
    assert.equal(newBest, true);
    assert.deepEqual([r.score, r.rank, r.chart], [610000, 'C', v2]);
    assert.deepEqual([r.previous.score, r.previous.rank, r.previous.chart], [900000, 'A', v1]);
    records.put('false-memory', 'hard', { mode: 'stage', score: 500000, rank: 'C', cleared: true, progress: 1 }, v2);
    assert.equal(records.get('false-memory', 'hard').score, 610000, 'same chart: compared as before');
    assert.equal(records.get('false-memory', 'hard').previous.score, 900000);
  });
  // a record written before stamping is not assumed stale and adopts the current stamp
  withStorage([[key, JSON.stringify({ score: 700000, rank: 'B', cleared: true, progress: 1, at: 1 })]], () => {
    assert.equal(records.stale(records.get('false-memory', 'hard'), v1), false);
    records.put('false-memory', 'hard', { mode: 'stage', score: 650000, rank: 'C', cleared: true, progress: 1 }, v1);
    const r = records.get('false-memory', 'hard');
    assert.deepEqual([r.score, r.chart, r.previous], [700000, v1, undefined]);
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

test('preview window uses the bar length at the sample point, even across a tempo change', () => {
  const tempo = new TempoMap({ bpm: 120, changes: [{ beat: 32, bpm: 180 }] });
  const at = tempo.beatToSec(64); // bar 17, inside the 180 BPM segment
  const w = previewWindow({ tempo, sample: { at, duration: 12 } });
  assert.ok(Math.abs(w.barSec - 4 * 60 / 180) < 1e-9, `bar ${w.barSec}s`);
  assert.equal(w.bars, 9);
});

test('13+ albums: sort and filter are pure and stable; acts group the album', () => {
  const ids = list => list.map(t => t.no).join(' ');
  assert.equal(ids(sortTracks(TRACKS)), ids(TRACKS));
  assert.equal(ids(sortTracks(TRACKS, { by: 'bpm' })).split(' ')[0], '09', 'SILENT BLUE is the slowest');
  assert.equal(ids(sortTracks(TRACKS, { by: 'bpm', descending: true })).split(' ')[0], '12');
  assert.equal(sortTracks(TRACKS, { by: 'level', difficulty: 'expert', descending: true })[0].no, '11', 'ties keep album order');
  assert.equal(sortTracks(TRACKS, { by: 'length' }).at(-1).id, 'after-the-end');
  assert.throws(() => sortTracks(TRACKS, { by: 'mood' }));
  const before = ids(TRACKS); sortTracks(TRACKS, { by: 'title' }); assert.equal(ids(TRACKS), before, 'no mutation');
  const playable = TRACKS.filter(t => t.status === 'playable');
  assert.equal(ids(filterTracks(TRACKS, { status: 'playable' })), ids(playable));
  assert.equal(filterTracks(TRACKS, { status: 'production' }).length, TRACKS.length - playable.length, 'production = everything not yet playable');
  assert.equal(ids(filterTracks(TRACKS, { act: 'II' })), '04 05 06');
  assert.equal(ids(filterTracks(TRACKS, { ground: 'paper' })), '03 05 10 11 13');
  assert.equal(ids(filterTracks(TRACKS, { bpm: [200, 230] })), '10 11 12');
  assert.equal(ids(filterTracks(TRACKS, { level: [1, 4], difficulty: 'normal' })), '01 09');
  assert.equal(ids(filterTracks(TRACKS, { text: 'artcore' })), '02 03 04 07 12 13');
  assert.deepEqual(byAct(TRACKS).map(g => [g.act, g.tracks.length]), [['I', 3], ['II', 3], ['III', 3], ['IV', 3], ['CODA', 1]]);
});

test('title roster lines come from the registry and stay short with 13 tracks', () => {
  assert.equal(numberSpan(TRACKS.slice(3)), 'TR.04–13');
  assert.equal(numberSpan([TRACKS[3], TRACKS[5]]), 'TR.04 06');
  // the format is checked on fixed album states (the live state changes whenever a track is activated)
  const state = n => TRACKS.map((t, i) => ({ ...t, status: i < n ? 'playable' : 'production' }));
  const r = rosterLines(state(3));
  assert.equal(r.playable, 'TR.01 LOST SIGNAL 130  /  TR.02 SYNAPTIC ERROR 155  /  TR.03 AFTERLIGHT 146  ·  PLAYABLE');
  assert.equal(r.production, 'TR.04–13 · 10 TRACKS — IN PRODUCTION');
  const r4 = rosterLines(state(4));
  assert.equal(r4.playable, 'TR.01–04 · 04 TRACKS  ·  PLAYABLE');
  assert.equal(r4.production, 'TR.05–13 · 09 TRACKS — IN PRODUCTION');
  const all = TRACKS.map(t => ({ ...t, status: 'playable' }));
  assert.deepEqual(rosterLines(all), { playable: 'TR.01–13 · 13 TRACKS  ·  PLAYABLE', production: '' });
});
