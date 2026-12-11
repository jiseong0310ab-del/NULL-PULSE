// RE:BIRTH step 2 core (RB1-01 … RB1-05): playfield, contacts, judge, score, chart v3, lab charts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createPlayfield, toScreen, toPlay, unitPx, noteBounds, needsRotation, PLAYFIELD_ASPECT } from '../src/core/playfield.js';
import { ContactTracker } from '../src/core/input/contacts.js';
import { Judge, judgeAll, judgementCount, gradeFor, JUDGE_DEFAULTS } from '../src/core/judge/judge.js';
import { scoreOf, offsetHistogram, completedChords } from '../src/core/judge/score.js';
import { parseChartV3 } from '../src/core/chart-v3/schema.js';
import { validateChartV3 } from '../src/core/chart-v3/validate.js';
import { LAB_CHARTS } from '../labs/rebirth/charts.js';
import { autoplayEvents, rng } from '../labs/rebirth/autoplay.js';

const close = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

// ── RB1-01 playfield ────────────────────────────────────────────────────────────────────────
const DEVICES = [
  ['iPhone SE 1 landscape', 568, 320, {}],
  ['iPhone SE 3 landscape', 667, 375, {}],
  ['iPhone 15 landscape', 852, 393, { left: 59, right: 59, bottom: 21 }],
  ['iPhone 15 Pro Max landscape', 932, 430, { left: 59, right: 59, bottom: 21 }],
  ['iPad mini landscape', 1133, 744, { bottom: 20 }],
  ['iPad Pro 13 landscape', 1376, 1032, { bottom: 20 }],
  ['desktop 16:9', 1920, 1080, {}],
];
test('playfield: 16:9 rect fits inside the safe area and is centred on every device', () => {
  for (const [name, w, h, safe] of DEVICES) {
    const pf = createPlayfield({ width: w, height: h }, safe);
    assert.ok(close(pf.w / pf.h, PLAYFIELD_ASPECT), `${name} aspect`);
    assert.ok(pf.x >= (safe.left ?? 0) - 1e-9 && pf.y >= (safe.top ?? 0) - 1e-9, `${name} inside top/left`);
    assert.ok(pf.x + pf.w <= w - (safe.right ?? 0) + 1e-9 && pf.y + pf.h <= h - (safe.bottom ?? 0) + 1e-9, `${name} inside bottom/right`);
    assert.ok(close(pf.x - pf.safe.x, pf.safe.x + pf.safe.w - pf.x - pf.w), `${name} centred horizontally`);
    assert.ok(close(pf.y - pf.safe.y, pf.safe.y + pf.safe.h - pf.y - pf.h), `${name} centred vertically`);
    // touches the safe area on one axis (no needless shrinking)
    assert.ok(close(pf.w, pf.safe.w) || close(pf.h, pf.safe.h), `${name} fills one axis`);
    assert.ok(pf.landscape, `${name} landscape`);
    const r = unitPx(pf, JUDGE_DEFAULTS.radius);
    assert.ok(r >= 25, `${name} judge radius ${r.toFixed(1)} px is at least ~25 px`);
  }
});
test('playfield: screen ↔ play coordinates round-trip, rotation hint in portrait', () => {
  const pf = createPlayfield({ width: 852, height: 393 }, { left: 59, right: 59, bottom: 21 });
  for (const [x, y] of [[0, 0], [1, 1], [0.25, 0.75], [0.5, 0.5]]) {
    const [sx, sy] = toScreen(pf, x, y), [bx, by] = toPlay(pf, sx, sy);
    assert.ok(close(bx, x) && close(by, y));
  }
  assert.equal(needsRotation({ width: 393, height: 852 }), true);
  assert.equal(needsRotation({ width: 852, height: 393 }), false);
  const b = noteBounds();
  assert.ok(close(b.y0, 0.108) && close(b.x0, 0.09 * 1.5 / PLAYFIELD_ASPECT));
});

// ── RB1-02 contacts ─────────────────────────────────────────────────────────────────────────
test('contacts: five fingers at once get distinct ids and clean lifetimes', () => {
  const tr = new ContactTracker();
  const keys = ['t0', 't1', 't2', 't3', 't4'];
  const downs = keys.map((k, i) => tr.down(k, 100, 0.1 + i * 0.2, 0.5));
  assert.equal(tr.size, 5);
  assert.deepEqual(downs.map(d => d.id), [1, 2, 3, 4, 5]);
  keys.forEach((k, i) => tr.move(k, 110 + i, 0.15 + i * 0.2, 0.5));
  tr.up('t2', 150); tr.cancel('t4', 151);
  assert.equal(tr.size, 3);
  // platform id reuse → a fresh contact id
  assert.equal(tr.down('t2', 160, 0.5, 0.4).id, 6);
  const ended = tr.cancelAll(170);
  assert.equal(ended.length, 4); assert.equal(tr.size, 0);
  assert.ok(ended.every(e => e.phase === 'cancel'));
  // time never goes back
  for (let i = 1; i < tr.log.length; i++) assert.ok(tr.log[i].t >= tr.log[i - 1].t);
});
test('contacts: stale down, unchanged move, bad input, capacity', () => {
  const tr = new ContactTracker({ max: 2 });
  tr.down('a', 10, 0.1, 0.1);
  assert.equal(tr.move('a', 11, 0.1, 0.1), null, 'no-op move dropped');
  const again = tr.down('a', 12, 0.2, 0.2);
  assert.equal(again.id, 2);
  assert.deepEqual(tr.log.map(c => c.phase), ['down', 'cancel', 'down']);
  assert.equal(tr.down('b', 13, NaN, 0), null);
  tr.down('b', 13, 0.5, 0.5);
  assert.equal(tr.down('c', 14, 0.6, 0.6), null, 'over capacity ignored');
  const late = tr.move('a', 5, 0.3, 0.3);
  assert.equal(late.t, 13, 'out-of-order stamp clamped to the clock floor');
});

// ── RB1-03 judge ────────────────────────────────────────────────────────────────────────────
const golden = JSON.parse(readFileSync(new URL('./golden/rebirth-judge-v1.json', import.meta.url), 'utf8'));
test('judge: golden vectors (200+, from closed-form oracles)', () => {
  assert.ok(golden.cases.length >= 200, `${golden.cases.length} cases`);
  for (const c of golden.cases) {
    const { chart, errors } = parseChartV3(c.chart);
    assert.ok(chart, `${c.name}: ${JSON.stringify(errors)}`);
    const got = judgeAll(chart, c.events, c.settings ?? {});
    assert.equal(got.length, c.expect.length, `${c.name}: count ${JSON.stringify(got)}`);
    const byKey = new Map(got.map(j => [`${j.id}/${j.part}/${j.index}`, j]));
    for (const [id, part, index, grade, at] of c.expect) {
      const j = byKey.get(`${id}/${part}/${index}`);
      assert.ok(j, `${c.name}: missing ${id}/${part}/${index}`);
      assert.equal(j.grade, grade, `${c.name}: ${id}/${part}/${index}`);
      if (at != null) assert.ok(close(j.at, at), `${c.name}: ${id}/${part}/${index} at ${j.at} ≠ ${at}`);
    }
  }
});
test('judge: golden file matches its generator', () => {
  execFileSync(process.execPath, [new URL('../tools/rebirth/build-golden.mjs', import.meta.url).pathname, '--check']);
});
test('judge: windows and grades (no BAD)', () => {
  assert.deepEqual([0, 45, 46, 90, 91, 135, 136].map(d => gradeFor(d)), ['PERFECT', 'PERFECT', 'GREAT', 'GREAT', 'GOOD', 'GOOD', 'MISS']);
  assert.ok(!Object.keys(JUDGE_DEFAULTS).some(k => /bad/i.test(k)));
});
test('judge: live (frame by frame) equals offline for any partition', () => {
  for (const c of LAB_CHARTS) {
    const { chart } = parseChartV3(c);
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = rng(seed);
      const events = autoplayEvents(chart, { jitter: () => Math.round((r() - 0.5) * 300) });
      const offline = judgeAll(chart, events);
      const live = new Judge(chart);
      let k = 0;
      for (let t = 0; t <= c.durationMs + 1000; t += 4 + Math.floor(r() * 30)) {
        while (k < events.length && events[k].t <= t) live.push(events[k++]);
        live.advance(t);
      }
      while (k < events.length) live.push(events[k++]);
      live.advance(Infinity);
      assert.deepEqual(live.judgements, offline, `${c.chartVersion} seed ${seed}`);
      assert.equal(offline.length, judgementCount(chart.notes), 'every unit judged exactly once');
    }
  }
});
test('judge: events may not go back in time', () => {
  const { chart } = parseChartV3(LAB_CHARTS[0]);
  const j = new Judge(chart);
  j.advance(5000);
  assert.throws(() => j.push({ id: 1, phase: 'down', t: 4000, x: 0.5, y: 0.5 }));
});

// ── score ───────────────────────────────────────────────────────────────────────────────────
test('score: perfect autoplay on every lab chart is 1,000,000 S+ AP', () => {
  for (const c of LAB_CHARTS) {
    const { chart } = parseChartV3(c);
    const j = judgeAll(chart, autoplayEvents(chart));
    const s = scoreOf(j, judgementCount(chart.notes));
    assert.equal(s.score, 1000000, c.chartVersion);
    assert.equal(s.rank, 'S+'); assert.ok(s.allPerfect && s.fullCombo && s.complete);
    assert.deepEqual(completedChords(chart, j), chart.chords.map(x => x.id));
  }
});
test('score: weights, combo share and ranks (C §8)', () => {
  const mk = (grades) => grades.map((g, i) => ({ grade: g, part: 'head', offset: g === 'MISS' ? null : i % 2 ? 10 : -10 }));
  let s = scoreOf(mk(['PERFECT', 'GREAT', 'GOOD', 'MISS']), 4);
  assert.ok(close(s.accuracy, (1 + 0.7 + 0.4) / 4));
  assert.equal(s.score, Math.round(s.accuracy * 900000 + (3 / 4) * 100000));
  assert.equal(s.rank, 'C'); assert.equal(s.fullCombo, false);
  s = scoreOf(mk(Array(100).fill('PERFECT').fill('GREAT', 0, 3)), 100);
  assert.equal(s.rank, 'S+', '99.1 % with no miss');
  s = scoreOf(mk([...Array(99).fill('PERFECT'), 'MISS']), 100);
  assert.equal(s.rank, 'S', '99 % but a miss is not S+');
  const h = offsetHistogram([{ part: 'head', offset: -135 }, { part: 'head', offset: 0 }, { part: 'head', offset: 135 }, { part: 'point', offset: 0 }]);
  assert.equal(h.reduce((a, b) => a + b.count, 0), 3);
});

// ── RB1-04 chart v3 schema + ergonomics ─────────────────────────────────────────────────────
const base = (notes, extra = {}) => ({ schema: 'np-chart-3', difficulty: 'hard', tempo: { bpm: 120, beatsPerBar: 4 }, playfield: { aspect: '16:9', stance: 'H' }, notes, ...extra });
const tap = (id, t, x, y, hand, more = {}) => ({ id, type: 'tap', t, x, y, hand, role: 'r', ...more });
const rules = r => [...r.errors.map(e => e.rule), ...r.warnings.map(w => w.rule)];
test('chart v3: schema errors are named', () => {
  const r = parseChartV3({ schema: 'x', difficulty: 'easy', notes: [{ id: 1, type: 'cut', t: 0 }, { id: 1, type: 'tap', t: 0, x: 0.5, y: 0.5, hand: 'L' }, { id: 2, type: 'tap', t: 0, x: 2, y: 0 }] });
  const got = new Set(r.errors.map(e => e.rule));
  for (const k of ['S-SCHEMA', 'S-TYPE', 'S-ID', 'S-POS', 'S-HAND']) assert.ok(got.has(k), k);
  assert.equal(r.chart, null);
});
test('chart v3: every lab chart passes the ergonomics validator with no errors', () => {
  for (const c of LAB_CHARTS) {
    const r = validateChartV3(c);
    assert.deepEqual(r.errors, [], c.chartVersion);
    const types = new Set(r.chart.notes.map(n => n.type));
    assert.ok(r.stats.heads > 20);
    if (c.chartVersion === 'lab-basics') for (const t of ['tap', 'chord', 'hold', 'trace', 'stream']) assert.ok(types.has(t), t);
  }
  const all = new Set(LAB_CHARTS.flatMap(c => c.notes.map(n => n.type)));
  assert.deepEqual([...all].sort(), ['chord', 'hold', 'stream', 'tap', 'trace']);
});
const VIOLATIONS = [
  ['E-MARGIN', base([tap(1, 1000, 0.02, 0.5, 'L')])],
  ['E-OVERLAP', base([tap(1, 1000, 0.3, 0.5, 'L'), tap(2, 1200, 0.33, 0.52, 'L')])],
  ['E-SIMUL', base([tap(1, 1000, 0.2, 0.5, 'L'), tap(2, 1000, 0.8, 0.5, 'R'), tap(3, 1000, 0.5, 0.3, 'any'),
    { id: 4, type: 'chord', t: 1000, members: [1, 2, 3] }])],
  ['E-CHORD-HANDS', base([tap(1, 1000, 0.2, 0.5, 'L'), tap(2, 1000, 0.3, 0.8, 'L'), { id: 3, type: 'chord', t: 1000, members: [1, 2] }])],
  ['E-CHORD-SIZE', base([tap(1, 1000, 0.2, 0.5, 'L'), tap(2, 1000, 0.8, 0.5, 'R'), tap(3, 1000, 0.5, 0.8, 'any'),
    { id: 4, type: 'chord', t: 1000, members: [1, 2, 3] }], { difficulty: 'expert' })],
  ['E-STANCE', base([tap(1, 1000, 0.2, 0.5, 'L', { stance: 'T' })])],
  ['E-TYPE', base([{ id: 1, type: 'stream', t: 1000, points: [[0.3, 0.5, 1000], [0.35, 0.5, 1200]], hand: 'L', role: 'r' }], { difficulty: 'easy' })],
  ['E-TRACE-LENGTH', base([{ id: 1, type: 'trace', t: 1000, path: [[0.2, 0.3, 1000], [0.25, 0.7, 2500]], hand: 'L', role: 'r' }], { difficulty: 'normal' })],
  ['E-HAND-BUSY', base([{ id: 1, type: 'hold', t: 1000, end: 2000, x: 0.2, y: 0.5, hand: 'L', role: 'r' }, tap(2, 1500, 0.3, 0.8, 'L')])],
  ['E-HAND-SPEED', base([tap(1, 1000, 0.1, 0.3, 'L'), tap(2, 1100, 0.38, 0.85, 'L')])],
  ['E-CROSS', base([tap(1, 1000, 0.55, 0.5, 'L'), tap(2, 1000, 0.45, 0.8, 'R'), { id: 3, type: 'chord', t: 1000, members: [1, 2] }], { difficulty: 'normal' })],
  ['W-CROSS', base([tap(1, 1000, 0.55, 0.3, 'L'), tap(2, 1000, 0.45, 0.8, 'R')])],
  ['E-TOP-EDGE', base([tap(1, 1000, 0.3, 0.12, 'L'), tap(2, 1500, 0.7, 0.12, 'R')])],
  ['E-OCCLUSION', base([{ id: 1, type: 'hold', t: 1000, end: 2000, x: 0.2, y: 0.4, hand: 'L', role: 'r' }, tap(2, 1500, 0.27, 0.55, 'R')])],
  ['E-TRACE-SPEED', base([{ id: 1, type: 'trace', t: 1000, path: [[0.2, 0.15, 1000], [0.3, 0.85, 1100]], hand: 'L', role: 'r' }])],
  ['W-TRACE-CURVE', base([{ id: 1, type: 'trace', t: 1000, path: [[0.2, 0.5, 1000], [0.24, 0.55, 1500], [0.2, 0.6, 2000]], hand: 'L', role: 'r' }])],
  ['E-REST', base(Array.from({ length: 70 }, (_, i) => tap(i + 1, 1000 + i * 1000, i % 2 ? 0.8 : 0.2, 0.5, i % 2 ? 'R' : 'L')))],
  ['W-DENSITY', base([tap(1, 1000, 0.2, 0.5, 'L'), tap(2, 9000, 0.8, 0.5, 'R')])],
  ['W-ROLE', base([{ id: 1, type: 'tap', t: 1000, x: 0.2, y: 0.5, hand: 'L' }])],
  ['W-TEMPO', base([tap(1, 1000, 0.2, 0.5, 'L')], { tempo: undefined })],
];
test('chart v3: each ergonomics rule fires on a known violation', () => {
  for (const [rule, json] of VIOLATIONS) {
    const r = validateChartV3(json);
    assert.ok(r.chart, `${rule} fixture parses: ${JSON.stringify(r.errors)}`);
    assert.ok(rules(r).includes(rule), `${rule} expected, got ${rules(r).join(', ')}`);
    if (rule.startsWith('E-')) assert.equal(r.ok, false);
  }
});
test('chart v3: rest exemption by section and CLI exit codes', () => {
  const long = VIOLATIONS.find(v => v[0] === 'E-REST')[1];
  const exempt = validateChartV3({ ...long, sections: [{ name: 'finale', bars: [1, 40], restExempt: true }] });
  assert.ok(!rules(exempt).includes('E-REST'));
  const out = execFileSync(process.execPath, [new URL('../tools/validate-chart-v3.mjs', import.meta.url).pathname, '--lab'], { encoding: 'utf8' });
  assert.match(out, /PASS {2}lab:lab-basics/);
});
