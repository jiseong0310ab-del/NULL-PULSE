#!/usr/bin/env node
// Builds tests/golden/rebirth-judge-v1.json (card RB1-03): 200+ judge vectors.
// Expected results come from small closed-form oracles written straight from C_GAMEPLAY.md §4,
// never from running the judge, so the file can catch a judge that drifts from the spec.
//   node tools/rebirth/build-golden.mjs          write the file
//   node tools/rebirth/build-golden.mjs --check  exit 1 if the file on disk is stale
import { readFileSync, writeFileSync } from 'node:fs';

const OUT = new URL('../../tests/golden/rebirth-judge-v1.json', import.meta.url);
const A = 16 / 9, R = 0.09, P = 45, G = 90, GD = 135, SP = 90, SG = 135, LEN = 120;
const T0 = 1000;
const cases = [];
const chart = (notes, difficulty = 'master') => ({ schema: 'np-chart-3', difficulty, playfield: { aspect: '16:9', stance: 'H' }, notes });
const grade = dt => { const a = Math.abs(dt); return a <= P ? 'PERFECT' : a <= G ? 'GREAT' : a <= GD ? 'GOOD' : 'MISS'; };
// expect rows: [id, part, index, grade, at|null]  (null = time not checked)
const add = (name, notes, events, expect, tags = []) => cases.push({ name, tags, chart: chart(notes), events, expect });
const down = (id, t, x, y) => ({ id, phase: 'down', t, x, y });
const up = (id, t, x, y) => ({ id, phase: 'up', t, x, y });
const move = (id, t, x, y) => ({ id, phase: 'move', t, x, y });

// 1. TAP timing sweep, -200 … +200 ms in 5 ms steps (81). Earlier than GOOD: the touch is ignored.
for (let d = -200; d <= 200; d += 5) {
  const g = grade(d), hit = Math.abs(d) <= GD;
  add(`tap timing ${d >= 0 ? '+' : ''}${d}`, [{ id: 1, type: 'tap', t: T0, x: 0.5, y: 0.5, hand: 'R' }],
    [down(1, T0 + d, 0.5, 0.5), up(1, T0 + d + 60, 0.5, 0.5)],
    [[1, 'head', 0, hit ? g : 'MISS', hit ? T0 + d : T0 + GD]], ['tap', 'timing']);
}
// 2. TAP position sweep: distance in play heights, never exactly on the edge (31).
for (let k = 0; k <= 30; k++) {
  const h = 0.0025 + 0.005 * k, hit = h <= R;
  add(`tap distance ${h.toFixed(4)}h`, [{ id: 1, type: 'tap', t: T0, x: 0.5, y: 0.5, hand: 'R' }],
    [down(1, T0, 0.5 + h / A, 0.5), up(1, T0 + 60, 0.5 + h / A, 0.5)],
    [[1, 'head', 0, hit ? 'PERFECT' : 'MISS', hit ? T0 : T0 + GD]], ['tap', 'position']);
}
// 3. HOLD release sweep: release from end-300 to end+50 in 10 ms steps (36). Lenient tail (end-120).
const HE = T0 + 1000;
for (let r = HE - 300; r <= HE + 50; r += 10) {
  const ok = r >= HE - LEN;
  add(`hold release ${r - HE}`, [{ id: 1, type: 'hold', t: T0, end: HE, x: 0.3, y: 0.5, hand: 'L' }],
    [down(1, T0, 0.3, 0.5), up(1, r, 0.3, 0.5)],
    [[1, 'head', 0, 'PERFECT', T0], [1, 'tail', 0, ok ? 'PERFECT' : 'MISS', ok ? Math.min(r, HE) : r]], ['hold', 'release']);
}
// 4. STREAM presence sweeps (41 + 41): a brief touch [d, d+20] and a resting finger from d on.
//    The finger never moves, so the second point (0.178 h away) is always missed.
const SPT = (id, t) => ({ id, type: 'stream', t, points: [[0.7, 0.5, t], [0.8, 0.5, t + 400]], hand: 'R' });
const streamOracle = (a, b) => {   // presence interval [a,b] relative to the point time
  if (b >= -SP && a <= SP) return ['PERFECT', Math.max(a, -SP)];
  if (b >= -SG && a < -SP) return ['GOOD', SP];                 // early only: resolved at +90
  if (a > SP && a <= SG) return ['GOOD', a];
  return ['MISS', SG];
};
for (const brief of [true, false]) for (let d = -200; d <= 200; d += 10) {
  const b = brief ? d + 20 : d + 5000;
  const [g, at] = streamOracle(d, b);
  add(`stream ${brief ? 'brief' : 'resting'} ${d}`, [SPT(1, T0)],
    [down(1, T0 + d, 0.7, 0.5), up(1, T0 + b, 0.7, 0.5)],
    [[1, 'point', 0, g, T0 + at], [1, 'point', 1, 'MISS', T0 + 400 + SG]], ['stream', brief ? 'brief' : 'resting']);
}
// 5. TRACE coverage sweep: follow the cursor (16 ms steps) and lift after a share f of the
//    scored span [start, end-120]; never exactly on a grade edge (21).
const path = [[0.2, 0.3, T0], [0.3, 0.7, T0 + 1000]];
const cur = t => { const u = Math.min(1, Math.max(0, (t - T0) / 1000)); return [0.2 + 0.1 * u, 0.3 + 0.4 * u]; };
for (let k = 0; k <= 20; k++) {
  const f = k === 20 ? 1 : 0.025 + 0.05 * k, lift = k === 20 ? T0 + 1200 : T0 + f * 880;
  const ev = [down(1, T0, 0.2, 0.3)];
  for (let t = T0 + 16; t < lift && t <= T0 + 1000; t += 16) { const [x, y] = cur(t); ev.push(move(1, t, x, y)); }
  ev.push(up(1, lift, ...cur(lift)));
  const g = f >= 0.9 ? 'PERFECT' : f >= 0.75 ? 'GREAT' : f >= 0.5 ? 'GOOD' : 'MISS';
  add(`trace coverage ${f.toFixed(3)}`, [{ id: 1, type: 'trace', t: T0, path, hand: 'L' }], ev,
    [[1, 'head', 0, 'PERFECT', T0], [1, 'body', 0, g, null]], ['trace', 'coverage']);
}

// 6. Hand-written rules (C §4.3–§4.6).
add('priority: earliest open note first', [
  { id: 1, type: 'tap', t: 1000, x: 0.50, y: 0.5, hand: 'R' }, { id: 2, type: 'tap', t: 1060, x: 0.52, y: 0.5, hand: 'R' }],
  [down(1, 1040, 0.52, 0.5), up(1, 1050, 0.52, 0.5), down(2, 1070, 0.52, 0.5), up(2, 1080, 0.52, 0.5)],
  [[1, 'head', 0, 'PERFECT', 1040], [2, 'head', 0, 'PERFECT', 1070]], ['priority']);
add('priority: same time, nearest note', [
  { id: 1, type: 'tap', t: 1000, x: 0.45, y: 0.5, hand: 'L' }, { id: 2, type: 'tap', t: 1000, x: 0.55, y: 0.5, hand: 'R' }],
  [down(1, 1000, 0.53, 0.5), up(1, 1010, 0.53, 0.5)],
  [[1, 'head', 0, 'MISS', 1135], [2, 'head', 0, 'PERFECT', 1000]], ['priority']);
add('priority: same time and distance, lowest id', [
  { id: 2, type: 'tap', t: 1000, x: 0.5, y: 0.4375, hand: 'R' }, { id: 1, type: 'tap', t: 1000, x: 0.5, y: 0.5625, hand: 'R' }],
  [down(1, 1000, 0.5, 0.5), up(1, 1010, 0.5, 0.5)],
  [[1, 'head', 0, 'PERFECT', 1000], [2, 'head', 0, 'MISS', 1135]], ['priority']);
add('early touch is ignored, the note stays open', [{ id: 1, type: 'tap', t: 1000, x: 0.5, y: 0.5, hand: 'R' }],
  [down(1, 850, 0.5, 0.5), up(1, 860, 0.5, 0.5), down(2, 1000, 0.5, 0.5), up(2, 1010, 0.5, 0.5)],
  [[1, 'head', 0, 'PERFECT', 1000]], ['early']);
add('no note lock: a later note can be hit first', [
  { id: 1, type: 'tap', t: 1000, x: 0.2, y: 0.5, hand: 'L' }, { id: 2, type: 'tap', t: 1050, x: 0.8, y: 0.5, hand: 'R' }],
  [down(1, 1050, 0.8, 0.5), up(1, 1060, 0.8, 0.5)],
  [[1, 'head', 0, 'MISS', 1135], [2, 'head', 0, 'PERFECT', 1050]], ['lock']);
add('one touch takes one note', [
  { id: 1, type: 'tap', t: 1000, x: 0.5, y: 0.5, hand: 'L' }, { id: 2, type: 'tap', t: 1000, x: 0.5, y: 0.5, hand: 'R' }],
  [down(1, 1000, 0.5, 0.5), up(1, 1010, 0.5, 0.5)],
  [[1, 'head', 0, 'PERFECT', 1000], [2, 'head', 0, 'MISS', 1135]], ['consume']);
add('chord: two thumbs together', [
  { id: 1, type: 'tap', t: 1000, x: 0.2, y: 0.5, hand: 'L' }, { id: 2, type: 'tap', t: 1000, x: 0.8, y: 0.5, hand: 'R' },
  { id: 3, type: 'chord', t: 1000, members: [1, 2] }],
  [down(1, 990, 0.2, 0.5), down(2, 1020, 0.8, 0.5), up(1, 1050, 0.2, 0.5), up(2, 1060, 0.8, 0.5)],
  [[1, 'head', 0, 'PERFECT', 990], [2, 'head', 0, 'PERFECT', 1020]], ['chord']);
add('hold: sliding out of 1.5 r lets go', [{ id: 1, type: 'hold', t: 1000, end: 2000, x: 0.3, y: 0.5, hand: 'L' }],
  [down(1, 1000, 0.3, 0.5), move(1, 1200, 0.3 + 0.10 / A, 0.5), move(1, 1400, 0.3 + 0.16 / A, 0.5), up(1, 2100, 0.3, 0.5)],
  [[1, 'head', 0, 'PERFECT', 1000], [1, 'tail', 0, 'MISS', 1400]], ['hold']);
add('hold: head after the end closes at once', [{ id: 1, type: 'hold', t: 1000, end: 1100, x: 0.3, y: 0.5, hand: 'L' }],
  [down(1, 1130, 0.3, 0.5), up(1, 1200, 0.3, 0.5)],
  [[1, 'head', 0, 'GOOD', 1130], [1, 'tail', 0, 'PERFECT', 1130]], ['hold']);
add('hold: missed head misses the tail', [{ id: 1, type: 'hold', t: 1000, end: 2000, x: 0.3, y: 0.5, hand: 'L' }],
  [], [[1, 'head', 0, 'MISS', 1135], [1, 'tail', 0, 'MISS', 1135]], ['hold']);
add('hold: a cancelled touch counts as a release', [{ id: 1, type: 'hold', t: 1000, end: 2000, x: 0.3, y: 0.5, hand: 'L' }],
  [down(1, 1000, 0.3, 0.5), { id: 1, phase: 'cancel', t: 1500, x: 0.3, y: 0.5 }],
  [[1, 'head', 0, 'PERFECT', 1000], [1, 'tail', 0, 'MISS', 1500]], ['hold', 'cancel']);
add('trace: missed head misses the body', [{ id: 1, type: 'trace', t: 1000, path, hand: 'L' }],
  [], [[1, 'head', 0, 'MISS', 1135], [1, 'body', 0, 'MISS', 1135]], ['trace']);
add('trace: judged ticks', [{ id: 1, type: 'trace', t: T0, path, ticks: [1500], hand: 'L' }],
  (() => { const e = [down(1, T0, 0.2, 0.3)]; for (let t = T0 + 16; t <= T0 + 1000; t += 16) e.push(move(1, t, ...cur(t))); e.push(up(1, T0 + 1100, ...cur(T0 + 1100))); return e; })(),
  [[1, 'head', 0, 'PERFECT', T0], [1, 'tick', 0, 'PERFECT', null], [1, 'body', 0, 'PERFECT', null]], ['trace', 'ticks'],
);
cases.at(-1).settings = { traceTicks: 'judged' };
add('stream: a finger already holding a HOLD collects the point', [
  { id: 1, type: 'hold', t: 1000, end: 2000, x: 0.3, y: 0.5, hand: 'L' },
  { id: 2, type: 'stream', t: 1500, points: [[0.3, 0.5, 1500], [0.3, 0.6, 1700]], hand: 'L' }],
  [down(1, 1000, 0.3, 0.5), move(1, 1650, 0.3, 0.6), up(1, 2000, 0.3, 0.6)],
  [[1, 'head', 0, 'PERFECT', 1000], [2, 'point', 0, 'PERFECT', 1410], [2, 'point', 1, 'PERFECT', 1650], [1, 'tail', 0, 'PERFECT', 2000]], ['stream', 'hold']);
add('stream: never consumes a touch meant for a TAP', [
  { id: 1, type: 'stream', t: 1000, points: [[0.5, 0.5, 1000], [0.6, 0.5, 1300]], hand: 'R' },
  { id: 2, type: 'tap', t: 1000, x: 0.5, y: 0.5, hand: 'R' }],
  [down(1, 1000, 0.5, 0.5), up(1, 1010, 0.5, 0.5)],
  [[1, 'point', 0, 'PERFECT', 1000], [1, 'point', 1, 'MISS', 1435], [2, 'head', 0, 'PERFECT', 1000]], ['stream', 'consume']);

const file = JSON.stringify({
  version: 'rebirth-judge-v1', spec: 'docs/re-birth/C_GAMEPLAY.md §4', count: cases.length,
  note: 'Generated by tools/rebirth/build-golden.mjs from closed-form oracles. Rows: [noteId, part, index, grade, at|null].',
  cases,
}, null, 1) + '\n';
if (process.argv.includes('--check')) {
  let old = ''; try { old = readFileSync(OUT, 'utf8'); } catch {}
  if (old !== file) { console.error('tests/golden/rebirth-judge-v1.json is stale: run node tools/rebirth/build-golden.mjs'); process.exit(1); }
  console.log(`golden up to date (${cases.length} cases)`);
} else { writeFileSync(OUT, file); console.log(`wrote ${cases.length} cases`); }
