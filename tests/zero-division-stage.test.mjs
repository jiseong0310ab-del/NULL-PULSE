// TRACK 04 — ZERO DIVISION: three independent DIVISION ZONE charts (E2) on the odd-meter tempo map
// (E1), PULSE SYNC selection, fairness on every field, the reassembly, the remaster link between
// the chart and the audio, and the dark-ground presentation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { TRACK, CHART_VERSION } from '../src/tracks/zero-division/track.js';
import { sources } from '../src/tracks/zero-division/stage-source.js';
import { RHYTHM_DATA } from '../src/tracks/zero-division/rhythm-data.js';
import { AUDIO_META } from '../src/tracks/zero-division/audio-meta.js';
import { MANIFEST } from '../src/tracks/zero-division/manifest.js';
import { ART } from '../src/tracks/zero-division/art.js';
import { buildScore, sectionAtBar } from '../src/tracks/zero-division/score.js';
import { checkSync, checkTelegraphs, checkEscape, checkCoverage, checkZones } from '../src/chart/validate.js';
import { arenaRect, toPx, isZone } from '../src/chart/geometry.js';
import { stageKey } from '../src/chart/rhythm-key.js';
import { TEST_FIELDS } from '../src/chart/rhythm-voicing.js';
import { NODE_RADIUS } from '../src/engine/pulse-sync.js';
import { WALK_SPEED } from '../src/engine/stage.js';
import { perform } from './helpers/rhythm-route.mjs';
import { validateTheme, contrast } from '../src/render/theme.js';
import { artProblems, installTrackArt } from '../src/render/track-art.js';
import { resultPoster } from '../src/render/posters.js';
import { SvgPen } from '../src/render/pen.js';

const score = buildScore(), tempo = TRACK.tempo, beatSec = tempo.spb(0);
const [NORMAL, HARD, EXPERT] = TRACK.difficulties;
const FIELDS = [
  [320, 418], [375, 517], [390, 613], [430, 689], [480, 550], [234, 300],
  [430, 760], [375, 553], [390, 664], [390, 800], [412, 780],
];
/** Division groups: { group, at, cells, tHit, tEnd, moving }. */
const divisions = chart => {
  const m = new Map();
  for (const e of chart.filter(isZone)) {
    const g = m.get(e.group) ?? { group: e.group, at: e.at, cells: 0, tHit: e.tHit, tEnd: e.tEnd, moving: false };
    g.cells++; g.moving ||= !!e.move; m.set(e.group, g);
  }
  return [...m.values()].sort((a, b) => a.tHit - b.tHit);
};

// ---------------------------------------------------------------- attack charts
test('three independent charts: every cue on a real note, telegraphs per level, nothing after the last D', () => {
  for (const d of TRACK.difficulties) {
    assert.deepEqual(checkSync(d.chart, score), [], d.id);
    assert.deepEqual(checkTelegraphs(d.chart, d), [], d.id);
    const hazards = d.chart.filter(e => e.hazard);
    assert.ok(hazards.length >= 60, `${d.id} keeps a real attack chart (${hazards.length})`);
    assert.ok(hazards.every(e => e.tEnd <= TRACK.clearAt + 1e-9), `${d.id}: hazard after the last note`);
    assert.ok(hazards.some(isZone) && hazards.some(e => e.type === 'laser'), d.id);
  }
  assert.equal(new Set(TRACK.difficulties.map(d => d.chart)).size, 3);
  // a division is compared whole (its moment and its set of lethal cells): two 8-way divisions on
  // the same downbeat share most cells even when they leave different cells open
  const sig = d => {
    const out = new Set(d.chart.filter(e => e.hazard && !isZone(e)).map(e => `${e.at.join('.')}:${e.type}:${e.x}:${e.y}`));
    const groups = new Map();
    for (const e of d.chart.filter(isZone)) groups.set(e.group, [...(groups.get(e.group) ?? []), `${e.x.toFixed(3)},${e.y.toFixed(3)},${e.w.toFixed(3)},${e.h.toFixed(3)}`]);
    for (const [g, cells] of groups) out.add(`${d.chart.find(e => e.group === g).at.join('.')}:zone:${cells.sort().join('|')}`);
    return out;
  };
  const shared = (a, b) => [...sig(a)].filter(x => sig(b).has(x)).length / sig(a).size;
  assert.ok(shared(HARD, NORMAL) < 0.25 && shared(EXPERT, NORMAL) < 0.25 && shared(EXPERT, HARD) < 0.3,
    `independent authoring ${shared(HARD, NORMAL).toFixed(2)} ${shared(EXPERT, NORMAL).toFixed(2)} ${shared(EXPERT, HARD).toFixed(2)}`);
});

test('DIVISION ZONE ladder: NORMAL ≤ 4 cells, HARD eighths with snare counter-cuts, EXPERT moving safe zones', () => {
  const n = divisions(NORMAL.chart), h = divisions(HARD.chart), x = divisions(EXPERT.chart);
  assert.ok(n.length >= 20 && n.every(g => g.cells <= 3 && !g.moving), 'NORMAL: halves and quarters (≤ 3 lethal of 4), static');
  assert.ok(h.some(g => g.cells === 6), 'HARD: 8-way divisions (6 of 8 lethal)');
  assert.ok(HARD.chart.filter(e => e.hazard && e.type === 'laser' && e.cue === 'snare').length >= 10, 'HARD: compound kick division + snare cut');
  assert.ok(x.filter(g => g.moving).length >= 8, 'EXPERT: the safe zone moves');
  assert.ok(EXPERT.chart.some(e => e.hazard && e.type === 'laser' && e.slide), 'EXPERT: sliding cuts in 5/8');
  assert.deepEqual(TRACK.difficulties.map(d => d.rhythm.filter(r => r.type === 'phase').length), [4, 6, 8]);
});

test('every division is fair on all 11 fields: ≤ 75 % lethal, an open cell ≥ 44 px, reachable from anywhere', () => {
  for (const d of TRACK.difficulties) {
    for (const [W, H] of FIELDS) {
      assert.deepEqual(checkCoverage(d.chart, { W, H, beatSec, cell: 10 }).errors, [], `${d.id} coverage ${W}×${H}`);
      assert.deepEqual(checkZones(d.chart, { W, H, beatSec }).errors, [], `${d.id} open cell ${W}×${H}`);
      assert.deepEqual(checkEscape(d.chart, { W, H, beatSec }).errors, [], `${d.id} escape ${W}×${H}`);
    }
  }
});

test('odd meter: DIVISION (49–64) divides on the 7/8 downbeats, positions come from the tempo map', () => {
  for (const d of TRACK.difficulties) {
    const odd = divisions(d.chart).filter(g => g.at[0] >= 49 && g.at[0] <= 64);
    assert.ok(odd.length >= 7, d.id);
    for (const g of odd) {
      assert.equal(tempo.beatsInBar(g.at[0]), 3.5, `${d.id} ${g.at}: on a 7/8 bar`);
      assert.equal(g.at[1], 0, `${d.id} ${g.at}: on the downbeat`);
      assert.ok(Math.abs(g.tHit - tempo.posToSec(g.at[0], 0)) < 1e-9);
    }
  }
});

test('NULL (65–72) is empty; the reassembly closes the field before S is whole on bar 88', () => {
  const lethalAt = (d, t) => d.chart.filter(e => e.hazard && t >= e.tHit && t < e.tEnd);
  for (const d of TRACK.difficulties) {
    const nul = d.chart.filter(e => e.hazard && e.tEnd > tempo.posToSec(65) && e.tHit < tempo.posToSec(73));
    assert.deepEqual(nul.map(e => e.at.join('.')), [], `${d.id}: no attack in NULL`);
    const climax = divisions(d.chart).filter(g => g.at[0] >= 86 && g.at[0] <= 87);
    assert.ok(climax.length >= 2, d.id);
    for (let i = 1; i < climax.length; i++) assert.ok(climax[i].cells < climax[i - 1].cells, `${d.id}: fewer cells every step`);
    assert.ok(divisions(d.chart).every(g => g.at[0] < 88), `${d.id}: bar 88 is whole`);
    assert.deepEqual(lethalAt(d, tempo.posToSec(88, 1)), [], `${d.id}: nothing lethal as S gathers`);
  }
});

// ---------------------------------------------------------------- PULSE SYNC
test('generated rhythm data is current, nothing yielded, no attack rested (rebuild: node tools/build-rhythm.mjs zero-division)', () => {
  for (const s of sources()) {
    const data = RHYTHM_DATA.difficulties[s.id];
    assert.equal(data.key, stageKey(s.chart, s.notes), s.id);
    assert.deepEqual(data.yielded, [], s.id);
    assert.deepEqual(data.rested, [], s.id);
  }
});

test('note counts: NORMAL 140±15, HARD 210±20, EXPERT 270±25, ascending; shorter warnings up the ladder', () => {
  const [a, b, c] = TRACK.difficulties.map(d => d.rhythm.length);
  assert.ok(a >= 125 && a <= 155, `NORMAL ${a}`);
  assert.ok(b >= 190 && b <= 230, `HARD ${b}`);
  assert.ok(c >= 245 && c <= 295, `EXPERT ${c}`);
  assert.ok(a < b && b < c);
  assert.deepEqual(TRACK.difficulties.map(d => d.level), [7, 10, 12]);
  assert.deepEqual(MANIFEST.levels, [7, 10, 12]);
  const warn = d => Math.min(...d.rhythm.map(r => r.at - r.warnAt));
  assert.ok(warn(NORMAL) > warn(HARD) && warn(HARD) > warn(EXPERT));
});

test('every note is a note of the score, on its beat; the last node is the last D at the clear', () => {
  const sourceOf = cue => ({ melody: score.melody, piano: score.piano, arp: score.arp, snare: score.drums.snare, kick: score.drums.kick, 'last-note': [score.lastNote] }[cue]);
  for (const d of TRACK.difficulties) {
    for (const n of d.rhythm) {
      const list = sourceOf(n.cue);
      assert.ok(list, `${n.id}: cue ${n.cue}`);
      const hit = list.find(e => Math.abs(e.pos - n.beat * 4) < 1e-6);
      assert.ok(hit, `${n.id}: no ${n.cue} note at beat ${n.beat}`);
      if (n.cue === 'melody') assert.equal(hit.midi, n.midi, n.id);
      if (n.type === 'hold') assert.ok(n.len >= 1 && n.endAt > n.at, n.id);
    }
    const last = d.rhythm.at(-1);
    assert.equal(last.cue, 'last-note');
    assert.ok(Math.abs(last.at - TRACK.clearAt) < 1e-9);
    // the line of the odd meter: DIVISION notes sit on eighth-note steps of the 7/8 · 5/8 bars
    for (const n of d.rhythm.filter(r => sectionAtBar(tempo.beatToPos(r.beat).bar)?.id === 'division')) {
      const { step } = tempo.beatToPos(n.beat);
      assert.ok(Number.isInteger(step), `${n.id}: on a step`);
    }
  }
});

test('no note asks the player to stand anywhere while a division is lethal', () => {
  for (const d of TRACK.difficulties) {
    for (const g of divisions(d.chart)) {
      const inside = d.rhythm.filter(n => n.type !== 'phase' && n.at > g.tHit - 1e-6 && n.at < g.tEnd + 1e-6);
      assert.deepEqual(inside.map(n => n.id), [], `${d.id} ${g.group}`);
    }
  }
});

for (const d of TRACK.difficulties) {
  test(`${d.label}: notes never overlap and stay walkable on every test field`, () => {
    for (const [w, h] of TEST_FIELDS) {
      const rect = arenaRect(w, h);
      for (let i = 1; i < d.rhythm.length; i++) {
        const a = d.rhythm[i - 1], b = d.rhythm[i];
        if (a.type === 'phase' || b.type === 'phase') continue;
        const [ax, ay] = toPx(rect, a.x, a.y), [bx, by] = toPx(rect, b.x, b.y);
        const dist = Math.hypot(bx - ax, by - ay), gap = b.at - (a.endAt ?? a.at);
        assert.ok(dist >= NODE_RADIUS * 2 + 8, `${a.id}→${b.id} ${dist.toFixed(0)} px on ${w}×${h}`);
        assert.ok(gap > 0 && dist <= WALK_SPEED * gap + NODE_RADIUS * 2, `${a.id}→${b.id} unreachable on ${w}×${h}`);
      }
    }
  });

  test(`${d.label}: a no-hit full-PERFECT + all-HOLD route exists on every test field (1,000,000 S)`, () => {
    const holdTotal = d.rhythm.filter(n => n.type === 'hold').length;
    for (const [w, h] of TEST_FIELDS) {
      const r = perform({ ...TRACK, chart: d.chart, rhythm: d.rhythm }, arenaRect(w, h));
      assert.equal(r.result.hits, 0, `${w}×${h}`);
      assert.equal(r.result.counts.PERFECT, d.rhythm.length, `${w}×${h}`);
      assert.equal(r.result.holds, holdTotal, `${w}×${h}`);
      assert.equal(r.result.score, 1_000_000, `${w}×${h}`);
      assert.equal(r.result.rank, 'S', `${w}×${h}`);
    }
  });

  test(`${d.label}: a consistently late player (+70 ms) connects every note and is told LATE`, () => {
    const r = perform({ ...TRACK, chart: d.chart, rhythm: d.rhythm }, arenaRect(390, 664), undefined, { lateMs: 70 });
    assert.equal(r.result.counts.MISS, 0);
    assert.equal(r.result.holds, r.result.holdTotal);
    assert.ok(r.result.late >= d.rhythm.length * 0.9);
  });
}

// ---------------------------------------------------------------- remaster readiness
test('the chart is bound to the audio it was synced to (a re-render without a re-sync fails here)', () => {
  const mp3 = readFileSync(new URL(`../${AUDIO_META.file}`, import.meta.url));
  const hash = createHash('sha256').update(mp3).digest('hex').slice(0, 16);
  assert.equal(AUDIO_META.mp3Sha256_16, hash, 'audio-meta matches the committed audio');
  assert.equal(CHART_VERSION.audio, hash, 'charts were synced against this audio — re-validate sync, then bump CHART_VERSION');
  assert.ok(Number.isInteger(CHART_VERSION.chart) && CHART_VERSION.chart >= 1);
  assert.equal(TRACK.chartVersion, CHART_VERSION);
  assert.ok(Math.abs(TRACK.endAt - AUDIO_META.songSec) < 1e-5, 'tempo map length = audio song length');
  assert.equal(tempo.totalBeats(TRACK.bars), MANIFEST.beats);
});

// ---------------------------------------------------------------- presentation, theme, art
test('ZERO DIVISION theme, dark ground without inversion, art module, result poster, D feedback root', () => {
  assert.deepEqual(validateTheme(TRACK.theme), []);
  assert.equal(TRACK.theme, MANIFEST.theme);
  assert.equal(TRACK.theme.accent, '#2F5BFF');
  assert.equal(TRACK.theme.hazard, '#FF1E56', 'hazards remain shared hot pink');
  assert.ok(contrast(TRACK.theme.accent, TRACK.theme.ink) >= 3, 'blue details legible on ink');
  for (const s of TRACK.sections) assert.equal(TRACK.presentation.scheme(s), 'dark', s.id);
  assert.equal(TRACK.presentation.invertAt, undefined, 'no full-screen inversion');
  assert.deepEqual(TRACK.sections.map(s => s.id), ['init', 'quotient', 'remainder', 'divide', 'division', 'null', 'zero', 'outro']);
  assert.deepEqual(artProblems(ART), []);
  installTrackArt(TRACK.id, ART);
  const pen = new SvgPen(540, 675);
  resultPoster(pen, 540, 675, 1e9, {
    track: TRACK.id, title: TRACK.title, no: TRACK.no, accent: TRACK.theme.accent,
    rank: 'S', score: 1_000_000, syncRate: 1, accuracy: 1, maxCombo: NORMAL.rhythm.length,
    cleared: true, noHit: true, difficulty: 'NORMAL', level: 7,
    counts: { PERFECT: NORMAL.rhythm.length, GREAT: 0, GOOD: 0, MISS: 0 },
  });
  assert.match(pen.svg(), /S 4\/4/);
  const f = new SvgPen(540, 675);
  resultPoster(f, 540, 675, 1e9, { track: TRACK.id, title: TRACK.title, no: TRACK.no, accent: TRACK.theme.accent, rank: 'F', score: 120_000, syncRate: 0.1, accuracy: 0.2, counts: { PERFECT: 10, GREAT: 0, GOOD: 0, MISS: 50 } });
  assert.match(f.svg(), /UNDEFINED/);
  assert.equal(TRACK.sfxRoot(0), 62, 'D4 feedback root');
});
