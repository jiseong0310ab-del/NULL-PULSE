import test from 'node:test';
import assert from 'node:assert/strict';
import { arenaRect, gateGap, hazardDistance, laserLines, orbCenter } from '../src/chart/geometry.js';
import { compileChart } from '../src/chart/schema.js';
import { chartTimeline } from '../src/chart/timeline.js';
import { checkSync, checkTelegraphs } from '../src/chart/validate.js';
import { Conductor } from '../src/engine/conductor.js';
import { records } from '../src/engine/scoring.js';
import { StageRun } from '../src/engine/stage.js';
import { TempoMap } from '../src/engine/tempo-map.js';
import { buildScore } from '../src/tracks/lost-signal/score.js';
import { TRACK } from '../src/tracks/lost-signal/track.js';

const rect = arenaRect(390, 613);
const tempo = new TempoMap({ bpm: 120 });
const laser = bar => ({ type: 'laser', at: [bar, 0], x: 0.5, y: 0.5, angles: [90] });
function stage(events, mode = 'stage', extra = {}) {
  return new StageRun({ track: { chart: compileChart(events, tempo), tempo, clearAt: 9, endAt: 10 },
    rect, from: 0, mode, ...extra });
}
function playUntil(run, end, frame = 1 / 60) {
  const from = run.t;
  for (let t = from + frame; t <= end && !run.result; t += frame) assert.ok(run.advance(t));
}

test('integrity depletion ends the same simulation tick and stores the elapsed fraction', () => {
  const events = [2, 3, 4, 5].map(laser);
  const run = stage(events);
  playUntil(run, 9.5);
  assert.equal(run.keeper.integrityLeft, 0);
  assert.equal(run.result.hits, 4);
  assert.equal(run.result.rank, 'F');
  assert.ok(run.t >= 8 && run.t < 8.005);
  assert.ok(run.result.progress > 0.79 && run.result.progress < 0.81);
  const final = run.result;
  run.advance(15);
  assert.strictEqual(run.result, final);
  const retry = stage(events);
  assert.equal(retry.keeper.integrityLeft, 4);
  assert.equal(retry.result, null);
});

test('a long clock gap neither moves the checkpoint nor removes a scheduled hit', () => {
  const run = stage([laser(2)]);
  playUntil(run, 1.95);
  const at = run.t;
  assert.equal(run.advance(2.4), false);
  assert.equal(run.t, at);
  assert.equal(run.keeper.hits, 0);
  playUntil(run, 2.45);
  assert.equal(run.keeper.hits, 1);
});

test('short frames around activation process collision at the same simulation tick', () => {
  const a = stage([laser(2)]), b = stage([laser(2)]);
  playUntil(a, 3, 1 / 30);
  playUntil(b, 3, 1 / 144);
  assert.equal(a.lastHitT, b.lastHitT);
});

test('clear bonus is awarded once and an uneventful no-hit clear ranks B', () => {
  const run = stage([]);
  playUntil(run, 10.2);
  const result = run.result;
  assert.ok(result.noHit);
  assert.equal(result.rank, 'B');
  assert.equal(result.progress, 1);
  assert.equal(result.score, 15000);
  assert.deepEqual(run.keeper.finish(true), run.keeper.finish(true));
  assert.equal(run.keeper.score, 15000);
});

test('dash rewards an actual pass through a live beam and preserves integrity', () => {
  const run = stage([laser(2)]);
  playUntil(run, 1.96);
  assert.equal(run.dash(0, -1, 1.98), true);
  assert.equal(run.dash(1, 0, 2), false);
  playUntil(run, 2.13);
  assert.equal(run.keeper.just, 1);
  assert.equal(run.keeper.grazed.size, 1);
  assert.equal(run.keeper.hits, 0);
  run.drag(45, 0);
  run.resize(arenaRect(320, 418));
  assert.equal(run.player.tx, run.player.x);
  assert.equal(run.player.ty, run.player.y);
});

test('practice countdown and section end do not leak into stage records', () => {
  const data = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => data.get(key), setItem: (key, value) => data.set(key, value),
  } });
  try {
    const run = stage([laser(2)], 'practice', { startAt: 3, endAt: 4 });
    playUntil(run, 4.2);
    assert.equal(run.keeper.hits, 0);
    assert.ok(run.result.cleared);
    assert.equal(records.put('lost-signal', 'normal', run.result).newBest, false);
    assert.equal(data.size, 0);
    assert.equal(records.put('lost-signal', 'normal', { ...run.result, mode: 'stage' }).newBest, true);
    assert.equal(records.get('lost-signal', 'hard'), null);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('v2 records survive the v3 scoring: read-only, never rewritten or compared', () => {
  const legacy = JSON.stringify({ score: 48210, rank: 'A', cleared: true });
  const data = new Map([['nullpulse.stage.best.lost-signal.normal', legacy]]);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => data.get(key), setItem: (key, value) => data.set(key, value),
  } });
  try {
    assert.equal(records.get('lost-signal', 'normal'), null, 'a v2 score is not shown as a v3 best');
    assert.deepEqual(records.legacy('lost-signal', 'normal'), JSON.parse(legacy));
    assert.equal(records.put('lost-signal', 'normal', { mode: 'stage', score: 912000, rank: 'A', cleared: true, progress: 1 }).newBest, true);
    assert.equal(data.get('nullpulse.stage.best.lost-signal.normal'), legacy, 'the v2 entry is untouched');
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('laser width is constant through the end of the sweep; gate and orb share render geometry', () => {
  const [beam, gate, orb] = compileChart([
    { ...laser(2), width: 12, sweep: 45 },
    { type: 'gate', at: [3, 0], gap: 0.4, gapEnd: 0.6 },
    { type: 'orb', at: [4, 0], radius: 10 },
  ], tempo);
  const t = beam.tEnd - 1e-4;
  const [line] = laserLines(beam, rect, t);
  assert.ok(line.ux < -0.7 && line.uy > 0.7);
  assert.ok(Math.abs(hazardDistance(beam, rect, line.x, line.y, t, 0.5) + 6) < 1e-8);
  assert.ok(Math.abs(hazardDistance(beam, rect, line.x + 6 * line.uy, line.y - 6 * line.ux, t, 0.5)) < 1e-8);

  const g = (gate.tEnd + gate.tHit) / 2;
  const [lo, hi] = gateGap(gate, rect, g);
  const y = rect.t + gate.y * rect.h;
  assert.ok(hazardDistance(gate, rect, (hi + lo) / 2, y, g, 0.5) > 0);
  assert.ok(hazardDistance(gate, rect, lo - 5, y, g, 0.5) < 0);
  const [x, cy] = orbCenter(orb, rect, orb.tHit);
  assert.equal(hazardDistance(orb, rect, x, cy, orb.tHit, 0.5), -10);
});

test('all three charts are independent, indexed across seeks and tied to the score', () => {
  const score = buildScore();
  const patterns = new Set();
  for (const chart of TRACK.difficulties) {
    assert.deepEqual(checkSync(chart.chart, score), []);
    assert.deepEqual(checkTelegraphs(chart.chart, chart), []);
    const hazards = chart.chart.filter(e => e.hazard);
    assert.ok(hazards.every(e => e.tEnd <= TRACK.clearAt));
    for (const e of hazards) patterns.add(e.type);
    const timeline = chartTimeline(chart.chart);
    for (const t of [32.25, -3, 0, 67.42, 30.1, 15.2, 87]) {
      const active = timeline.active(t).filter(e => t >= e.tHit && t < e.tEnd);
      assert.deepEqual(active, hazards.filter(e => t >= e.tHit && t < e.tEnd));
      assert.ok(active.length < hazards.length);
    }
  }
  assert.equal(new Set(TRACK.difficulties.map(d => d.chart)).size, 3);
  assert.deepEqual([...patterns].sort(), ['block', 'gate', 'laser', 'orb', 'ring']);
});

test('disposing during an asynchronous resume cannot start a stale source', async () => {
  let resume, removed = 0, disconnected = 0;
  const ctx = {
    state: 'suspended',
    createGain: () => ({ connect() {}, disconnect() { disconnected++; } }),
    createBufferSource() { assert.fail('disposed transport tried to start'); },
    resume() { return new Promise(resolve => { resume = resolve; }); },
    addEventListener() {},
    removeEventListener() { removed++; },
  };
  const conductor = new Conductor({ ctx, buffer: {}, leadInSec: 0.5, songSec: 10 });
  const pending = conductor.play();
  conductor.dispose();
  conductor.dispose();
  ctx.state = 'running';
  resume();
  assert.equal(await pending, false);
  assert.equal(removed, 1);
  assert.equal(disconnected, 1);
});
