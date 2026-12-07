import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK } from '../src/tracks/lost-signal/track.js';
import { sources } from '../src/tracks/lost-signal/stage-source.js';
import { RHYTHM_DATA } from '../src/tracks/lost-signal/rhythm-data.js';
import { buildScore } from '../src/tracks/lost-signal/score.js';
import { arenaRect, toPx } from '../src/chart/geometry.js';
import { stageKey } from '../src/chart/rhythm-key.js';
import { TEST_FIELDS } from '../src/chart/rhythm-voicing.js';
import { NODE_RADIUS } from '../src/engine/pulse-sync.js';
import { WALK_SPEED } from '../src/engine/stage.js';
import { perform } from './helpers/rhythm-route.mjs';

test('generated rhythm data is current for every LOST SIGNAL difficulty (rebuild: node tools/build-rhythm.mjs lost-signal)', () => {
  for (const s of sources()) assert.equal(RHYTHM_DATA.difficulties[s.id].key, stageKey(s.chart, s.notes), s.id);
});

for (const d of TRACK.difficulties) {
  test(`${d.label}: every action is a real note of the score`, () => {
    const score = buildScore();
    for (const n of d.rhythm) {
      const source = score[n.cue] ?? score.drums[n.cue];
      assert.ok(source.some(e => e.pos === n.beat * 4), n.id);
      if (n.type !== 'phase') assert.equal(source.find(e => e.pos === n.beat * 4 && (!e.layer)).midi, n.midi, n.id);
    }
  });

  test(`${d.label}: consecutive notes never overlap and stay walkable on every test field`, () => {
    for (const [w, h] of TEST_FIELDS) {
      const rect = arenaRect(w, h);
      for (let i = 1; i < d.rhythm.length; i++) {
        const a = d.rhythm[i - 1], b = d.rhythm[i];
        if (a.type === 'phase' || b.type === 'phase') continue;
        const [ax, ay] = toPx(rect, a.x, a.y), [bx, by] = toPx(rect, b.x, b.y);
        const dist = Math.hypot(bx - ax, by - ay);
        assert.ok(dist >= NODE_RADIUS * 2 + 8, `${a.id}→${b.id} only ${dist.toFixed(0)} px apart on ${w}×${h}`);
        assert.ok(dist <= WALK_SPEED * (b.at - a.at) + NODE_RADIUS * 2, `${a.id}→${b.id} unreachable on ${w}×${h}`);
      }
    }
  });

  test(`${d.label}: higher notes sit higher on the field (pitch contour)`, () => {
    // Within each phrase, a rising interval of at least a third mostly moves up the field.
    let agree = 0, total = 0;
    for (let i = 1; i < d.rhythm.length; i++) {
      const a = d.rhythm[i - 1], b = d.rhythm[i];
      if (a.type !== 'node' || b.type !== 'node' || Math.abs(b.midi - a.midi) < 3) continue;
      total++;
      if (Math.sign(b.midi - a.midi) === Math.sign(a.y - b.y)) agree++;
    }
    assert.ok(total > 10 && agree / total >= 0.75, `contour agreement ${agree}/${total}`);
  });

  test(`${d.label}: a no-hit full-PERFECT touch route exists on every test field`, () => {
    for (const [w, h] of TEST_FIELDS) {
      const r = perform({ ...TRACK, chart: d.chart, rhythm: d.rhythm }, arenaRect(w, h));
      assert.equal(r.result.hits, 0, `${w}×${h}`);
      assert.equal(r.result.counts.PERFECT, d.rhythm.length, `${w}×${h}`);
      assert.equal(r.result.score, 1_000_000);
      assert.equal(r.result.rank, 'S');
    }
  });

  test(`${d.label}: a consistently late player (+70 ms) still connects every note`, () => {
    const r = perform({ ...TRACK, chart: d.chart, rhythm: d.rhythm }, arenaRect(390, 664), undefined, { lateMs: 70 });
    assert.equal(r.result.counts.MISS, 0);
    assert.ok(r.result.counts.GREAT >= d.rhythm.length * 0.9);
    assert.ok(r.result.late >= d.rhythm.length * 0.9, 'late input is reported as LATE');
    assert.ok(['A', 'S'].includes(r.result.rank) || r.result.hits > 0, r.result.rank);
  });
}

test('difficulty ladder: more actions, shorter warnings and at least as many PHASE BREAKS as the level rises', () => {
  const [n, h, x] = TRACK.difficulties;
  assert.ok(n.rhythm.length < h.rhythm.length && h.rhythm.length < x.rhythm.length);
  const warn = d => Math.min(...d.rhythm.map(r => r.at - r.warnAt));
  assert.ok(warn(n) > warn(h) && warn(h) > warn(x));
  const phases = d => d.rhythm.filter(r => r.type === 'phase').length;
  assert.ok(phases(n) <= phases(h) && phases(h) <= phases(x));
  for (const d of TRACK.difficulties) assert.ok(d.chart.filter(e => e.hazard).length >= 80, `${d.id} keeps a real attack chart`);
});

test('NORMAL leaves a reaction and thumb-travel budget on a portrait phone for both songs', async () => {
  const { TRACK: second } = await import('../src/tracks/synaptic-error/track.js');
  const field = arenaRect(390,844);
  for (const track of [TRACK,second]) {
    const notes = track.difficulties[0].rhythm;
    for (let i=1; i<notes.length; i++) {
      const n=notes[i], p=notes[i-1];
      const travel=Math.hypot((n.x-p.x)*field.w,(n.y-p.y)*field.h);
      assert.ok(n.at-p.at >= .18+travel/360, track.id+' '+n.id);
    }
  }
});
