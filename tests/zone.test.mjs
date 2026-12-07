// E2 ZONE (docs/ENGINE_EXTENSIONS.md): rectangular block cells for arena divisions — schema,
// collision, open-cell telegraph, the coverage and open-cell fairness checks, and the reference
// player stepping into the cell a division leaves open.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TempoMap } from '../src/engine/tempo-map.js';
import { compileChart } from '../src/chart/schema.js';
import { arenaRect, hazardDistance, blockHalf, isZone, openCells, zoneRect, CORE } from '../src/chart/geometry.js';
import { checkCoverage, checkZones, simulateReachability, checkEscape, MAX_COVERAGE } from '../src/chart/validate.js';
import { perform } from '../src/engine/autopilot.js';

const tempo = new TempoMap({ bpm: 180 }), beat = tempo.spb(0), rect = arenaRect(390, 664);
// 8-way grid: 4 columns × 2 rows; cell (c, r) centre and size
const cell8 = (c, r) => ({ x: (c + 0.5) / 4, y: (r + 0.5) / 2, w: 0.25, h: 0.5 });
const zone = (at, o, extra = {}) => ({ type: 'block', at, warn: 2, dur: 1, ...o, ...extra });

test('a zone is a block with w and h; squares are unchanged', () => {
  const [sq, z] = compileChart([
    { type: 'block', at: [2, 0], x: 0.5, y: 0.5, size: 0.2 },
    zone([2, 0], { x: 0.25, y: 0.5, w: 0.5, h: 1 }),
  ], tempo);
  assert.equal(isZone(sq), false);
  assert.equal(isZone(z), true);
  assert.deepEqual(blockHalf(sq, rect), [0.2 * rect.w / 2, 0.2 * rect.w / 2]);
  assert.deepEqual(blockHalf(z, rect), [0.5 * rect.w / 2, rect.h / 2]);
  assert.throws(() => compileChart([zone([2, 0], { x: 0.5, y: 0.5, w: 0.5 })], tempo), /zone w and h/);
  assert.throws(() => compileChart([zone([2, 0], { x: 0.5, y: 0.5, w: 0, h: 0.5 })], tempo), /zone w and h/);
  assert.throws(() => compileChart([zone([2, 0], { x: 0.5, y: 0.5, w: 1.2, h: 0.5 })], tempo), /zone w and h/);
});

test('zone collision is the axis-aligned rectangle distance', () => {
  const [z] = compileChart([zone([2, 0], { x: 0.25, y: 0.5, w: 0.5, h: 1 })], tempo);
  const t = z.tHit, midX = rect.l + rect.w / 2;
  assert.ok(hazardDistance(z, rect, rect.l + 10, rect.t + rect.h / 2, t, beat) < 0, 'inside the left half');
  assert.ok(Math.abs(hazardDistance(z, rect, midX + 20, rect.t + 40, t, beat) - 20) < 1e-9, '20 px right of the split line');
  assert.ok(hazardDistance(z, rect, midX + CORE + 1, rect.t + rect.h / 2, t, beat) > CORE, 'the right half is open');
});

test('openCells: 2-, 4- and 8-way divisions leave exactly the uncovered cells', () => {
  const at = [2, 0], c = e => compileChart(e, tempo);
  const halves = c([zone(at, { x: 0.25, y: 0.5, w: 0.5, h: 1 })]);
  assert.deepEqual(openCells(halves, halves[0].tHit, beat), [[0.5, 0, 1, 1]]);
  const quads = c([[0.25, 0.25], [0.75, 0.25], [0.25, 0.75]].map(([x, y]) => zone(at, { x, y, w: 0.5, h: 0.5 })));
  assert.deepEqual(openCells(quads, quads[0].tHit, beat), [[0.5, 0.5, 1, 1]]);
  const eight = c([[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [2, 1]].map(([i, j]) => zone(at, cell8(i, j))));
  assert.deepEqual(openCells(eight, eight[0].tHit, beat), [[0.25, 0.5, 0.5, 1], [0.75, 0.5, 1, 1]]);
});

test('a moving zone carries its open cell with it', () => {
  const [z] = compileChart([zone([2, 0], { x: 0.25, y: 0.5, w: 0.5, h: 1, move: { dx: 0.125, dy: 0 } })], tempo);
  assert.deepEqual(zoneRect(z, z.tWarn, beat), [0, 0, 0.5, 1]);
  const later = zoneRect(z, z.tWarn + 2 * beat, beat);
  assert.ok(Math.abs(later[0] - 0.25) < 1e-9 && Math.abs(later[2] - 0.75) < 1e-9);
  const open = openCells([z], z.tWarn + 2 * beat, beat);
  assert.equal(open.length, 2);
});

test('coverage: a 4-way division leaving one quadrant is allowed (75%), a full cover is not', () => {
  const at = [2, 0];
  const three = compileChart([[0.25, 0.25], [0.75, 0.25], [0.25, 0.75]].map(([x, y]) => zone(at, { x, y, w: 0.5, h: 0.5 })), tempo);
  const four = compileChart([[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].map(([x, y]) => zone(at, { x, y, w: 0.5, h: 0.5 })), tempo);
  for (const [W, H] of [[390, 664], [304, 390], [844, 390]]) {
    const ok = checkCoverage(three, { W, H, beatSec: beat });
    assert.deepEqual(ok.errors, [], `${W}×${H}`);
    // grid points on the arena's own edge are not inside anything, so the sampled share runs low
    assert.ok(ok.peak <= MAX_COVERAGE + 1e-9 && ok.peak > 0.6, `${W}×${H} peak ${ok.peak}`);
    assert.ok(checkCoverage(four, { W, H, beatSec: beat }).errors.length > 0);
  }
});

test('checkZones: every division must leave a cell the core and graze band fit in', () => {
  const at = [2, 0];
  const fair = compileChart([[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [2, 1]].map(([i, j]) => zone(at, cell8(i, j), { group: 'div8' })), tempo);
  // 304×390 is the smallest portrait field in the spec: an 8-way cell is 70 × 123 px there
  assert.deepEqual(checkZones(fair, { W: 304, H: 390, beatSec: beat }).errors, []);
  const sealed = compileChart([0, 1, 2, 3].flatMap(i => [0, 1].map(j => zone(at, cell8(i, j), { group: 'all' }))), tempo);
  assert.match(checkZones(sealed, { W: 390, H: 664, beatSec: beat }).errors[0], /no open cell/);
  const sliver = compileChart([zone(at, { x: 0.48, y: 0.5, w: 0.96, h: 1 })], tempo);
  assert.match(checkZones(sliver, { W: 390, H: 664, beatSec: beat }).errors[0], /largest open cell/);
});

// A 2 → 4 → 8 → reassembly sequence with a note in each open cell, like ZERO DIVISION's drops.
// Divisions are big: "escape from anywhere" needs the telegraph to start 4–8 beats ahead
// (a quadrant on a 430×760 field is a 511 px Manhattan walk at the 300 px/s escape speed).
function sequence() {
  const ev = [], notes = [];
  const note = (id, bar, step, x, y) => notes.push({ id, type: 'node', x, y, at: tempo.posToSec(bar, step), warnAt: tempo.posToSec(bar, step) - 2 * beat });
  ev.push(zone([3, 0], { x: 0.25, y: 0.5, w: 0.5, h: 1 }, { group: 'a', warn: 4 }));            // left half
  note('n1', 3, 0, 0.75, 0.5);
  ev.push(...[[0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].map(([x, y]) => zone([4, 0], { x, y, w: 0.5, h: 0.5 }, { group: 'b', warn: 8 })));
  note('n2', 4, 0, 0.25, 0.25);
  ev.push(...[[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [3, 1]].map(([i, j]) => zone([5, 0], cell8(i, j), { group: 'c', warn: 6 })));
  note('n3', 5, 0, 0.875, 0.25);
  ev.push(zone([6, 8], { x: 0.25, y: 0.5, w: 0.5, h: 1, move: { dx: 0.0625, dy: 0 } }, { group: 'd', dur: 2, warn: 4 }));
  note('n4', 7, 0, 0.9, 0.5);
  return { chart: compileChart(ev, tempo), rhythm: notes };
}

test('the zone sequence is fair: reachable, escapable, ≤ 75% covered, open cells everywhere', () => {
  const { chart } = sequence();
  for (const [W, H] of [[304, 390], [390, 664], [234, 300], [430, 760], [480, 550]]) {
    const reach = simulateReachability(chart, { W, H, beatSec: beat });
    assert.ok(reach.ok, `${W}×${H} unreachable at ${reach.failAt}`);
    assert.deepEqual(checkEscape(chart, { W, H, beatSec: beat }).errors, [], `${W}×${H}`);
    assert.deepEqual(checkCoverage(chart, { W, H, beatSec: beat }).errors, [], `${W}×${H}`);
    assert.deepEqual(checkZones(chart, { W, H, beatSec: beat }).errors, [], `${W}×${H}`);
  }
});

test('the reference player steps into each open cell: no hit, every note PERFECT', () => {
  const { chart, rhythm } = sequence();
  for (const [W, H] of [[390, 664], [304, 390], [844, 390]]) {
    const run = perform({ tempo, chart, rhythm, clearAt: tempo.posToSec(9), endAt: tempo.posToSec(10) }, arenaRect(W, H));
    assert.equal(run.result.hits, 0, `${W}×${H}`);
    assert.equal(run.result.counts.PERFECT, rhythm.length, `${W}×${H}`);
  }
});

test('with no note left the reference player still leaves a division’s way', () => {
  const chart = compileChart([zone([3, 0], { x: 0.75, y: 0.5, w: 0.5, h: 1 })], tempo); // right half; pilot starts centre
  const run = perform({ tempo, chart, rhythm: [], clearAt: tempo.posToSec(5), endAt: tempo.posToSec(6) }, arenaRect(390, 664));
  assert.equal(run.result.hits, 0);
});
