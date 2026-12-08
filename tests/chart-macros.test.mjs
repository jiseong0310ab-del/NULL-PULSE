// E3 CHART MACROS (docs/ENGINE_EXTENSIONS.md §E3): pure authoring-time transforms. They never touch
// their input, their output is an ordinary event array (compileChart / validator / reference player
// see no difference), every produced event keeps its cue and records where it came from.
import test from 'node:test';
import assert from 'node:assert/strict';
import { recall, mirror, reverse, delay, rotateGroup, tag, plain } from '../src/chart/macros.js';
import { compileChart } from '../src/chart/schema.js';
import { checkSync } from '../src/chart/validate.js';
import { TempoMap } from '../src/engine/tempo-map.js';

const SRC = Object.freeze([
  { at: [9, 0], type: 'laser', cue: 'kick', x: 0.3, y: 0.5, angles: [30], sweep: 20, warn: 2, dur: 0.5, slide: { dx: 0.1, dy: -0.05 } },
  { at: [9, 8], type: 'block', cue: 'snare', x: 0.2, y: 0.7, size: 0.18, warn: 2, dur: 1, move: { dx: 0.05, dy: 0 } },
  { at: [10, 4], type: 'ring', cue: 'arp', x: 0.5, y: 0.5, gap: 45, half: 30, warn: 2, dur: 2 },
  { at: [10, 12], type: 'gate', cue: 'bass', axis: 'x', y: 0.6, x: 0.5, gap: 0.3, gapEnd: 0.6, open: 0.3, width: 18, warn: 2, dur: 1 },
  { at: [11, 0], type: 'orb', cue: 'impact', x: 0.5, y: 0.5, angle: 30, turn: 90, r0: 0.4, r1: 0.12, radius: 9, warn: 2, dur: 2 },
  { at: [12, 0], type: 'text', text: 'ROOM' },
]);
const frozen = () => structuredClone(SRC);

test('macros never mutate their input and mark every copy with its origin', () => {
  const input = frozen(), before = JSON.stringify(input);
  const outs = [
    recall(input, { from: [9, 0], to: [13, 0], shift: [8, 0] }),
    mirror(input, { axis: 'x' }), mirror(input, { axis: 'y' }),
    reverse(input, { pivot: [11, 0] }), delay(input, { beats: 2 }),
    rotateGroup(input, { deg: 90 }),
  ];
  assert.equal(JSON.stringify(input), before);
  for (const out of outs) {
    assert.ok(out.length > 0);
    for (const e of out) assert.ok(e.origin && Number.isInteger(e.origin.sourceIndex), JSON.stringify(e));
    for (const e of out) assert.equal(e.cue, input[e.origin.sourceIndex].cue, 'cue survives the macro');
  }
});

test('recall copies a window, shifts it and lets a transform change or drop a memory', () => {
  const out = recall(frozen(), { from: [9, 0], to: [10, 8], shift: [8, 0] });
  assert.deepEqual(out.map(e => e.at), [[17, 0], [17, 8], [18, 4]]);
  assert.deepEqual(out.map(e => e.origin.from), [[9, 0], [9, 8], [10, 4]]);
  const changed = recall(frozen(), {
    from: [9, 0], to: [13, 0], shift: [8, 2],
    transform: (c, e) => (e.type === 'block' ? null : e.type === 'ring' ? { ...c, gap: -45 } : undefined),
  });
  assert.equal(changed.length, SRC.length - 1, 'the dropped block does not come back');
  assert.equal(changed.find(e => e.type === 'ring').gap, -45);
  assert.deepEqual(changed[0].at, [17, 2]);
  assert.throws(() => recall(frozen(), { from: [9, 0], to: [10, 0], shift: 8 }), /shift/);
});

test('mirror ∘ mirror and reverse ∘ reverse are the identity; mirror flips geometry, not time', () => {
  for (const axis of ['x', 'y']) assert.deepEqual(plain(mirror(plain(mirror(frozen(), { axis })), { axis })), frozen());
  assert.deepEqual(plain(reverse(plain(reverse(frozen(), { pivot: [11, 0] })), { pivot: [11, 0] })), frozen());
  const m = mirror(frozen(), { axis: 'x' });
  assert.deepEqual(m.map(e => e.at), SRC.map(e => e.at));
  assert.equal(m[0].x, 0.7); assert.deepEqual(m[0].angles, [150]); assert.equal(m[0].sweep, -20);
  assert.deepEqual(m[0].slide, { dx: -0.1, dy: -0.05 });
  assert.deepEqual(m[1].move, { dx: -0.05, dy: 0 });
  assert.equal(m[2].gap, 135);
  assert.equal(m[3].gap, 0.7, 'a horizontal gate mirrored left/right moves its opening');
  assert.equal(m[4].angle, 150); assert.equal(m[4].turn, -90);
  const v = mirror(frozen(), { axis: 'y' });
  assert.equal(v[3].gap, 0.3, 'a horizontal gate mirrored top/bottom keeps its opening along x');
  assert.equal(v[3].y, 0.4);
  assert.throws(() => mirror(frozen(), { axis: 'z' }), /axis/);
});

test('reverse is a time palindrome around the pivot; telegraphs stay before their attacks', () => {
  const r = reverse(frozen(), { pivot: [11, 0] });
  assert.deepEqual(r.map(e => e.at), [[13, 0], [12, 8], [11, 12], [11, 4], [11, 0], [10, 0]]);
  for (const e of r) assert.equal(e.warn, SRC[e.origin.sourceIndex].warn);
  assert.deepEqual(r[0].angles, [50], 'the laser ends where it started its sweep');
  assert.equal(r[0].sweep, -20);
  assert.deepEqual([r[3].gap, r[3].gapEnd], [0.6, 0.3]);
  assert.deepEqual([r[4].angle, r[4].turn, r[4].r0, r[4].r1], [120, -90, 0.12, 0.4]);
});

test('delay and reverse follow the meter when given a tempo map (E1: a 2/4 bar)', () => {
  const tm = new TempoMap({ bpm: 136, meters: [{ bar: 36, beats: 2 }, { bar: 37, beats: 4 }] });
  const e = [{ at: [35, 12], type: 'laser', cue: 'kick', x: 0.5, y: 0.5, warn: 2, dur: 0.5 }];
  assert.deepEqual(delay(e, { beats: 4 })[0].at, [36, 12], 'without a tempo map: 16 steps per bar');
  assert.deepEqual(delay(e, { beats: 4, tempo: tm })[0].at, [37, 4], 'bar 36 has only 8 steps');
  assert.deepEqual(delay(e, { beats: 1, tempo: tm })[0].at, [36, 0]);
  assert.deepEqual(delay(e, { beats: 0.5, tempo: tm })[0].at, [35, 14]);
  const r = reverse(e, { pivot: [36, 4], tempo: tm });
  assert.deepEqual(r[0].at, [37, 4], 'step 556 mirrored about 564 = step 572 = bar 37 step 4 (2/4 bar in between)');
  assert.deepEqual(reverse(r, { pivot: [36, 4], tempo: tm }).map(x => x.at), [[35, 12]]);
  assert.throws(() => delay(e, { beats: 0 }), /beats/);
  assert.equal(delay(e, { beats: 1, mark: 'echo' })[0].mark, 'echo');
});

test('rotateGroup turns positions, angles and motion; gates only by quarter turns', () => {
  const r = rotateGroup(frozen(), { center: [0.5, 0.5], deg: 90 });
  assert.deepEqual([r[0].x, r[0].y], [0.5, 0.3]);
  assert.deepEqual(r[0].angles, [120]);
  assert.deepEqual(r[0].slide, { dx: 0.05, dy: 0.1 });
  assert.equal(r[3].axis, 'y');
  const full = rotateGroup(rotateGroup(frozen(), { deg: 180 }), { deg: 180 });
  assert.deepEqual(plain(full).map(e => [e.x, e.y, e.gap ?? null]), SRC.map(e => [e.x, e.y, e.gap ?? null]));
  assert.throws(() => rotateGroup(frozen(), { deg: 45 }), /gates/);
  assert.doesNotThrow(() => rotateGroup(frozen().filter(e => e.type !== 'gate'), { deg: 45 }));
});

test('macro output is an ordinary chart: it compiles and its cues are checked at the new positions', () => {
  const tm = new TempoMap({ bpm: 136 });
  const hazards = frozen().filter(e => e.type !== 'text');
  const recalled = recall(hazards, { from: [9, 0], to: [13, 0], shift: [8, 0] });
  const chart = compileChart(tag([...hazards, ...recalled], { memory: 'room' }), tm);
  assert.equal(chart.length, hazards.length * 2);
  assert.ok(chart.every(e => e.memory === 'room'));
  const pos = (bar, step) => (bar - 1) * 16 + step;
  const score = {
    drums: { kick: [{ pos: pos(9, 0) }, { pos: pos(17, 0) }], snare: [{ pos: pos(9, 8) }] },
    arp: [{ pos: pos(10, 4) }, { pos: pos(18, 4) }], bass: [{ pos: pos(10, 12) }, { pos: pos(18, 12) }],
    fx: { impacts: [{ pos: pos(11, 0) }, { pos: pos(19, 0) }] },
  };
  const issues = checkSync(chart, score);
  assert.equal(issues.length, 1, issues.join('\n'));
  assert.match(String(issues[0]), /snare/, 'the recalled snare at bar 17 has no snare under it, and the validator says so');
});
