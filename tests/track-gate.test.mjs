// Phase VI — the production gate (tools/track-gate.mjs) and the per-track art plug-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gateAll, gateTrack, violates } from '../tools/track-gate.mjs';
import { MANIFESTS } from '../src/tracks/registry.js';
import { STAGES } from '../src/tracks/manifest-schema.js';
import { installTrackArt, loadTrackArt, artProblems, ART_SLOTS } from '../src/render/track-art.js';

// Read from the manifests: playable tracks pass every gate; any other track's manifest never claims
// a stage beyond the first gate that is still open (a concept stops at P0, with no score yet).
test('playable tracks pass P0–P4; no other track claims a stage its gates have not reached', async () => {
  const reports = await gateAll(), order = s => STAGES.indexOf(s);
  assert.equal(reports.length, 13);
  for (const no of ['01', '02', '03']) assert.equal(reports.find(r => r.no === no).reached, 'done', `${no} stays playable`);
  for (const r of reports) {
    const m = MANIFESTS.find(x => x.id === r.id);
    assert.ok(!violates(r), `${r.id}: ${JSON.stringify(r.stages)}`);
    if (m.status === 'playable') { assert.ok(r.ok && r.reached === 'done', r.id); continue; }
    assert.ok(!r.ok, `${r.id} is ${m.status}, so a gate is still open`);
    assert.ok(order(r.reached) >= order(m.stage), `${r.id}: manifest says ${m.stage}, gates stop at ${r.reached}`);
    if (r.reached !== 'P4') assert.equal(r.stages.P4, null, 'later stages are not evaluated past the first open one');
    if (m.status === 'concept') { assert.equal(r.reached, 'P0', r.id); assert.match(r.stages.P0[0], /score\.js missing/); }
  }
});

test('a concept track switched to playable without production fails its gate', async () => {
  // any track still at concept (was false-memory until Phase VIII made it a production track)
  const concept = MANIFESTS.find(m => m.status === 'concept');
  assert.ok(concept, 'at least one concept track remains');
  const fake = { ...concept, status: 'playable', stage: 'done' };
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
