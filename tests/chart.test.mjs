import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK } from '../src/tracks/lost-signal/track.js';
import { buildScore } from '../src/tracks/lost-signal/score.js';
import { checkSync, checkTelegraphs, simulateReachability, checkEscape, densityProfile } from '../src/chart/validate.js';
import { compileChart } from '../src/chart/schema.js';
import { TempoMap } from '../src/engine/tempo-map.js';

const chart = TRACK.chart, beatSec = TRACK.tempo.spb(0), score = buildScore();
const ARENAS = [
  { name: 'iPhone SE 1', W: 320, H: 568 }, { name: 'iPhone SE 2/3', W: 375, H: 667 },
  { name: 'iPhone 14/15', W: 390, H: 763 }, { name: 'Pro Max', W: 430, H: 839 }, { name: 'column 480', W: 480, H: 700 },
];
const hazards = chart.filter(e => e.hazard);
const barOf = e => e.at[0];

test('chart compiles: sorted, positive warn/dur, inside the song', () => {
  for (let i = 1; i < chart.length; i++) assert.ok(chart[i].tHit >= chart[i - 1].tHit);
  for (const e of hazards) { assert.ok(e.tWarn < e.tHit); assert.ok(e.tEnd > e.tHit); assert.ok(e.tWarn >= 0); }
  assert.ok(Math.max(...chart.map(e => e.tEnd)) <= TRACK.endAt + 2);
});

test('every cue lands on a real note of the score (music and chart share one time axis)', () => {
  assert.deepEqual(checkSync(chart, score), []);
});

test('every hazard is telegraphed at least 2 beats ahead (NORMAL)', () => {
  assert.deepEqual(checkTelegraphs(chart, { minWarnSec: 2 * beatSec - 1e-6 }), []);
});

for (const a of ARENAS) {
  test(`survivable without dashing on ${a.name} (${a.W}×${a.H})`, () => {
    const r = simulateReachability(chart, { ...a, beatSec });
    assert.ok(r.ok, r.ok ? '' : `unavoidable at ${r.failAt?.toFixed(2)}s: ${r.active?.join(', ')}`);
    assert.ok(r.minSafeFrac > 0.3, `safe area too small: ${r.minSafeFrac}`);
  });
  test(`every attack is escapable from anywhere after its telegraph on ${a.name}`, () => {
    const e = checkEscape(chart, { ...a, beatSec });
    assert.deepEqual(e.errors, []);
  });
}

test('density follows the music: intro listen-only, breakdown sparse, final drop densest', () => {
  const per = (a, b) => hazards.filter(e => barOf(e) >= a && barOf(e) <= b).length / (b - a + 1);
  assert.equal(per(1, 4), 0, 'bars 1–4 are for listening');
  assert.ok(per(29, 34) < per(17, 28) / 3, 'piano break reduces attack density');
  assert.ok(per(37, 44) >= per(17, 28), 'final drop is at least as dense as the drop');
  const d = densityProfile(chart);
  assert.ok(d.peakPerSec <= 8, `peak density ${d.peakPerSec}/s too high for NORMAL`);
});

test('the last note clears the stage: nothing lethal after it', () => {
  const clear = chart.find(e => e.type === 'clear');
  assert.ok(clear, 'clear event exists');
  assert.equal(clear.cue, 'last-note');
  assert.ok(Math.abs(clear.tHit - TRACK.clearAt) < 1e-9);
  assert.ok(hazards.every(e => e.tEnd <= clear.tHit + 1e-9), 'a hazard is still active after the last note');
});

test('strong accents carry space / typography changes', () => {
  for (const [b, s] of [[17, 0], [28, 8], [37, 0], [43, 6]]) {
    assert.ok(chart.some(e => e.type === 'space' && e.at[0] === b && e.at[1] === s), `no space event at ${b}:${s}`);
    assert.ok(chart.some(e => e.type === 'text' && e.at[0] === b && e.at[1] === s), `no text event at ${b}:${s}`);
  }
});

test('schema rejects malformed events', () => {
  const tm = new TempoMap({ bpm: 120 });
  assert.throws(() => compileChart([{ type: 'laser', at: [1, 16], x: 0.5, y: 0.5 }], tm));
  assert.throws(() => compileChart([{ type: 'nope', at: [1, 0] }], tm));
  assert.throws(() => compileChart([{ type: 'block', at: [1, 0], x: 3, y: 0.5 }], tm));
  assert.throws(() => compileChart([{ type: 'laser', at: [1, 0], x: 0.5, y: 0.5, cue: 'guitar' }], tm));
});

test('a deliberately impossible pattern is caught by the validator', () => {
  const tm = new TempoMap({ bpm: 130 });
  // four full-width blocks covering the whole arena at once
  const bad = compileChart([[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].map(([x, y]) => ({ type: 'block', at: [2, 0], x, y, size: 1.0 })), tm);
  const r = simulateReachability(bad, { W: 390, H: 763, beatSec: tm.spb(0) });
  assert.equal(r.ok, false);
});

test('AFTERIMAGE HAZARD: compileChart expands echo repeats, validates sync on origin, and rejects malformed echo', () => {
  const tm = new TempoMap({ bpm: 146 });
  const compiled = compileChart([
    { type: 'laser', at: [5, 0], x: 0.5, y: 0.3, angles: [0], width: 10, warn: 2.5, dur: 0.6, cue: 'bell', group: 'g1',
      echo: { count: 2, beats: 1.5, decay: 0.85, dx: 0, dy: 0.15 } },
  ], tm);
  assert.equal(compiled.length, 3, 'origin + 2 echoes');
  assert.deepEqual(compiled.map(e => e.echoIndex), [0, 1, 2]);
  assert.equal(compiled[0].y, 0.3);
  assert.equal(compiled[1].y, 0.45);
  assert.equal(compiled[2].y, 0.6);
  assert.ok(compiled[1].tHit > compiled[0].tHit && compiled[2].tHit > compiled[1].tHit);
  assert.ok(compiled.every(e => e.tHit - e.tWarn >= 2.5 * tm.spb(0) - 1e-6), 'echo telegraphs satisfy warn');
  // checkSync checks echoOriginPos against score.bell
  const fakeScore = { drums: { kick: [], snare: [], clap: [], tom: [] }, arp: [], melody: [], bell: [{ pos: 64 }], bass: [], fx: { impacts: [], stutters: [] }, lastNote: { pos: 100 } };
  assert.deepEqual(checkSync(compiled, fakeScore), []);
  assert.throws(() => compileChart([{ type: 'laser', at: [2, 0], x: 0.5, y: 0.5, echo: { count: 0, beats: 1 } }], tm));
  assert.throws(() => compileChart([{ type: 'laser', at: [2, 0], x: 0.5, y: 0.5, echo: { count: 2, beats: -1 } }], tm));
  assert.throws(() => compileChart([{ type: 'laser', at: [2, 0], x: 0.5, y: 0.5, slide: { dx: NaN, dy: 0 } }], tm));
});

test('HORIZON BEAM: sliding laser moves continuously across active window and matches geometry', async () => {
  const { arenaRect, laserLines, hazardDistance } = await import('../src/chart/geometry.js');
  const tm = new TempoMap({ bpm: 146 });
  const [beam] = compileChart([{ type: 'laser', at: [3, 0], x: 0.5, y: 0.25, angles: [0], width: 12, warn: 2, dur: 2, slide: { dx: 0, dy: 0.5 } }], tm);
  const rect = arenaRect(390, 664);
  const start = laserLines(beam, rect, beam.tHit)[0];
  const mid = laserLines(beam, rect, (beam.tHit + beam.tEnd) / 2)[0];
  const end = laserLines(beam, rect, beam.tEnd)[0];
  assert.ok(Math.abs(start.y - (rect.t + 0.25 * rect.h)) < 1e-6);
  assert.ok(Math.abs(mid.y - (rect.t + 0.5 * rect.h)) < 1e-6);
  assert.ok(Math.abs(end.y - (rect.t + 0.75 * rect.h)) < 1e-6);
  assert.ok(hazardDistance(beam, rect, mid.x, mid.y, (beam.tHit + beam.tEnd) / 2, tm.spb(0)) < 0);
  assert.ok(hazardDistance(beam, rect, start.x, start.y, beam.tEnd, tm.spb(0)) > 100);
  const reach = simulateReachability([beam], { W: 390, H: 664, beatSec: tm.spb(0) });
  assert.equal(reach.ok, true);
});

test('bright-ground schemeFor uses AFTERLIGHT paper/ink palette and flags low-contrast gold text', async () => {
  const { schemeFor } = await import('../src/render/shapes.js');
  const { THEMES, contrast } = await import('../src/render/theme.js');
  const sch = schemeFor('paper', THEMES.afterlight);
  assert.equal(sch.bg, '#F7F8F6');
  assert.equal(sch.fg, '#101418');
  assert.ok(contrast(sch.bg, sch.fg) >= 17, 'ink on paper has high contrast');
  assert.ok(contrast(THEMES.afterlight.accent, sch.bg) < 3, 'gold on paper < 3:1 triggers ink text fallback');
  assert.ok(contrast(THEMES.afterlight.hazard, sch.bg) >= 3, 'shared hot-pink hazard stays legible on paper');
});
