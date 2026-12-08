// Phase VI — the 13-track album registry: fixed order and ids, honest status, metadata-only
// manifests, timing, distinct themes, and the runtime guard that keeps an unfinished track off the shelf.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { MANIFESTS, TRACKS, entryOf, trackById } from '../src/tracks/registry.js';
import { manifestProblems, beatsOf } from '../src/tracks/manifest-schema.js';
import { validateTheme, distinctThemes, HAZARD } from '../src/render/theme.js';
import { IMPLEMENTED_EXTENSIONS } from '../src/engine/extensions.js';

const ALBUM = [
  ['01', 'lost-signal', 'LOST SIGNAL'], ['02', 'synaptic-error', 'SYNAPTIC ERROR'], ['03', 'afterlight', 'AFTERLIGHT'],
  ['04', 'zero-division', 'ZERO DIVISION'], ['05', 'false-memory', 'FALSE MEMORY'], ['06', 'gravity-well', 'GRAVITY WELL'],
  ['07', 'chromatic-veil', 'CHROMATIC VEIL'], ['08', 'paradox', 'PARADOX'], ['09', 'silent-blue', 'SILENT BLUE'],
  ['10', 'god-complex', 'GOD COMPLEX'], ['11', 'event-horizon', 'EVENT HORIZON'], ['12', 'null-pulse', 'NULL//PULSE'],
  ['13', 'after-the-end', 'AFTER THE END'],
];

test('album order, numbers, ids and titles are fixed (records are keyed by id)', () => {
  assert.deepEqual(TRACKS.map(t => [t.no, t.id, t.title]), ALBUM);
  assert.equal(new Set(TRACKS.map(t => t.id)).size, 13);
  // ids that already had records or library choices before Phase VI keep their exact spelling
  for (const id of ['lost-signal', 'synaptic-error', 'afterlight', 'zero-division', 'after-the-end']) assert.ok(trackById(id), id);
  assert.equal(trackById('after-the-end').no, '13', 'AFTER THE END moved to the end of the album, id unchanged');
});

test('every committed manifest passes its schema and lives in its own track directory', () => {
  for (const m of MANIFESTS) {
    assert.deepEqual(manifestProblems(m), [], m.id);
    assert.ok(existsSync(new URL(`../src/tracks/${m.id}/manifest.js`, import.meta.url)), m.id);
    assert.ok(existsSync(new URL(`../${m.doc}`, import.meta.url)), `${m.id}: spec ${m.doc}`);
  }
});

test('manifests are metadata only: they import nothing but the theme constants', () => {
  for (const m of MANIFESTS) {
    const src = readFileSync(new URL(`../src/tracks/${m.id}/manifest.js`, import.meta.url), 'utf8');
    const imports = [...src.matchAll(/^import .* from '([^']+)';$/gm)].map(x => x[1]);
    for (const from of imports) assert.ok(['../../render/theme.js', '../../render/motifs.js'].includes(from), `${m.id} imports ${from}`);
    assert.ok(!/import\(/.test(src), `${m.id}: no dynamic imports in a manifest`);
  }
});

// Read from the manifests, not a snapshot of "today": a track moving concept → production → playable
// changes only its own manifest (docs/PARALLEL_DEVELOPMENT.md), never this test.
test('status is honest: only playable tracks load; 01–03 stay playable; a concept has not started', () => {
  const playable = TRACKS.filter(t => t.status === 'playable').map(t => t.no);
  for (const no of ['01', '02', '03']) assert.ok(playable.includes(no), `${no} stays playable`);
  for (const t of TRACKS) {
    assert.equal(typeof t.load === 'function', t.status === 'playable', `${t.id}: only playable tracks load`);
    assert.equal(t.status, MANIFESTS.find(m => m.id === t.id).status, `${t.id} was not demoted`);
    if (t.status === 'concept') assert.equal(t.stage, 'P0', `${t.id}: no production has started`);
  }
});

test('a manifest that claims playable but fails its schema is demoted and cannot load', () => {
  const broken = { ...MANIFESTS[3], status: 'playable', stage: 'done', levels: [12, 10, 7] };
  const warn = console.warn; let warned = '';
  console.warn = m => { warned = m; };
  try {
    const e = entryOf(broken, () => { throw new Error('must not import'); });
    assert.equal(e.status, 'production');
    assert.equal(e.load, undefined);
    assert.match(warned, /zero-division is not playable: levels/);
  } finally { console.warn = warn; }
  const fine = entryOf({ ...MANIFESTS[0] }, id => Promise.resolve({ TRACK: { id } }));
  assert.equal(fine.status, 'playable');
  return fine.load().then(t => assert.equal(t.id, 'lost-signal'));
});

test('timing: length = beats × 60 / BPM, and the album runs 25–30 minutes', () => {
  for (const t of TRACKS) assert.ok(Math.abs(t.lengthSec - beatsOf(t) * 60 / t.bpm) < 0.1, `${t.id}: ${beatsOf(t)} beats @ ${t.bpm} ≠ ${t.lengthSec}s`);
  assert.equal(trackById('zero-division').beats, 368, 'ZERO DIVISION: 80 bars of 4/4 + 16 bars alternating 7/8 and 5/8');
  const total = TRACKS.reduce((s, t) => s + t.lengthSec, 0);
  assert.ok(total >= 25 * 60 && total <= 30 * 60, `album ${(total / 60).toFixed(2)} min`);
  const afterlight = trackById('afterlight');
  assert.deepEqual([afterlight.bpm, afterlight.bars, afterlight.lengthSec], [146, 64, 105.2]);
});

test('BPM order is fixed by the plan, but BPM is not difficulty', () => {
  // 05 FALSE MEMORY is an external recording measured at 136 (the plan's target was 138; ALBUM_MASTER_PLAN §3)
  assert.deepEqual(TRACKS.map(t => t.bpm), [130, 155, 146, 180, 136, 165, 174, 190, 110, 200, 210, 222, 145]);
  const expert = t => t.levels[2];
  // the slowest track still has a hard EXPERT; the fastest is not the hardest
  assert.ok(expert(trackById('silent-blue')) >= 11);
  assert.ok(expert(trackById('null-pulse')) >= expert(trackById('event-horizon')));
  assert.ok(trackById('silent-blue').levels[0] < trackById('lost-signal').levels[0], 'SILENT BLUE NORMAL is the gentlest');
});

test('every theme passes validation; hazards stay the shared pink pattern', () => {
  for (const t of TRACKS) {
    assert.deepEqual(validateTheme(t.theme), [], t.id);
    assert.equal(t.theme.hazard, HAZARD, t.id);
    assert.equal(t.theme.id, t.id);
  }
});

test('each track can be told apart from every other at a glance (ground, accent hue, achromatic)', () => {
  for (let i = 0; i < TRACKS.length; i++) {
    for (let j = i + 1; j < TRACKS.length; j++) {
      const [a, b] = [TRACKS[i], TRACKS[j]];
      // 01 and 13 share HOT PINK on purpose: lost on ink, answered on paper
      assert.ok(distinctThemes(a.theme, b.theme), `${a.id} vs ${b.id}`);
    }
  }
  assert.equal(trackById('lost-signal').theme.accent, trackById('after-the-end').theme.accent);
  assert.notEqual(trackById('lost-signal').theme.ground, trackById('after-the-end').theme.ground);
});

test('engine extensions: each is declared by the tracks that need it; E1, E2, E3 and E8 are implemented', () => {
  // the list grows only in the PR that implements an extension (docs/ENGINE_EXTENSIONS.md §2)
  assert.deepEqual(Object.keys(IMPLEMENTED_EXTENSIONS), ['E1', 'E2', 'E3', 'E8']);
  for (const t of TRACKS.slice(0, 3)) assert.deepEqual(t.engine, [], `${t.id} ships on the current engine`);
  assert.deepEqual(trackById('zero-division').engine, ['E1', 'E2']);
  assert.ok(trackById('null-pulse').engine.length >= 5, 'NULL//PULSE recombines earlier mechanics');
});
