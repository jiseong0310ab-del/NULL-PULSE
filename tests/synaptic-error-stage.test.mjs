// TRACK 02 — SYNAPTIC ERROR: the three charts, the PULSE SYNC data and the integration.
// Same gates as TRACK 01 (tests/chart.test.mjs, rhythm-chart.test.mjs, playthrough.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK } from '../src/tracks/synaptic-error/track.js';
import { sources } from '../src/tracks/synaptic-error/stage-source.js';
import { RHYTHM_DATA } from '../src/tracks/synaptic-error/rhythm-data.js';
import { buildScore } from '../src/tracks/synaptic-error/score.js';
import { checkSync, checkTelegraphs, simulateReachability, checkEscape, densityProfile } from '../src/chart/validate.js';
import { chartTimeline } from '../src/chart/timeline.js';
import { arenaRect, toPx, hazardDistance } from '../src/chart/geometry.js';
import { stageKey } from '../src/chart/rhythm-key.js';
import { TEST_FIELDS } from '../src/chart/rhythm-voicing.js';
import { NODE_RADIUS } from '../src/engine/pulse-sync.js';
import { WALK_SPEED, StageRun } from '../src/engine/stage.js';
import { perform } from './helpers/rhythm-route.mjs';
import { TRACKS } from '../src/tracks/registry.js';
import { validateTheme } from '../src/render/theme.js';
import { ALBUM_ART } from '../src/render/posters.js';

const score = buildScore(), beatSec = TRACK.tempo.spb(0);
const [NORMAL, HARD, EXPERT] = TRACK.difficulties;
const ARENAS = [[320, 568], [375, 667], [390, 763], [430, 839], [480, 700]];
const per = (chart, a, b) => chart.filter(e => e.hazard && e.at[0] >= a && e.at[0] <= b).length / (b - a + 1);

// ---------------------------------------------------------------- hazard charts
test('three independent charts, every cue on a real note, telegraphs per level, nothing after the last note', () => {
  const patterns = new Set();
  for (const d of TRACK.difficulties) {
    assert.deepEqual(checkSync(d.chart, score), [], d.id);
    assert.deepEqual(checkTelegraphs(d.chart, d), [], d.id);
    const hazards = d.chart.filter(e => e.hazard);
    assert.ok(hazards.length >= 80, `${d.id} keeps a real attack chart (${hazards.length})`);
    assert.ok(hazards.every(e => e.tEnd <= TRACK.clearAt + 1e-9), `${d.id}: hazard after the last note`);
    for (const e of hazards) patterns.add(e.type);
    const timeline = chartTimeline(d.chart);
    for (const t of [30.2, 0, 52.4, 77.1, 101]) {
      assert.deepEqual(timeline.active(t).filter(e => t >= e.tHit && t < e.tEnd), hazards.filter(e => t >= e.tHit && t < e.tEnd));
    }
  }
  assert.equal(new Set(TRACK.difficulties.map(d => d.chart)).size, 3);
  assert.deepEqual([...patterns].sort(), ['block', 'gate', 'laser', 'orb', 'ring']);
  // HARD and EXPERT are not NORMAL with more objects: their attack positions differ
  const sig = d => new Set(d.chart.filter(e => e.hazard).map(e => `${e.at.join('.')}:${e.type}:${e.x}:${e.y}`));
  const shared = (a, b) => [...sig(a)].filter(x => sig(b).has(x)).length / sig(a).size;
  assert.ok(shared(HARD, NORMAL) < 0.15 && shared(EXPERT, NORMAL) < 0.15 && shared(EXPERT, HARD) < 0.25);
});

test('NORMAL: telegraphed ≥ 2 beats; density follows the music', () => {
  const chart = NORMAL.chart;
  assert.deepEqual(checkTelegraphs(chart, { minWarnSec: 2 * beatSec - 1e-6 }), []);
  assert.equal(per(chart, 1, 4), 0, 'bars 1–4 are for listening');
  assert.ok(per(chart, 41, 44) < per(chart, 17, 32) / 3, 'the piano BREAK thins out');
  assert.ok(per(chart, 49, 64) >= per(chart, 17, 32), 'DROP B is at least as dense as DROP A');
  assert.equal(per(chart, 66, 66), 0, 'the tape stop is silent');
  assert.ok(densityProfile(chart).peakPerSec <= 8);
});

for (const [W, H] of ARENAS) {
  test(`NORMAL survivable without dashing and escapable after every telegraph on ${W}×${H}`, () => {
    const r = simulateReachability(NORMAL.chart, { W, H, beatSec });
    assert.ok(r.ok, r.ok ? '' : `unavoidable at ${r.failAt?.toFixed(2)}s: ${r.active?.join(', ')}`);
    assert.ok(r.minSafeFrac > 0.3, `safe area ${r.minSafeFrac}`);
    assert.deepEqual(checkEscape(NORMAL.chart, { W, H, beatSec }).errors, []);
  });
}

// the npm run validate fields, incl. a landscape phone (arena capped at 0.78 × height)
const VALIDATE_FIELDS = [[320, 418], [375, 517], [390, 613], [430, 689], [480, 550], [234, 300], [430, 760], [375, 553], [390, 664], [390, 800], [412, 780]];
test('HARD / EXPERT: after every telegraph, the worst-case spot can still walk out (no dash) on 11 fields', () => {
  for (const d of [HARD, EXPERT]) for (const [W, H] of VALIDATE_FIELDS) {
    assert.deepEqual(checkEscape(d.chart, { W, H, beatSec }).errors, [], `${d.label} ${W}×${H}`);
  }
});

test('the last note clears the stage; drops carry space and type events', () => {
  for (const d of TRACK.difficulties) {
    const clear = d.chart.find(e => e.type === 'clear');
    assert.equal(clear.cue, 'last-note');
    assert.ok(Math.abs(clear.tHit - TRACK.clearAt) < 1e-9);
  }
  for (const [b, s] of [[17, 0], [25, 0], [33, 0], [49, 0], [57, 0], [65, 0]]) {
    assert.ok(NORMAL.chart.some(e => e.type === 'space' && e.at[0] === b && e.at[1] === s), `space ${b}:${s}`);
    assert.ok(NORMAL.chart.some(e => e.type === 'text' && e.at[0] === b && e.at[1] === s), `text ${b}:${s}`);
  }
});

test('snare rings change direction: consecutive drop rings never share a gap', () => {
  for (const d of TRACK.difficulties) {
    const rings = d.chart.filter(e => e.type === 'ring' && e.cue === 'snare' && e.at[0] >= 17 && e.at[0] <= 32);
    assert.ok(rings.length >= 10, d.id);
    for (let i = 1; i < rings.length; i++) if (rings[i].at[0] === rings[i - 1].at[0] + 1) assert.notEqual(rings[i].gap, rings[i - 1].gap, `${d.id} ${rings[i].at}`);
  }
});

// ---------------------------------------------------------------- PULSE SYNC
test('generated rhythm data is current (rebuild: node tools/build-rhythm.mjs synaptic-error)', () => {
  for (const s of sources()) assert.equal(RHYTHM_DATA.difficulties[s.id].key, stageKey(s.chart, s.notes), s.id);
  for (const s of sources()) assert.deepEqual(RHYTHM_DATA.difficulties[s.id].yielded, [], `${s.id}: no note had to yield`);
});

test('mapping: piano → NODE, kick → PHASE BREAK, arp → CHAIN, breakbeat → BREAK CHAIN', () => {
  for (const d of TRACK.difficulties) {
    for (const n of d.rhythm) {
      const source = score[n.cue] ?? score.drums[n.cue];
      assert.ok(source.some(e => e.pos === n.beat * 4), n.id);
      if (n.type === 'node') { assert.equal(n.cue, 'melody'); assert.equal(source.find(e => e.pos === n.beat * 4).midi, n.midi, n.id); }
      if (n.type === 'phase') assert.equal(n.cue, 'kick', n.id);
      if (n.type === 'chain') assert.ok(['arp', 'kick', 'snare'].includes(n.cue), n.id);
    }
  }
  const drumChains = d => d.rhythm.filter(n => n.type === 'chain' && n.cue !== 'arp');
  assert.equal(drumChains(NORMAL).length, 0);
  assert.ok(drumChains(HARD).length >= 9 && drumChains(EXPERT).length > drumChains(HARD).length);
  for (const n of drumChains(EXPERT)) assert.ok(n.beat >= 32 * 4 && n.beat < 40 * 4, 'break chains live in the SWITCH');
});

for (const d of TRACK.difficulties) {
  test(`${d.label}: notes never overlap, stay walkable, and follow the pitch contour`, () => {
    for (const [w, h] of TEST_FIELDS) {
      const rect = arenaRect(w, h);
      for (let i = 1; i < d.rhythm.length; i++) {
        const a = d.rhythm[i - 1], b = d.rhythm[i];
        if (a.type === 'phase' || b.type === 'phase') continue;
        const [ax, ay] = toPx(rect, a.x, a.y), [bx, by] = toPx(rect, b.x, b.y), dist = Math.hypot(bx - ax, by - ay);
        assert.ok(dist >= NODE_RADIUS * 2 + 8, `${a.id}→${b.id} ${dist.toFixed(0)} px on ${w}×${h}`);
        assert.ok(dist <= WALK_SPEED * (b.at - a.at) + NODE_RADIUS * 2, `${a.id}→${b.id} unreachable on ${w}×${h}`);
      }
    }
    let agree = 0, total = 0;
    for (let i = 1; i < d.rhythm.length; i++) {
      const a = d.rhythm[i - 1], b = d.rhythm[i];
      if (a.type !== 'node' || b.type !== 'node' || Math.abs(b.midi - a.midi) < 3) continue;
      total++; if (Math.sign(b.midi - a.midi) === Math.sign(a.y - b.y)) agree++;
    }
    assert.ok(total > 10 && agree / total >= 0.75, `contour ${agree}/${total}`);
  });

  test(`${d.label}: a no-hit full-PERFECT route exists on every test field (S reachable)`, () => {
    for (const [w, h] of TEST_FIELDS) {
      const r = perform({ ...TRACK, chart: d.chart, rhythm: d.rhythm }, arenaRect(w, h));
      assert.equal(r.result.hits, 0, `${w}×${h}`);
      assert.equal(r.result.counts.PERFECT, d.rhythm.length, `${w}×${h}`);
      assert.equal(r.result.score, 1_000_000);
      assert.equal(r.result.rank, 'S');
    }
  });

  test(`${d.label}: a consistently late player (+70 ms) connects every note and is told LATE`, () => {
    const r = perform({ ...TRACK, chart: d.chart, rhythm: d.rhythm }, arenaRect(390, 664), undefined, { lateMs: 70 });
    assert.equal(r.result.counts.MISS, 0);
    assert.ok(r.result.late >= d.rhythm.length * 0.9);
  });
}

test('difficulty ladder: Lv5 / Lv8 / Lv11, more actions, shorter warnings, more PHASE BREAKS', () => {
  assert.deepEqual(TRACK.difficulties.map(d => d.level), [5, 8, 11]);
  assert.ok(NORMAL.rhythm.length < HARD.rhythm.length && HARD.rhythm.length < EXPERT.rhythm.length);
  const warn = d => Math.min(...d.rhythm.map(r => r.at - r.warnAt));
  assert.ok(warn(NORMAL) > warn(HARD) && warn(HARD) > warn(EXPERT));
  const phases = d => d.rhythm.filter(r => r.type === 'phase').length;
  assert.ok(phases(NORMAL) < phases(HARD) && phases(HARD) < phases(EXPERT));
});

// ---------------------------------------------------------------- runtime + integration
const rect = arenaRect(390, 613);
function nextDrag(run) {
  const { x, y } = run.player;
  let best = -Infinity, direction = [0, 0];
  for (const radius of [0, 27, 65, 108]) {
    for (let i = 0; i < (radius ? 16 : 1); i++) {
      const angle = i * Math.PI / 8;
      const dx = Math.max(rect.l - x, Math.min(rect.r - x, Math.cos(angle) * radius));
      const dy = Math.max(rect.t - y, Math.min(rect.b - y, Math.sin(angle) * radius));
      const distance = Math.hypot(dx, dy);
      let merit = -distance * 0.08;
      for (let dt = 0.025; dt <= 0.65; dt += 0.025) {
        const t = run.t + dt, ratio = distance ? Math.min(1, dt * 410 / distance) : 0;
        let margin = 41;
        for (const e of run.timeline.active(t)) {
          if (t < e.tHit || t >= e.tEnd) continue;
          margin = Math.min(margin, hazardDistance(e, rect, x + dx * ratio, y + dy * ratio, t, beatSec));
        }
        merit += margin < 12 ? (margin - 20) * (1 - dt * 0.7) * 5 : margin * 0.03;
      }
      if (merit > best) { best = merit; direction = [dx / 1.25, dy / 1.25]; }
    }
  }
  return direction;
}
for (const d of TRACK.difficulties) {
  test(`runtime playthrough clears SYNAPTIC ERROR ${d.label} at the mobile field size`, () => {
    const track = { ...TRACK, chart: d.chart };
    const from = -3 * beatSec;
    const run = new StageRun({ track, mode: 'stage', rect, from });
    for (let tick = 1; !run.result && tick < (track.endAt - from + 1) * 60; tick++) {
      if (tick % 3 === 0 && run.t < track.clearAt) { run.release(); run.drag(...nextDrag(run)); }
      assert.ok(run.advance(from + tick / 60));
    }
    assert.ok(run.result?.cleared);
    assert.equal(run.result.progress, 1);
    if (d.id === 'normal') assert.equal(run.result.hits, 0);
  });
}

test('playable entry: registry, theme, album art, audio and key-following feedback tones', async () => {
  const entry = TRACKS.find(t => t.id === 'synaptic-error');
  assert.equal(entry.status, 'playable');
  assert.equal(await entry.load(), TRACK);
  assert.deepEqual(validateTheme(TRACK.theme), []);
  assert.equal(TRACK.theme.hazard, '#FF1E56', 'hazards stay hot pink');
  assert.equal(typeof ALBUM_ART['synaptic-error'], 'function');
  assert.ok(Math.abs(TRACK.endAt - TRACK.audio.songSec) < 1e-5);
  assert.equal(TRACK.sfxRoot(TRACK.tempo.posToSec(48, 15)), 61, 'C# before the modulation');
  assert.equal(TRACK.sfxRoot(TRACK.tempo.posToSec(49, 0)), 62, 'D from bar 49');
  assert.deepEqual(TRACK.sections.map(s => s.id), ['intro', 'build', 'drop-a', 'switch', 'break', 'drop-b', 'outro']);
  assert.equal(TRACK.presentation.scheme(TRACK.sections[3]), 'paper', 'the halftime SWITCH is its own ground');
});
