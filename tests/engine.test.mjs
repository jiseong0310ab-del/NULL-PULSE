import test from 'node:test';
import assert from 'node:assert/strict';
import { TempoMap } from '../src/engine/tempo-map.js';
import { Conductor, AudioScheduler } from '../src/engine/conductor.js';
import { detectOnset } from '../src/engine/sync-onset.js';
import { ScoreKeeper, rankFor, SCORING } from '../src/engine/scoring.js';
import { arenaRect } from '../src/chart/geometry.js';
import { compileChart } from '../src/chart/schema.js';

test('TempoMap: constant tempo', () => {
  const tm = new TempoMap({ bpm: 130 });
  assert.ok(Math.abs(tm.posToSec(17, 0) - 16 * 4 * 60 / 130) < 1e-12);
  assert.ok(Math.abs(tm.posToSec(1, 2) - 0.5 * 60 / 130) < 1e-12);
  assert.ok(Math.abs(tm.secToBeat(tm.beatToSec(77.25)) - 77.25) < 1e-9);
  const d = tm.describe(tm.posToSec(5, 6.5));
  assert.deepEqual([d.bar, d.beat, d.step], [5, 2, 6]);
});

test('TempoMap: tempo changes (future tracks)', () => {
  const tm = new TempoMap({ bpm: 120, changes: [{ beat: 8, bpm: 60 }] });
  assert.equal(tm.beatToSec(8), 4);
  assert.equal(tm.beatToSec(9), 5);
  assert.equal(tm.secToBeat(5), 9);
  assert.equal(tm.secToBeat(2), 4);
});

// --- Conductor with a fake AudioContext whose clock we control
class FakeCtx {
  constructor() { this.currentTime = 10; this.state = 'running'; this.started = []; this.outputLatency = 0.02; }
  createGain() { return { connect() {}, disconnect() {} }; }
  createBufferSource() { const self = this; return { connect() {}, disconnect() {}, start(when, off) { self.started.push({ when, off }); }, stop() {} }; }
  get destination() { return {}; }
  async resume() { this.state = 'running'; }
  addEventListener() {} removeEventListener() {}
}

test('Conductor: song time derives from AudioContext.currentTime and survives pause/resume', async () => {
  const ctx = new FakeCtx();
  const c = new Conductor({ ctx, buffer: {}, leadInSec: 0.5, songSec: 88.6, decoderOffsetSec: 0.025 });
  await c.play(0);
  assert.deepEqual(ctx.started[0], { when: 10.08, off: 0.525 });
  ctx.currentTime = 10.08 + 3.25;
  assert.ok(Math.abs(c.songTime() - 3.25) < 1e-9);
  // audible time lags by the output latency (no getOutputTimestamp on this fake)
  assert.ok(Math.abs(c.audibleTime() - (3.25 - 0.02)) < 1e-9);
  c.pause();
  ctx.currentTime += 50; // time passes in the background
  assert.ok(Math.abs(c.songTime() - 3.25) < 1e-9, 'paused clock must not advance');
  await c.resume();
  const s = ctx.started[1];
  assert.ok(Math.abs(s.off - (0.525 + 3.25)) < 1e-9, 'resume restarts at the paused file offset');
  ctx.currentTime = s.when + 1;
  assert.ok(Math.abs(c.songTime() - 4.25) < 1e-9);
});

test('Conductor: negative start (count-in) delays the source instead of seeking before the file', async () => {
  const ctx = new FakeCtx();
  const c = new Conductor({ ctx, buffer: {}, leadInSec: 0.5, songSec: 10 });
  await c.play(-2);
  const s = ctx.started[0];
  assert.equal(s.off, 0);
  assert.ok(Math.abs(s.when - (10.08 + 1.5)) < 1e-9);
  ctx.currentTime = 10.08 + 2;
  assert.ok(Math.abs(c.songTime() - 0) < 1e-9);
});

test('AudioScheduler: events are scheduled at exact context times regardless of timer jitter', async () => {
  const ctx = new FakeCtx();
  const c = new Conductor({ ctx, buffer: {}, leadInSec: 0, songSec: 10 });
  await c.play(0);
  const fired = [];
  const sch = new AudioScheduler(c, { lookahead: 0.1 });
  sch.setEvents([0.5, 1.0, 1.05, 2].map(t => ({ t, play: when => fired.push([t, when]) })));
  for (const now of [0.3, 0.45, 0.97, 1.2, 1.95]) { ctx.currentTime = c.when0 + now; sch.tick(); }
  assert.deepEqual(fired.map(f => f[0]), [0.5, 1.0, 1.05, 2]);
  for (const [t, when] of fired) assert.ok(Math.abs(when - (c.when0 + t)) < 1e-9);
});

test('detectOnset finds the same attack through codec delay and pre-echo', () => {
  const sr = 44100;
  const make = (delay, preEcho) => {
    const n = sr * 2, x = new Float32Array(n);
    const on = Math.round((0.5 + delay) * sr);
    for (let i = 0; i < sr; i++) x[on + i] = Math.sin(2 * Math.PI * 698 * i / sr) * Math.exp(-i / (0.4 * sr)) * Math.min(1, i / 60) * 0.6;
    if (preEcho) for (let i = on - 1100; i < on; i++) x[i] += (Math.sin(i) * 0.01);
    for (let i = Math.round(0.6 * sr); i < n; i++) x[i] += 0.0005 * Math.sin(i * 0.37); // later static
    return x;
  };
  const ref = detectOnset([make(0, false)], sr);
  for (const [delay, pre] of [[0.0261, true], [0.0479, true], [0.0, true]]) {
    const got = detectOnset([make(delay, pre)], sr);
    assert.ok(Math.abs(got - ref - delay) < 0.001, `delay ${delay}: measured ${(got - ref).toFixed(4)}`);
  }
});

test('Scoring: graze once per hazard, hits, combo, rank thresholds', () => {
  const tm = new TempoMap({ bpm: 130 });
  const ch = compileChart([{ type: 'laser', at: [2, 0], x: 0.5, y: 0.5, angles: [90], width: 10, warn: 2, dur: 0.5 }], tm);
  const rect = arenaRect(390, 763), sk = new ScoreKeeper({ hazardCount: 1, beatSec: tm.spb(0) });
  const lx = rect.l + rect.w / 2, t = ch[0].tHit + 0.01;
  let ev = sk.step(ch, rect, lx + 5 + 7 + 10, 300, t, false); // inside graze band, outside core
  assert.equal(ev[0].kind, 'graze');
  ev = sk.step(ch, rect, lx + 5 + 7 + 10, 300, t + 0.01, false);
  assert.equal(ev.length, 0, 'same hazard grazes only once');
  ev = sk.step(ch, rect, lx, 300, t + 0.02, true);
  assert.ok(!ev.some(e => e.kind === 'hit'), 'dashing is invulnerable');
  ev = sk.step(ch, rect, lx, 300, t + 0.03, false);
  assert.equal(ev.at(-1).kind, 'hit');
  ev = sk.step(ch, rect, lx, 300, t + 0.04, false);
  assert.ok(!ev.some(e => e.kind === 'hit'), 'mercy invulnerability after a hit');
  assert.equal(rankFor(0.99, 0, true), 'S');
  assert.equal(rankFor(0.99, 1, true), 'A');
  assert.equal(rankFor(0.75, 2, true), 'B');
  assert.equal(rankFor(0.2, 3, true), 'C');
  assert.equal(rankFor(0.99, 0, false), 'F');
  assert.equal(SCORING.integrity, 4);
});

test('Scoring: just dash rewards dashing through an attack on its beat', () => {
  const tm = new TempoMap({ bpm: 130 });
  const ch = compileChart([{ type: 'laser', at: [2, 0], x: 0.5, y: 0.5, angles: [90], width: 10 }], tm);
  const rect = arenaRect(390, 763), x = rect.l + rect.w / 2;
  const sk = new ScoreKeeper({ hazardCount: 1, beatSec: tm.spb(0) });
  const hit = ch[0].tHit;
  assert.equal(sk.dash(ch, rect, x + 20, 300, hit + 0.05, hit + 0.05), null, 'no reward without contact');
  assert.equal(sk.dash(ch, rect, x, 300, hit + 0.05, hit + 0.05)?.kind, 'just');
  assert.equal(sk.dash(ch, rect, x, 300, hit - 0.11, hit + 0.01), null, 'one timing award per attack');

  const second = new ScoreKeeper({ hazardCount: 1, beatSec: tm.spb(0) });
  assert.equal(second.dash(ch, rect, x, 300, hit - 0.11, hit + 0.01)?.kind, 'good');
  assert.equal(second.dash(ch, rect, x, 300, hit + 0.3, hit + 0.3), null);
});

test('Conductor ignores stale or future output timestamps and uses the device latency fallback', async () => {
  const ctx = new FakeCtx();
  const c = new Conductor({ ctx, buffer: {}, leadInSec: 0.5, songSec: 10 });
  await c.play();
  ctx.currentTime += 1;
  ctx.getOutputTimestamp = () => ({ contextTime: ctx.currentTime - 0.04, performanceTime: performance.now() + 2000 });
  assert.ok(Math.abs(c.audibleContextTime() - (ctx.currentTime - 0.02)) < 1e-9);
  ctx.getOutputTimestamp = () => ({ contextTime: ctx.currentTime - 0.08, performanceTime: performance.now() });
  assert.ok(Math.abs(c.audibleContextTime() - (ctx.currentTime - 0.08)) < 0.002);
  ctx.getOutputTimestamp = () => ({ contextTime: ctx.currentTime - 0.18, performanceTime: performance.now() - 500 });
  assert.ok(Math.abs(c.audibleContextTime() - (ctx.currentTime - 0.02)) < 1e-9);
});
