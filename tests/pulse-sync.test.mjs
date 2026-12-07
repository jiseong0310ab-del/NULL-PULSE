import test from 'node:test';
import assert from 'node:assert/strict';
import { arenaRect, toPx } from '../src/chart/geometry.js';
import { compileChart } from '../src/chart/schema.js';
import { StageRun, SIM_STEP } from '../src/engine/stage.js';
import { TempoMap } from '../src/engine/tempo-map.js';
import { NODE_RADIUS, grade } from '../src/engine/pulse-sync.js';
import { bindControls, TAP } from '../src/engine/controls.js';
import { LESSONS, lessonPassed, aimError, calibrationOffset, calibrationSpread, trainingChart } from '../src/app/training.js';

const tempo = new TempoMap({ bpm: 120 });
const rect = arenaRect(390, 664);
const note = (id, type, beat, x, y, extra = {}) => ({ id, type, beat, x, y, at: tempo.beatToSec(beat), warnAt: tempo.beatToSec(beat - 2), ...extra });

function stage(rhythm, chart = [], feedback) {
  return new StageRun({ track: { tempo, chart, rhythm, clearAt: 8, endAt: 9 }, rect, from: 0, mode: 'stage', feedback });
}
/** Teleport-free scripted movement: steer the core to (x, y) px with the touch drag. */
function walkTo(run, x, y) {
  const p = run.player, dx = x - p.x, dy = y - p.y;
  run.release();
  run.drag(dx / 1.25, dy / 1.25);
}
function until(run, t, each) { while (run.t < t - 1e-9) { each?.(run); run.step(); } }

test('grade windows: PERFECT ±45, GREAT ±85, GOOD ±130 ms', () => {
  assert.deepEqual([0, 0.045, -0.046, 0.085, 0.086, -0.13, 0.131].map(grade),
    ['PERFECT', 'PERFECT', 'GREAT', 'GREAT', 'GOOD', 'GOOD', 'MISS']);
});

test('entering on the onset is PERFECT; waiting inside the node is HELD (GOOD, early), not MISS', () => {
  const onBeat = stage([note('a', 'node', 2, 0.7, 0.5)]);
  const [cx, cy] = toPx(rect, 0.7, 0.5);
  // stand left of the node, then step in so the edge is crossed on the onset
  until(onBeat, 0.9, r => walkTo(r, cx - NODE_RADIUS - 30, cy));
  until(onBeat, 1.2, r => { if (r.t >= 1 - 30 / 580 - 0.02) walkTo(r, cx, cy); });
  const e = onBeat.rhythm.events.get('a');
  assert.ok(['PERFECT', 'GREAT'].includes(e.rating), e.rating + ' ' + e.errorMs);

  const camper = stage([note('a', 'node', 2, 0.7, 0.5)]);
  until(camper, 1.3, r => walkTo(r, cx, cy));
  const held = camper.rhythm.events.get('a');
  assert.equal(held.rating, 'GOOD');
  assert.equal(held.reason, 'HELD');
  assert.equal(camper.rhythm.early, 1);
});

test('a missed SIGNAL CHAIN link does not break the links after it', () => {
  const links = [note('a', 'chain', 2, 0.3, 0.5, { next: 'b' }), note('b', 'chain', 3, 0.5, 0.5, { previous: 'a', next: 'c' }),
    note('c', 'chain', 4, 0.7, 0.5, { previous: 'b' })];
  const run = stage(links);
  const target = id => toPx(rect, ...[links.find(l => l.id === id)].map(l => [l.x, l.y])[0]);
  // ignore a, then walk into b and c on their onsets
  until(run, 1.25, r => walkTo(r, r.player.x, rect.t + rect.h * 0.75));
  for (const id of ['b', 'c']) {
    const n = links.find(l => l.id === id), [x, y] = target(id);
    until(run, n.at - 0.25, r => walkTo(r, x, y + 40));
    until(run, n.at + 0.2, r => walkTo(r, x, y));
  }
  const ev = id => run.rhythm.events.get(id);
  assert.equal(ev('a').rating, 'MISS');
  assert.notEqual(ev('b').rating, 'MISS');
  assert.equal(ev('b').link, false, 'b follows a miss: no link');
  assert.equal(ev('c').link, true, 'c follows b: a link');
  assert.equal(run.rhythm.links, 1);
});

function phaseStage(feedback) {
  const [beam] = compileChart([{ type: 'laser', at: [1, 8], x: 0.5, y: 0.5, angles: [0], width: 10, warn: 2, dur: 0.5 }], tempo);
  const run = stage([note('p', 'phase', 2, 0.5, 0.5, { attackId: beam.id, angle: 0 })], [beam], feedback);
  const [, by] = toPx(rect, 0.5, 0.5);
  until(run, 0.8, r => walkTo(r, rect.l + rect.w / 2, by + 24));
  return { run, beam };
}

test('PHASE BREAK: an early dash inside the window that crosses before the beam fires still counts', () => {
  const { run } = phaseStage();
  until(run, 0.92);
  assert.equal(run.dash(0, -1, 0.92), true);
  until(run, 1.3);
  const e = run.rhythm.events.get('p');
  assert.equal(e.rating, 'GREAT');
  assert.ok(Math.abs(e.errorMs + 80) < 1);
  assert.equal(run.result, null);
  assert.equal(run.keeper.hits, 0);
});

test('PHASE BREAK: dashing away from the beam is a MISS (CROSS BEAM)', () => {
  const { run } = phaseStage();
  until(run, 1);
  run.dash(0, 1, 1);
  until(run, 1.4);
  assert.equal(run.rhythm.events.get('p').reason, 'CROSS BEAM');
});

test('a dash refused by the cooldown is answered once with a denied event', () => {
  const events = [];
  const run = stage([], [], e => events.push(e.kind));
  until(run, 0.5);
  assert.equal(run.dash(1, 0, 0.5), true);
  assert.equal(run.dash(1, 0, 0.52), false);
  assert.equal(run.dash(1, 0, 0.55), false);
  assert.deepEqual(events.filter(k => k === 'denied').length, 1);
  assert.equal(run.dash(1, 0, 0.5 + tempo.spb(0) + SIM_STEP), true, 'ready again after one beat');
});

// ------------------------------------------------------------------ controls (fake canvas)
class FakeCanvas extends EventTarget {
  constructor() { super(); this.captured = new Set(); }
  setPointerCapture(id) { this.captured.add(id); }
  hasPointerCapture(id) { return this.captured.has(id); }
  releasePointerCapture(id) { this.captured.delete(id); }
  getBoundingClientRect() { return { left: 10, top: 20 }; }
}
function pointer(canvas, type, props) {
  const e = new Event(type, { cancelable: true });
  for (const [k, v] of Object.entries({ pointerId: 1, isPrimary: true, button: 0, pointerType: 'touch', ...props })) {
    Object.defineProperty(e, k, { value: v });
  }
  canvas.dispatchEvent(e);
}
function controls() {
  const canvas = new FakeCanvas(), log = [];
  bindControls(canvas, { ready: () => true, drag: (x, y) => log.push(['drag', x, y]),
    dash: (x, y, t) => log.push(['flick', x, y, t]), dashTo: (x, y, t) => log.push(['tap', x, y, t]), release: () => {} });
  return { canvas, log };
}

test('double tap aims at the second contact (local coordinates, event time)', () => {
  const { canvas, log } = controls();
  pointer(canvas, 'pointerdown', { clientX: 300, clientY: 120, timeStamp: 1000 });
  pointer(canvas, 'pointerup', { clientX: 300, clientY: 121, timeStamp: 1060 });
  pointer(canvas, 'pointerdown', { clientX: 304, clientY: 118, timeStamp: 1180 });
  assert.deepEqual(log.find(l => l[0] === 'tap'), ['tap', 294, 98, 1180]);
});

test('double tap is rejected when too slow or too far apart', () => {
  for (const [gap, dx] of [[TAP.gapMs + 30, 0], [100, TAP.radius + 10]]) {
    const { canvas, log } = controls();
    pointer(canvas, 'pointerdown', { clientX: 100, clientY: 100, timeStamp: 0 });
    pointer(canvas, 'pointerup', { clientX: 100, clientY: 100, timeStamp: 50 });
    pointer(canvas, 'pointerdown', { clientX: 100 + dx, clientY: 100, timeStamp: 50 + gap });
    assert.equal(log.filter(l => l[0] === 'tap').length, 0);
  }
});

test('a second finger can double tap while the first keeps dragging', () => {
  const { canvas, log } = controls();
  pointer(canvas, 'pointerdown', { clientX: 50, clientY: 400, timeStamp: 0 });
  pointer(canvas, 'pointermove', { clientX: 58, clientY: 396, timeStamp: 16 });
  for (const t of [40, 140]) {
    pointer(canvas, 'pointerdown', { pointerId: 2, isPrimary: false, clientX: 250, clientY: 90, timeStamp: t });
    pointer(canvas, 'pointerup', { pointerId: 2, isPrimary: false, clientX: 250, clientY: 90, timeStamp: t + 50 });
  }
  pointer(canvas, 'pointermove', { clientX: 62, clientY: 394, timeStamp: 210 });
  assert.deepEqual(log.find(l => l[0] === 'tap'), ['tap', 240, 70, 140]);
  assert.ok(log.filter(l => l[0] === 'drag').length >= 2, 'the drag continues');
});

test('a fast straight swipe flicks in its own direction; a slow drag never does', () => {
  const fast = controls();
  pointer(fast.canvas, 'pointerdown', { clientX: 100, clientY: 300, timeStamp: 0 });
  pointer(fast.canvas, 'pointermove', { clientX: 130, clientY: 270, timeStamp: 16 });
  pointer(fast.canvas, 'pointermove', { clientX: 160, clientY: 240, timeStamp: 32 });
  const flick = fast.log.find(l => l[0] === 'flick');
  assert.ok(flick && flick[1] > 0 && flick[2] < 0 && Math.abs(flick[1] + flick[2]) < 1e-9, 'up-right at 45°');
  const slow = controls();
  pointer(slow.canvas, 'pointerdown', { clientX: 100, clientY: 300, timeStamp: 0 });
  for (let i = 1; i <= 20; i++) pointer(slow.canvas, 'pointermove', { clientX: 100 + i * 4, clientY: 300, timeStamp: i * 16 });
  assert.equal(slow.log.filter(l => l[0] === 'flick').length, 0);
});

// ------------------------------------------------------------------ tutorial and calibration
test('lessons pass only on the real action', () => {
  const idx = id => LESSONS.findIndex(l => l.id === id);
  assert.equal(lessonPassed(idx('drag'), { reached: false, dashes: [] }), false);
  assert.equal(lessonPassed(idx('drag'), { reached: true, dashes: [] }), true);
  assert.equal(lessonPassed(idx('aim'), { dashes: [{ via: 'flick', aim: 3 }] }), false, 'a flick is not a double tap');
  assert.equal(lessonPassed(idx('aim'), { dashes: [{ via: 'tap', aim: 70 }] }), false, 'wrong direction');
  assert.equal(lessonPassed(idx('aim'), { dashes: [{ via: 'tap', aim: 12 }] }), true);
  assert.equal(lessonPassed(idx('flick'), { dashes: [{ via: 'flick', aim: 25 }] }), true);
  assert.equal(lessonPassed(idx('chain'), { dashes: [], rhythm: { links: 0, events: new Map() } }), false);
  assert.equal(lessonPassed(idx('chain'), { dashes: [], rhythm: { links: 1, events: new Map() } }), true);
  const p = { x: rect.l + rect.w / 2, y: rect.t + rect.h / 2 };
  assert.ok(aimError({ x: 1, y: 0.5 }, rect, p, 1, 0) < 1e-6);
  assert.ok(Math.abs(aimError({ x: 1, y: 0.5 }, rect, p, 0, -1) - 90) < 1e-6);
  for (let i = 0; i < LESSONS.length; i++) {
    const c = trainingChart({ tempo }, i);
    assert.ok(c.section.end > 0);
    for (const n of c.rhythm) assert.ok(n.at < c.section.end, `${LESSONS[i].id}: notes fit the lesson loop`);
  }
});

test('calibration recommends minus the measured latency, independent of the current setting', () => {
  // The judge clock already includes the current offset, so taps read (offset + latency).
  for (const current of [-40, 0, 60]) {
    const taps = [28, 35, 31, 33, 30].map(v => v + current);
    assert.equal(calibrationOffset(taps, current), -30);
  }
  assert.equal(calibrationOffset([10, 12, 14], 0), null, 'needs four taps');
  assert.ok(calibrationSpread([0, 100, -100, 0]) > 45, 'a scattered set is flagged');
});

test('lift-only flick preserves its angle and cannot become the first tap of a double', () => {
  const {canvas,log} = controls();
  pointer(canvas,'pointerdown',{clientX:40,clientY:80,timeStamp:0});
  pointer(canvas,'pointerup',{clientX:76,clientY:53,timeStamp:28});
  pointer(canvas,'pointerdown',{clientX:76,clientY:53,timeStamp:110});
  assert.deepEqual(log.filter(e=>['flick','tap'].includes(e[0])),[['flick',36,-27,28]]);
});

test('a delayed event keeps its musical judgement and its full physical dash', () => {
  const {run} = phaseStage();
  until(run,1.04);
  const start = run.t;
  run.dash(0,-1,1);
  assert.equal(run.player.dashAt,start);
  assert.ok(Math.abs(run.player.dashUntil - start - .16) < 1e-9);
  until(run,1.3);
  assert.equal(run.rhythm.events.get('p').errorMs,0);
});

test('reversing a drag discards the old pending movement on that axis', () => {
  const run=stage([]);
  run.drag(50,0); run.step();
  run.drag(-5,0);
  assert.ok(run.player.tx < run.player.x);
});

test('HOLD NODE: completing sustain awards +0.25 bonus and keeps accuracy <= 1.0 (1,000,000 S reachable)', async () => {
  const { HOLD_RADIUS } = await import('../src/engine/pulse-sync.js');
  const { perform } = await import('../src/engine/autopilot.js');
  const [beam] = compileChart([{ type: 'laser', at: [3, 0], x: 0.5, y: 0.5, angles: [0], width: 10, warn: 2, dur: 0.5 }], tempo);
  const notes = [
    note('h1', 'hold', 2, 0.35, 0.5, { len: 2, endAt: tempo.beatToSec(4), midi: 74 }),
    note('n1', 'node', 5, 0.65, 0.5, { midi: 77 }),
    note('p1', 'phase', 8, 0.5, 0.5, { attackId: beam.id, angle: 0 }),
  ];
  const run = perform({ tempo, chart: [beam], rhythm: notes, clearAt: 5.2, endAt: 5.5 }, rect);
  assert.equal(run.result.cleared, true);
  assert.equal(run.result.hits, 0);
  assert.equal(run.rhythm.events.get('h1').rating, 'PERFECT');
  assert.equal(run.rhythm.holdEvents.get('h1').rating, 'HOLD');
  assert.equal(run.rhythm.holds, 1);
  assert.equal(run.rhythm.holdTotal, 1);
  assert.equal(run.rhythm.accuracy, 1);
  assert.equal(run.rhythm.liveAccuracy, 1);
  assert.equal(run.result.score, 1000000);
  assert.equal(run.result.rank, 'S');
  assert.ok(HOLD_RADIUS > NODE_RADIUS);
});

test('HOLD NODE: early release emits RELEASE, preserves entry rating & combo, and omits sustain bonus', () => {
  const events = [];
  const h = note('h1', 'hold', 2, 0.7, 0.5, { len: 3, endAt: tempo.beatToSec(5), midi: 74 });
  const run = stage([h], [], e => events.push(e));
  const [cx, cy] = toPx(rect, 0.7, 0.5);
  // stand outside, enter right on onset (t = 1.0s)
  until(run, 0.9, r => walkTo(r, cx - NODE_RADIUS - 30, cy));
  until(run, 1.12, r => { if (r.t >= 1 - 30 / 580 - 0.02) walkTo(r, cx, cy); });
  assert.ok(run.rhythm.activeHolds.has('h1'), 'hold should be active after entry');
  assert.equal(run.rhythm.visible(1.12).some(n => n.id === 'h1' && n.holding), true, 'active hold visible');
  const entryCombo = run.rhythm.combo;
  assert.equal(entryCombo, 1);
  // walk far outside HOLD_RADIUS well before endAt (2.5s)
  until(run, 1.5, r => walkTo(r, cx - 90, cy));
  const rel = run.rhythm.holdEvents.get('h1');
  assert.equal(rel?.rating, 'RELEASE');
  assert.equal(run.rhythm.holds, 0);
  assert.equal(run.rhythm.releases, 1);
  assert.equal(run.rhythm.combo, entryCombo, 'early release keeps combo intact');
  assert.notEqual(run.rhythm.events.get('h1').rating, 'MISS', 'entry judgement stays intact');
  assert.ok(run.rhythm.accuracy < 1 && run.rhythm.accuracy > 0.6, `expected partial accuracy, got ${run.rhythm.accuracy}`);
  assert.equal(run.rhythm.liveAccuracy, run.rhythm.accuracy);
  assert.ok(events.some(e => e.rating === 'RELEASE'));
});

test('Lesson 7 (HOLD NODE) passes only after completing a hold and fits the lesson loop', () => {
  const idx = LESSONS.findIndex(l => l.id === 'hold');
  assert.ok(idx >= 0, 'hold lesson registered');
  assert.equal(lessonPassed(idx, { dashes: [], rhythm: { holds: 0, events: new Map() } }), false);
  assert.equal(lessonPassed(idx, { dashes: [], rhythm: { holds: 1, events: new Map() } }), true);
  const c = trainingChart({ tempo }, idx);
  assert.ok(c.rhythm.length >= 2 && c.rhythm.every(n => n.type === 'hold' && n.endAt < c.section.end));
});
