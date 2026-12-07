// Phase VI — the production gate (tools/track-gate.mjs) and the per-track art plug-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gateAll, gateTrack, violates } from '../tools/track-gate.mjs';
import { MANIFESTS } from '../src/tracks/registry.js';
import { installTrackArt, loadTrackArt, artProblems, ART_SLOTS } from '../src/render/track-art.js';

test('the three playable tracks pass P0–P4; the ten concept tracks stop at P0 and break no rule', async () => {
  const reports = await gateAll();
  assert.equal(reports.length, 13);
  for (const r of reports.slice(0, 3)) {
    assert.equal(r.reached, 'done', `${r.id}: ${JSON.stringify(r.stages)}`);
    assert.ok(r.ok && !violates(r));
  }
  for (const r of reports.slice(3)) {
    assert.equal(r.reached, 'P0', r.id);
    assert.ok(!r.ok && !violates(r), `${r.id} is concept, so failing its gates is expected`);
    assert.match(r.stages.P0[0], /score\.js missing/);
    assert.equal(r.stages.P4, null, 'later stages are not evaluated past the first open one');
  }
});

test('a concept track switched to playable without production fails its gate', async () => {
  const fake = { ...MANIFESTS.find(m => m.id === 'false-memory'), status: 'playable', stage: 'done' };
  const r = await gateTrack(fake);
  assert.ok(violates(r));
  assert.equal(r.reached, 'P0');
});

test('a track that needs an unimplemented engine extension cannot pass P1', async () => {
  const m = { ...MANIFESTS[0], engine: ['E4'] };
  const r = await gateTrack(m);
  assert.equal(r.reached, 'P1');
  assert.match(r.stages.P1[0], /E4 not implemented/);
});

test('level drift between manifest and charts is caught at P3', async () => {
  const r = await gateTrack({ ...MANIFESTS[1], levels: [5, 8, 12] });
  assert.equal(r.reached, 'P3');
  assert.ok(r.stages.P3.some(p => /levels 5\/8\/11/.test(p)));
});

test('art plug-ins: validated, installed into the shared painter maps, failures isolated', async () => {
  assert.deepEqual(artProblems({ album: () => {} }), []);
  assert.ok(artProblems({}).some(p => /album/.test(p)));
  assert.ok(artProblems({ album: () => {}, poster: () => {} }).some(p => /unknown art slot/.test(p)));
  const album = () => 'album', result = () => 'result';
  try {
    assert.deepEqual(installTrackArt('test-track', { album, result }), ['album', 'result']);
    assert.equal(ART_SLOTS.album['test-track'], album);
    assert.equal(ART_SLOTS.result['test-track'], result);
    assert.equal(ART_SLOTS.backdrop['test-track'], undefined, 'missing optional slots fall back to the generic painter');
    const warn = console.warn; console.warn = () => {};
    let out;
    try {
      out = await loadTrackArt([
        { id: 'ok-track', art: 'module' }, { id: 'bad-track', art: 'module' }, { id: 'lost-signal', art: 'builtin' },
      ], async id => (id === 'ok-track' ? { ART: { album } } : { ART: {} }));
    } finally { console.warn = warn; }
    assert.deepEqual(out.installed, { 'ok-track': ['album'] });
    assert.match(out.failed['bad-track'], /album/);
    assert.ok(!('lost-signal' in out.installed), 'built-in art is never re-imported');
  } finally {
    for (const map of Object.values(ART_SLOTS)) { delete map['test-track']; delete map['ok-track']; }
  }
});
