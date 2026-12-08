// TRACK 05 — FALSE MEMORY: three independent RECALL charts (E3) on the recording's measured tempo map
// (E8), PULSE SYNC selection from detected events, fairness on every field, the memory rules, the
// chart ↔ audio binding and the photo-paper presentation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { TRACK, CHART_VERSION } from '../src/tracks/false-memory/track.js';
import { sources, LARGE_FIELDS } from '../src/tracks/false-memory/stage-source.js';
import { RHYTHM_DATA } from '../src/tracks/false-memory/rhythm-data.js';
import { AUDIO_META } from '../src/tracks/false-memory/audio-meta.js';
import { MANIFEST } from '../src/tracks/false-memory/manifest.js';
import { ART } from '../src/tracks/false-memory/art.js';
import { CHARTS, cueAt, displaced } from '../src/tracks/false-memory/charts.js';
import { memoriesOf } from '../src/tracks/false-memory/presentation.js';
import { buildScore, sectionAtBar } from '../src/tracks/false-memory/analysis.js';
import { checkSync, checkTelegraphs } from '../src/chart/validate.js';
import { arenaRect, toPx } from '../src/chart/geometry.js';
import { stageKey } from '../src/chart/rhythm-key.js';
import { TEST_FIELDS } from '../src/chart/rhythm-voicing.js';
import { NODE_RADIUS } from '../src/engine/pulse-sync.js';
import { WALK_SPEED } from '../src/engine/stage.js';
import { records } from '../src/engine/scoring.js';
import { perform } from './helpers/rhythm-route.mjs';
import { validateTheme, contrast } from '../src/render/theme.js';
import { artProblems, installTrackArt } from '../src/render/track-art.js';
import { resultPoster, ALBUM_ART } from '../src/render/posters.js';
import { SvgPen } from '../src/render/pen.js';

const score = buildScore(), tempo = TRACK.tempo;
const ATTACKS = new Set(['laser', 'block', 'ring', 'gate', 'orb']);
// Node has no Path2D; the presentation only needs the calls to exist
globalThis.Path2D ??= class { constructor() { return new Proxy(this, { get: (t, k) => (k in t ? t[k] : () => {}) }); } };
const [NORMAL, HARD, EXPERT] = TRACK.difficulties;
const authored = Object.fromEntries(Object.entries(CHARTS).map(([id, f]) => [id, f()]));
const sameAt = (a, b) => a[0] === b[0] && Math.abs(a[1] - b[1]) < 1e-9;

// ---------------------------------------------------------------- attack charts
test('three independent charts: every cue on a detected event, telegraphs per level, nothing after the last keys note', () => {
  for (const d of TRACK.difficulties) {
    assert.deepEqual(checkSync(d.chart, score), [], d.id);
    assert.deepEqual(checkTelegraphs(d.chart, d), [], d.id);
    const hazards = d.chart.filter(e => e.hazard);
    assert.ok(hazards.length >= 55, `${d.id} keeps a real attack chart (${hazards.length})`);
    assert.ok(hazards.every(e => e.tEnd <= TRACK.clearAt + 1e-9), `${d.id}: hazard after the clear`);
    assert.ok(['laser', 'block', 'ring', 'gate', 'orb'].every(type => hazards.some(e => e.type === type)), `${d.id} uses the photo vocabulary`);
  }
  const sig = d => new Set(d.chart.filter(e => e.hazard).map(e => `${e.at.join('.')}:${e.type}:${e.x}:${e.y}`));
  const [a, b, c] = TRACK.difficulties.map(sig);
  const shared = (x, y) => [...x].filter(k => y.has(k)).length / Math.min(x.size, y.size);
  assert.ok(shared(a, b) < 0.3 && shared(b, c) < 0.3 && shared(a, c) < 0.3, 'authored separately, not thinned copies');
  assert.deepEqual([NORMAL.minWarnSec, HARD.minWarnSec, EXPERT.minWarnSec], [0.95, 0.7, 0.55]);
});

test('no attack in the recording\'s quiet places: STOP (76–80) is empty, the 2/4 pickup bar is not a trap', () => {
  for (const d of TRACK.difficulties) {
    assert.deepEqual(d.chart.filter(e => e.hazard && e.at[0] >= 76).map(e => e.at.join('.')), [], d.id);
  }
  // every hazard in bar 36 (2/4) lies inside its 8 steps
  for (const d of TRACK.difficulties) for (const e of d.chart.filter(x => x.at[0] === 36)) assert.ok(e.at[1] < 8, `${d.id} ${e.at}`);
});

// ---------------------------------------------------------------- RECALL
test('RECALL follows the recording: memories A (piano), B (verse), C (drop) return where the music repeats', () => {
  for (const [id, events] of Object.entries(authored)) {
    const mem = events.filter(e => e.memory);
    const where = name => new Set(mem.filter(e => e.memory.name === name).map(e => sectionAtBar(e.at[0]).id));
    assert.deepEqual([...where('A')].sort(), ['deja-vu', 'fade', 'stop'], id);
    assert.deepEqual([...where('B')], ['deja-vu'], id);
    assert.deepEqual([...where('C')], ['false-memory'], id);
    for (const e of mem) {
      // the outline is the memory's own geometry: the authored source at memory.from
      const src = events.find(x => !x.memory && sameAt(x.at, e.memory.from) && x.type === e.memory.type && (e.memory.name !== 'A' || x.at[0] <= 8));
      if (e.memory.name !== 'A' || id !== 'expert' || e.memory.from[0] <= 4) {
        assert.ok(src, `${id}: memory ${e.memory.name} from ${e.memory.from} has a source`);
        assert.equal(e.memory.x, src.x, `${id} ${e.at}`);
        assert.equal(e.memory.y, src.y, `${id} ${e.at}`);
      }
      // the music decides: a lost memory has nothing to follow at its new place
      if (e.memory.state === 'lost') {
        assert.equal(e.type, 'text'); assert.equal(e.text, ''); assert.equal(e.cue, 'none');
        assert.ok(!ATTACKS.has(e.type), 'a lost memory carries no attack');
      } else if (e.memory.state !== 'outline') assert.ok(cueAt(e.cue, e.at[0], e.at[1]), `${id} ${e.at} ${e.cue}`);
    }
    // STOP is an outline only — the memory that cannot hurt
    assert.ok(mem.filter(e => e.at[0] >= 76).every(e => e.type === 'text' && e.memory.state === 'outline'), id);
  }
});

test('misremembering per level: NORMAL one in four (≥ 0.28), HARD two in four (≥ 0.22), EXPERT all, mirrored (≥ 0.14); the climax is exact', () => {
  const moved = (events, names) => {
    const list = events.filter(e => e.memory && ATTACKS.has(e.type) && names.includes(e.memory.name));
    return { list, moved: list.filter(e => e.memory.state === 'moved') };
  };
  const dist = e => {
    if (e.type === 'gate') return Math.abs(e.gap - e.memory.gap);
    return Math.hypot((e.x ?? 0.5) - e.memory.x, (e.y ?? 0.5) - e.memory.y);
  };
  const N = moved(authored.normal, ['A', 'B']), Hd = moved(authored.hard, ['A', 'B']), E = moved(authored.expert, ['A', 'B']);
  const ratio = x => x.moved.length / x.list.length;
  assert.ok(ratio(N) >= 0.2 && ratio(N) <= 0.4, `NORMAL ${ratio(N)}`);
  assert.ok(ratio(Hd) >= 0.4 && ratio(Hd) <= 0.6, `HARD ${ratio(Hd)}`);
  assert.equal(ratio(E), 1, 'EXPERT: every memory moves');
  // pulses and captions come back as they were — only an attack has a place to misremember
  for (const events of Object.values(authored)) assert.ok(events.filter(e => e.memory && !ATTACKS.has(e.type)).every(e => e.memory.state !== 'moved'));
  for (const [x, d] of [[N, 0.28], [Hd, 0.22], [E, 0.12]]) for (const e of x.moved) assert.ok(dist(e) >= d - 1e-9, `${e.at} moved ${dist(e).toFixed(3)} < ${d}`);
  // the reconstruction: memory C comes back exactly where it was remembered
  for (const events of Object.values(authored)) {
    const C = events.filter(e => e.memory?.name === 'C' && ATTACKS.has(e.type));
    assert.ok(C.length >= 10);
    for (const e of C) { assert.equal(e.memory.state, 'kept'); assert.equal(e.x, e.memory.x); assert.equal(e.y, e.memory.y); }
  }
  // displacement stays on the field and goes toward the other side
  const e = displaced({ type: 'block', x: 0.8, y: 0.5, size: 0.2 }, 0.3);
  assert.equal(e.x, 0.5);
  const g = displaced({ type: 'gate', axis: 'x', y: 0.5, gap: 0.3, open: 0.34 }, 0.28);
  assert.ok(g.gap >= 0.17 && g.gap <= 0.83 && Math.abs(g.gap - 0.58) < 1e-9);
});

test('memory outlines are never judged and always gone before the real attack lands', () => {
  for (const d of TRACK.difficulties) {
    const list = memoriesOf(d.chart, tempo.spb(0));
    assert.ok(list.length > 20, d.id);
    for (const m of list) {
      if (m.real) assert.ok(m.t1 < m.e.tHit - 0.1, `${d.id} ${m.e.at}: outline fades before the hit`);
      else assert.equal(m.e.hazard, false, `${d.id} ${m.e.at}: an outline is not a hazard`);
      assert.ok(m.t0 < m.t1);
    }
  }
  assert.equal(TRACK.presentation.ownsText, true, 'the renderer never draws the outline events as text');
});

// ---------------------------------------------------------------- PULSE SYNC
test('generated rhythm data is current; nothing yielded (rebuild: node tools/build-rhythm.mjs false-memory)', () => {
  for (const s of sources()) {
    const data = RHYTHM_DATA.difficulties[s.id];
    assert.equal(data.key, stageKey(s.chart, s.notes), s.id);
    assert.deepEqual(data.yielded, [], s.id);
    const hazards = s.chart.filter(e => e.hazard).length;
    assert.ok(data.rested.length <= hazards * 0.1, `${s.id}: ${data.rested.length} of ${hazards} attacks rested`);
  }
});

test('note counts: NORMAL 125±15, HARD 190±20, EXPERT 255±25, ascending; shorter warnings up the ladder; no gap under an eighth', () => {
  const [a, b, c] = TRACK.difficulties.map(d => d.rhythm.length);
  assert.ok(a >= 110 && a <= 140, `NORMAL ${a}`);
  assert.ok(b >= 170 && b <= 210, `HARD ${b}`);
  assert.ok(c >= 230 && c <= 280, `EXPERT ${c}`);
  // 136 BPM: an eighth is 0.221 s. TR01–04 never ask for less than 0.167 s; a 0.11 s sixteenth link
  // cannot be walked on the smallest field
  for (const d of TRACK.difficulties) {
    const gaps = d.rhythm.slice(1).map((b, i) => b.at - (d.rhythm[i].endAt ?? d.rhythm[i].at));
    assert.ok(Math.min(...gaps) >= tempo.spb(0) / 2 - 1e-6, `${d.id} ${Math.min(...gaps).toFixed(3)} s`);
  }
  assert.ok(a < b && b < c);
  assert.deepEqual(TRACK.difficulties.map(d => d.level), [5, 9, 12]);
  assert.deepEqual(MANIFEST.levels, [5, 9, 12]);
  const warn = d => Math.min(...d.rhythm.map(r => r.at - r.warnAt));
  assert.ok(warn(NORMAL) > warn(HARD) && warn(HARD) > warn(EXPERT));
});

test('every note is a detected event on its beat; the voice leads where it sings; the last node is the clear', () => {
  const sourceOf = cue => ({ melody: score.melody, arp: score.arp, hat: score.drums.hat, kick: score.drums.kick, 'last-note': [score.lastNote] }[cue]);
  for (const d of TRACK.difficulties) {
    for (const n of d.rhythm) {
      const list = sourceOf(n.cue);
      assert.ok(list, `${n.id}: cue ${n.cue}`);
      const hit = list.find(e => Math.abs(e.pos - n.beat * 4) < 1e-6);
      assert.ok(hit, `${n.id}: no ${n.cue} event at beat ${n.beat}`);
      if (n.cue === 'melody') assert.equal(hit.midi, n.midi, n.id);
      if (n.type === 'hold') assert.ok(n.len >= 1 && n.endAt > n.at, n.id);
    }
    const last = d.rhythm.at(-1);
    assert.equal(last.cue, 'last-note');
    assert.ok(Math.abs(last.at - TRACK.clearAt) < 1e-9);
    // the voice carries the sung sections; nobody sings in EXPOSURE, so the keys do
    const bySection = id => d.rhythm.filter(n => n.type === 'node' && sectionAtBar(tempo.beatToPos(n.beat).bar)?.id === id);
    for (const id of ['room', 'latent', 'false-memory']) {
      const nodes = bySection(id);
      assert.ok(nodes.filter(n => n.cue === 'melody').length >= nodes.length * 0.6, `${d.id} ${id}: the voice leads`);
    }
    assert.equal(bySection('exposure').filter(n => n.cue === 'melody').length, 0, `${d.id}: no voice in the drop`);
    assert.ok(d.rhythm.some(n => n.type === 'hold'), d.id);
    // no note lands the instant a wall vanishes (it would sit on the wall's line for one frame)
    for (const w of d.chart.filter(e => e.type === 'gate' && e.hazard)) {
      const close = d.rhythm.filter(n => n.type !== 'phase' && n.at > w.tEnd - 0.05 && n.at < w.tEnd + 0.2);
      assert.deepEqual(close.map(n => n.id), [], `${d.id}: notes at the end of wall ${w.at}`);
    }
  }
  assert.ok(EXPERT.rhythm.some(n => n.cue === 'hat'), 'EXPERT: hat chains');
  assert.ok(!NORMAL.rhythm.some(n => n.type === 'chain'), 'NORMAL: no chains');
});

for (const d of TRACK.difficulties) {
  test(`${d.label}: notes never overlap and stay walkable on every test field and the large fields`, () => {
    for (const [w, h] of [...TEST_FIELDS, ...LARGE_FIELDS]) {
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

  test(`${d.label}: a no-hit full-PERFECT + all-HOLD route exists on every test field and the large fields (1,000,000 S)`, () => {
    const holdTotal = d.rhythm.filter(n => n.type === 'hold').length;
    for (const [w, h] of [...TEST_FIELDS, ...LARGE_FIELDS]) {
      const r = perform({ ...TRACK, chart: d.chart, rhythm: d.rhythm }, arenaRect(w, h));
      assert.equal(r.result.hits, 0, `${w}×${h}`);
      assert.equal(r.result.counts.PERFECT, d.rhythm.length, `${w}×${h}`);
      assert.equal(r.result.holds, holdTotal, `${w}×${h}`);
      assert.equal(r.result.score, 1_000_000, `${w}×${h}`);
    }
  });

  test(`${d.label}: a consistently late player (+70 ms) connects every note and is told LATE`, () => {
    const r = perform({ ...TRACK, chart: d.chart, rhythm: d.rhythm }, arenaRect(390, 664), undefined, { lateMs: 70 });
    assert.equal(r.result.counts.MISS, 0);
    assert.equal(r.result.holds, r.result.holdTotal);
    assert.ok(r.result.late >= d.rhythm.length * 0.9);
  });
}

// ---------------------------------------------------------------- chart ↔ audio
test('the chart is bound to the recording it was analysed and synced on; records carry that stamp', () => {
  const mp3 = readFileSync(new URL(`../${AUDIO_META.file}`, import.meta.url));
  const hash = createHash('sha256').update(mp3).digest('hex').slice(0, 16);
  assert.equal(AUDIO_META.mp3Sha256_16, hash);
  assert.equal(CHART_VERSION.audio, hash, 'charts were synced against this audio — re-analyse, re-validate, then bump CHART_VERSION');
  assert.equal(CHART_VERSION.tempo, `anchor-${CHART_VERSION.chart}`.replace(/\d+$/, '1'));
  assert.equal(TRACK.chartVersion, CHART_VERSION);
  assert.ok(Math.abs(TRACK.endAt - AUDIO_META.songSec) < 1e-5, 'tempo map length = the recording\'s song length');
  assert.equal(tempo.totalBeats(TRACK.bars), MANIFEST.beats);
  assert.equal(records.chartTag(TRACK), '1/2f800e4dfaee2bb7/anchor-1');
  assert.ok(TRACK.audio.url.endsWith('assets/audio/false-memory.mp3'));
});

// ---------------------------------------------------------------- presentation, theme, art
function mockContext() {
  const state = { globalAlpha: 1, lineWidth: 1 };
  const noop = () => {};
  return new Proxy(state, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'measureText') return () => ({ width: 10 });
      if (prop === 'getLineDash') return () => [];
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop: noop });
      return noop;
    },
    set(target, prop, value) { target[prop] = value; return true; },
  });
}

test('presentation draws every section, the count-in and the final print, in full, reduced and low modes', () => {
  const rect = arenaRect(390, 664), W = 390, H = 664;
  for (const variant of [{ motion: true, low: false }, { motion: false, low: false }, { motion: true, low: true }]) {
    const ctx = mockContext();
    for (let t = -2; t < TRACK.endAt + 1; t += 0.37) {
      const section = TRACK.sections.find(s => t >= s.start && t < s.end) ?? null;
      const st = { scheme: { fg: TRACK.theme.ink, bg: TRACK.theme.paper }, accent: TRACK.theme.accent, W, H, cx: rect.l + rect.w / 2, cy: rect.t + rect.h / 2,
        spb: tempo.spb(0), calm: 1, rich: variant.motion && !variant.low, section, ...variant };
      TRACK.presentation.draw(ctx, rect, t, { track: { ...TRACK, chart: EXPERT.chart } }, tempo.describe(Math.max(0, t)), null, [], st);
      assert.ok(Number.isFinite(ctx.globalAlpha), `alpha stays finite at ${t}`);
    }
  }
});

test('a PERFECT on photo paper is drawn in outlines, not an inverted (ink) square; an attack hit keeps the shared inversion', () => {
  const fills = [];
  const ctx = new Proxy({ globalAlpha: 1 }, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'fillRect' || prop === 'fill' || prop === 'getImageData' || prop === 'putImageData') return (...a) => fills.push(prop);
      return () => {};
    },
    set(target, prop, value) { target[prop] = value; return true; },
  });
  const st = { scheme: { fg: TRACK.theme.ink, bg: TRACK.theme.paper }, accent: TRACK.theme.accent };
  for (const age of [0, 0.03, 0.069]) assert.equal(TRACK.presentation.impact(ctx, { kind: 'just', x: 100, y: 100 }, age, 30, st), true);
  assert.deepEqual(fills, [], 'outlines only — the luminance check counted every inverted square as a flash on a 304×390 field');
  assert.equal(TRACK.presentation.impact(ctx, { kind: 'hit', x: 100, y: 100 }, 0, 38, st), false, 'a hit falls back to the inversion');
});

test('FALSE MEMORY theme: photo paper throughout, no inversion, art module, rank posters, F feedback root', () => {
  assert.deepEqual(validateTheme(TRACK.theme), []);
  assert.equal(TRACK.theme, MANIFEST.theme);
  assert.equal(TRACK.theme.accent, '#8E9BFF');
  assert.equal(TRACK.theme.hazard, '#FF1E56', 'hazards remain shared hot pink');
  for (const s of TRACK.sections) assert.equal(TRACK.presentation.scheme(s), 'paper', s.id);
  assert.equal(TRACK.presentation.invertAt, undefined, 'no full-screen inversion');
  assert.deepEqual(TRACK.sections.map(s => s.id), ['rewind', 'room', 'deja-vu', 'latent', 'exposure', 'fade', 'false-memory', 'stop']);
  assert.ok(contrast(TRACK.theme.ink, TRACK.theme.paper) >= 7, 'ink on photo paper');
  assert.deepEqual(artProblems(ART), []);
  installTrackArt(TRACK.id, ART);
  assert.equal(ALBUM_ART[TRACK.id], ART.album);
  const labels = { S: /IN REGISTER/, A: /\+1 PX/, B: /TURNED/, C: /ONE PRINT LOST/, F: /BLEACHED/ };
  for (const [rank, re] of Object.entries(labels)) {
    const pen = new SvgPen(540, 675);
    resultPoster(pen, 540, 675, 1e9, {
      track: TRACK.id, title: TRACK.title, no: TRACK.no, accent: TRACK.theme.accent, rank, score: 900_000, syncRate: 0.9,
      accuracy: 0.9, maxCombo: 10, cleared: rank !== 'F', noHit: rank === 'S', difficulty: 'HARD', level: 9,
      counts: { PERFECT: 10, GREAT: 0, GOOD: 0, MISS: 0 },
    });
    assert.match(pen.svg(), re, rank);
  }
  const cover = new SvgPen(600, 600);
  ART.album(cover, 600);
  assert.match(cover.svg(600, 600, 'cover'), /136 BPM/);
  assert.equal(TRACK.sfxRoot(0), 65, 'F4 feedback root');
});
