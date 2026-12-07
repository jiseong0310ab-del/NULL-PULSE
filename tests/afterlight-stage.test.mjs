// TRACK 03 — AFTERLIGHT: three independent charts, PULSE SYNC (with HOLD NODE & ECHO LINK),
// HORIZON BEAM & AFTERIMAGE HAZARD checks, bright-ground presentation, and runtime playthroughs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK } from '../src/tracks/afterlight/track.js';
import { sources } from '../src/tracks/afterlight/stage-source.js';
import { RHYTHM_DATA } from '../src/tracks/afterlight/rhythm-data.js';
import { buildScore } from '../src/tracks/afterlight/score.js';
import { checkSync, checkTelegraphs, simulateReachability, checkEscape, densityProfile } from '../src/chart/validate.js';
import { chartTimeline } from '../src/chart/timeline.js';
import { arenaRect, toPx, hazardDistance } from '../src/chart/geometry.js';
import { stageKey } from '../src/chart/rhythm-key.js';
import { TEST_FIELDS } from '../src/chart/rhythm-voicing.js';
import { NODE_RADIUS } from '../src/engine/pulse-sync.js';
import { WALK_SPEED, StageRun } from '../src/engine/stage.js';
import { perform } from './helpers/rhythm-route.mjs';
import { validateTheme, contrast } from '../src/render/theme.js';
import { ALBUM_ART, resultPoster } from '../src/render/posters.js';
import { SvgPen } from '../src/render/pen.js';

const score = buildScore(), beatSec = TRACK.tempo.spb(0);
const [NORMAL, HARD, EXPERT] = TRACK.difficulties;
const ARENAS = [[320, 568], [375, 667], [390, 763], [430, 839], [480, 700]];
const VALIDATE_FIELDS = [
  [320, 418], [375, 517], [390, 613], [430, 689], [480, 550], [234, 300],
  [430, 760], [375, 553], [390, 664], [390, 800], [412, 780],
];
const per = (chart, a, b) => chart.filter(e => e.hazard && e.at[0] >= a && e.at[0] <= b).length / (b - a + 1);

// ---------------------------------------------------------------- hazard charts
test('three independent charts, every cue on a real note, telegraphs per level, nothing after bar 64.0', () => {
  const patterns = new Set();
  for (const d of TRACK.difficulties) {
    assert.deepEqual(checkSync(d.chart, score), [], d.id);
    assert.deepEqual(checkTelegraphs(d.chart, d), [], d.id);
    const hazards = d.chart.filter(e => e.hazard);
    assert.ok(hazards.length >= 100, `${d.id} keeps a real attack chart (${hazards.length})`);
    assert.ok(hazards.every(e => e.tEnd <= TRACK.clearAt + 1e-9), `${d.id}: hazard after the last note`);
    for (const e of hazards) patterns.add(e.type);
    const timeline = chartTimeline(d.chart);
    for (const t of [15.0, 32.5, 55.2, 74.1, 95.5]) {
      assert.deepEqual(
        timeline.active(t).filter(e => t >= e.tHit && t < e.tEnd),
        hazards.filter(e => t >= e.tHit && t < e.tEnd),
      );
    }
  }
  assert.equal(new Set(TRACK.difficulties.map(d => d.chart)).size, 3);
  assert.deepEqual([...patterns].sort(), ['block', 'gate', 'laser', 'orb', 'ring']);

  // Independent spatial authoring: HARD and EXPERT are not NORMAL with extra objects
  const sig = d => new Set(d.chart.filter(e => e.hazard).map(e => `${e.at.join('.')}:${e.type}:${e.x}:${e.y}`));
  const shared = (a, b) => [...sig(a)].filter(x => sig(b).has(x)).length / sig(a).size;
  assert.ok(shared(HARD, NORMAL) < 0.15 && shared(EXPERT, NORMAL) < 0.15 && shared(EXPERT, HARD) < 0.25);
});

test('AFTERLIGHT signature hazards: HORIZON BEAM (slide), AFTERIMAGE HAZARD (1/2/3 echoes), silent bar 48 beat 4', () => {
  const silStart = TRACK.tempo.posToSec(48, 12);
  const silEnd = TRACK.tempo.posToSec(49, 0);
  const expectedEcho = { normal: 1, hard: 2, expert: 3 };
  for (const d of TRACK.difficulties) {
    const slides = d.chart.filter(e => e.hazard && e.type === 'laser' && e.slide);
    assert.ok(slides.length >= 10, `${d.id} has HORIZON BEAMs (${slides.length})`);

    const echoes = d.chart.filter(e => e.hazard && e.echoCount);
    assert.ok(echoes.length >= 12, `${d.id} has AFTERIMAGE HAZARDs (${echoes.length})`);
    const maxCount = Math.max(...echoes.map(e => e.echoCount));
    assert.equal(maxCount, expectedEcho[d.id], `${d.id} max echo repeats = ${expectedEcho[d.id]}`);

    // Bar 48 beat 4 (48.12–49.0): suspended breath — zero active hazards and zero notes
    const activeInSilence = d.chart.filter(e => e.hazard && e.tHit < silEnd - 1e-6 && e.tEnd > silStart + 1e-6);
    assert.deepEqual(activeInSilence, [], `${d.id}: hazards active during bar 48 beat 4 silence`);
    const notesInSilence = d.rhythm.filter(n => n.at < silEnd - 1e-6 && (n.endAt ?? n.at) > silStart + 1e-6);
    assert.deepEqual(notesInSilence, [], `${d.id}: notes active during bar 48 beat 4 silence`);
  }
});

test('NORMAL: telegraphed ≥ 2.5 beats; calm density follows the music', () => {
  const chart = NORMAL.chart;
  assert.deepEqual(checkTelegraphs(chart, { minWarnSec: 2.5 * beatSec - 1e-6 }), []);
  assert.equal(per(chart, 1, 4), 0, 'bars 1–4 DAWN opening are pure listening');
  assert.ok(per(chart, 33, 40) < per(chart, 17, 32), 'AFTERIMAGE breathes compared to LIGHT A');
  assert.ok(per(chart, 49, 60) >= per(chart, 17, 32) * 0.85, 'LIGHT B sustains full presence');
  assert.ok(densityProfile(chart).peakPerSec <= 6, `NORMAL peak ${densityProfile(chart).peakPerSec}`);
  assert.ok(densityProfile(EXPERT.chart).peakPerSec <= 6, `EXPERT peak ${densityProfile(EXPERT.chart).peakPerSec}`);
});

for (const [W, H] of ARENAS) {
  test(`NORMAL survivable without dashing and escapable after every telegraph on ${W}×${H}`, () => {
    const r = simulateReachability(NORMAL.chart, { W, H, beatSec });
    assert.ok(r.ok, r.ok ? '' : `unavoidable at ${r.failAt?.toFixed(2)}s: ${r.active?.join(', ')}`);
    assert.ok(r.minSafeFrac > 0.35, `safe area ${r.minSafeFrac}`);
    assert.deepEqual(checkEscape(NORMAL.chart, { W, H, beatSec }).errors, []);
  });
}

test('HARD / EXPERT: after every telegraph, worst-case spot can walk out (no dash) on 11 fields', () => {
  for (const d of [HARD, EXPERT]) {
    for (const [W, H] of VALIDATE_FIELDS) {
      assert.deepEqual(checkEscape(d.chart, { W, H, beatSec }).errors, [], `${d.label} ${W}×${H}`);
    }
  }
});

test('bar 64.0 clears the stage; all 7 sections carry space and text events', () => {
  for (const d of TRACK.difficulties) {
    const clear = d.chart.find(e => e.type === 'clear');
    assert.equal(clear.cue, 'last-note');
    assert.ok(Math.abs(clear.tHit - TRACK.clearAt) < 1e-9);
  }
  for (const [b, s] of [[1, 0], [9, 0], [17, 0], [33, 0], [41, 0], [49, 0], [57, 0], [61, 0]]) {
    assert.ok(NORMAL.chart.some(e => e.type === 'space' && e.at[0] === b && e.at[1] === s), `space ${b}:${s}`);
    assert.ok(NORMAL.chart.some(e => e.type === 'text' && e.at[0] === b && e.at[1] === s), `text ${b}:${s}`);
  }
});

// ---------------------------------------------------------------- PULSE SYNC (HOLD NODE & ECHO LINK)
test('generated rhythm data is current (rebuild: node tools/build-rhythm.mjs afterlight)', () => {
  for (const s of sources()) {
    assert.equal(RHYTHM_DATA.difficulties[s.id].key, stageKey(s.chart, s.notes), s.id);
    assert.deepEqual(RHYTHM_DATA.difficulties[s.id].yielded, [], `${s.id}: no note had to yield`);
  }
});

test('mapping: melody → NODE/HOLD, bell → ECHO LINK, arp → SIGNAL CHAIN, ghost snare → EXPERT GHOST CHAIN, kick → PHASE BREAK', () => {
  for (const d of TRACK.difficulties) {
    for (const n of d.rhythm) {
      const source = score[n.cue] ?? score.drums[n.cue];
      assert.ok(source.some(e => e.pos === n.beat * 4), n.id);
      if (n.type === 'node' || n.type === 'hold') {
        assert.equal(n.cue, 'melody', n.id);
        assert.equal(source.find(e => e.pos === n.beat * 4).midi, n.midi, n.id);
      }
      if (n.type === 'hold') {
        assert.ok(n.len >= 1.0 && n.endAt > n.at, `${n.id} has valid hold duration`);
      }
      if (n.type === 'phase') assert.equal(n.cue, 'kick', n.id);
      if (n.type === 'chain') assert.ok(['arp', 'bell', 'snare'].includes(n.cue), n.id);
    }
  }
  const holds = d => d.rhythm.filter(n => n.type === 'hold');
  assert.ok(holds(NORMAL).length >= 12 && holds(NORMAL).every(n => n.len <= 2.0 + 1e-6), 'NORMAL solo holds ≤ 2 beats');
  assert.ok(holds(HARD).length >= 12 && holds(EXPERT).length >= 12);

  const echoes = d => d.rhythm.filter(n => n.type === 'chain' && n.echo === true && n.cue === 'bell');
  assert.equal(echoes(NORMAL).length, 0, 'NORMAL stays free of ECHO LINK chains');
  assert.ok(echoes(HARD).length >= 20 && echoes(EXPERT).length > echoes(HARD).length, 'HARD/EXPERT carry bell ECHO LINKs');

  const ghosts = d => d.rhythm.filter(n => n.type === 'chain' && n.cue === 'snare');
  assert.equal(ghosts(NORMAL).length, 0);
  assert.equal(ghosts(HARD).length, 0);
  assert.ok(ghosts(EXPERT).length >= 8, 'EXPERT carries breakbeat ghost chains');
});

for (const d of TRACK.difficulties) {
  test(`${d.label}: notes never overlap, stay walkable (including after HOLD), and follow the pitch contour`, () => {
    for (const [w, h] of TEST_FIELDS) {
      const rect = arenaRect(w, h);
      for (let i = 1; i < d.rhythm.length; i++) {
        const a = d.rhythm[i - 1], b = d.rhythm[i];
        if (a.type === 'phase' || b.type === 'phase') continue;
        const [ax, ay] = toPx(rect, a.x, a.y), [bx, by] = toPx(rect, b.x, b.y);
        const dist = Math.hypot(bx - ax, by - ay);
        const gap = b.at - (a.endAt ?? a.at);
        assert.ok(dist >= NODE_RADIUS * 2 + 8, `${a.id}→${b.id} ${dist.toFixed(0)} px on ${w}×${h}`);
        assert.ok(gap > 0 && dist <= WALK_SPEED * gap + NODE_RADIUS * 2, `${a.id}→${b.id} unreachable on ${w}×${h}`);
      }
    }
    let agree = 0, total = 0;
    for (let i = 1; i < d.rhythm.length; i++) {
      const a = d.rhythm[i - 1], b = d.rhythm[i];
      if ((a.type !== 'node' && a.type !== 'hold') || (b.type !== 'node' && b.type !== 'hold')) continue;
      if (Math.abs(b.midi - a.midi) < 3) continue;
      total++;
      if (Math.sign(b.midi - a.midi) === Math.sign(a.y - b.y)) agree++;
    }
    assert.ok(total > 15 && agree / total >= 0.75, `contour ${agree}/${total}`);
  });

  test(`${d.label}: a no-hit full-PERFECT + all-HOLD route exists on every test field (1,000,000 S reachable)`, () => {
    const holdTotal = d.rhythm.filter(n => n.type === 'hold').length;
    for (const [w, h] of TEST_FIELDS) {
      const r = perform({ ...TRACK, chart: d.chart, rhythm: d.rhythm }, arenaRect(w, h));
      assert.equal(r.result.hits, 0, `${w}×${h}`);
      assert.equal(r.result.counts.PERFECT, d.rhythm.length, `${w}×${h}`);
      assert.equal(r.result.holds, holdTotal, `${w}×${h}: all holds completed`);
      assert.equal(r.result.holdTotal, holdTotal, `${w}×${h}`);
      assert.equal(r.result.score, 1_000_000, `${w}×${h}`);
      assert.equal(r.result.rank, 'S', `${w}×${h}`);
    }
  });

  test(`${d.label}: a consistently late player (+70 ms) connects every note & hold and is told LATE`, () => {
    const r = perform({ ...TRACK, chart: d.chart, rhythm: d.rhythm }, arenaRect(390, 664), undefined, { lateMs: 70 });
    assert.equal(r.result.counts.MISS, 0);
    assert.equal(r.result.holds, r.result.holdTotal);
    assert.ok(r.result.late >= d.rhythm.length * 0.9);
  });
}

test('NORMAL stays inside a human thumb budget (180 ms reaction, 360 px/s) on every field', () => {
  for (const [w, h] of TEST_FIELDS) {
    const rect = arenaRect(w, h);
    for (let i = 1; i < NORMAL.rhythm.length; i++) {
      const a = NORMAL.rhythm[i - 1], b = NORMAL.rhythm[i];
      if (a.type === 'phase' || b.type === 'phase') continue;
      const [ax, ay] = toPx(rect, a.x, a.y), [bx, by] = toPx(rect, b.x, b.y);
      const dist = Math.hypot(bx - ax, by - ay);
      const avail = b.at - (a.endAt ?? a.at) - 0.18;
      assert.ok(avail > 0 && dist <= 360 * avail + NODE_RADIUS * 2, `NORMAL thumb budget ${a.id}→${b.id} on ${w}×${h}`);
    }
  }
});

test('difficulty ladder: Lv5 / Lv8 / Lv11, ascending notes, shorter warnings, 4 / 6 / 8 PHASE BREAKs', () => {
  assert.deepEqual(TRACK.difficulties.map(d => d.level), [5, 8, 11]);
  assert.ok(NORMAL.rhythm.length < HARD.rhythm.length && HARD.rhythm.length < EXPERT.rhythm.length);
  const warn = d => Math.min(...d.rhythm.map(r => r.at - r.warnAt));
  assert.ok(warn(NORMAL) > warn(HARD) && warn(HARD) > warn(EXPERT));
  assert.deepEqual(TRACK.difficulties.map(d => d.rhythm.filter(r => r.type === 'phase').length), [4, 6, 8]);
});

// ---------------------------------------------------------------- runtime + visual/theme integration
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
  test(`runtime playthrough clears AFTERLIGHT ${d.label} at mobile field size`, () => {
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

test('AFTERLIGHT theme, paper ground, album/result art, audio duration, and B♭ major feedback root', () => {
  assert.deepEqual(validateTheme(TRACK.theme), []);
  assert.equal(TRACK.theme.ground, 'paper');
  assert.equal(TRACK.theme.hazard, '#FF1E56', 'hazards remain shared hot pink');
  assert.ok(contrast(TRACK.theme.ink, TRACK.theme.paper) >= 12);
  assert.equal(typeof ALBUM_ART.afterlight, 'function');
  const pen = new SvgPen(540, 675);
  resultPoster(pen, 540, 675, 1e9, {
    track: TRACK.id, title: TRACK.title, no: TRACK.no, accent: TRACK.theme.accent,
    rank: 'S', score: 1_000_000, syncRate: 1, accuracy: 1, maxCombo: NORMAL.rhythm.length,
    cleared: true, noHit: true, difficulty: 'NORMAL', level: 5, holds: 20, holdTotal: 20,
    counts: { PERFECT: NORMAL.rhythm.length, GREAT: 0, GOOD: 0, MISS: 0 },
  });
  assert.match(pen.svg(), /MEMORY RESTORED 18\/18/);
  assert.ok(Math.abs(TRACK.endAt - TRACK.audio.songSec) < 1e-5);
  assert.equal(TRACK.sfxRoot(0), 58, 'B♭3 consonant major feedback');
  assert.deepEqual(
    TRACK.sections.map(s => s.id),
    ['dawn', 'glow', 'light-a', 'afterimage', 'ascent', 'light-b', 'fade'],
  );
  // Every section renders on paper ground with zero full-screen flash inversion
  for (const s of TRACK.sections) {
    assert.equal(TRACK.presentation.scheme(s), 'paper', `${s.id} uses paper ground`);
  }
  assert.equal(TRACK.presentation.invertAt, undefined, 'zero full-screen luminance inversion flashes');
});
