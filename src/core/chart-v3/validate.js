// RE:BIRTH ergonomics validator (card RB1-04, C_GAMEPLAY.md §2, §3, §5.4, §6, §9).
// "Hard because of the music", never "hard because the chart is unfair": every rule here turns a
// fairness clause of the gameplay spec into a check. Limits are starting values (HYPOTHESIS) and
// are exported so playtests (RB1-07) can retune them in one place.
import { parseChartV3, isHead, CHORD_TOLERANCE } from './schema.js';
import { JUDGE_DEFAULTS, cursorAt } from '../judge/judge.js';
import { noteBounds, playDistance, PLAYFIELD_ASPECT } from '../playfield.js';

const ALL = ['tap', 'chord', 'hold', 'trace', 'stream'];
/** Per-difficulty limits. density = heads per second (C §9); handSpeed in play heights per second. */
export const DIFFICULTY_RULES = Object.freeze({
  easy: { types: ['tap', 'hold'], maxSimul: 1, density: [0.8, 1.5], handSpeed: 2.0, crossing: 'error', maxTraceMs: 0 },
  normal: { types: ['tap', 'chord', 'hold', 'stream', 'trace'], maxSimul: 2, density: [1.5, 2.5], handSpeed: 3.0, crossing: 'error', maxTraceMs: 1200 },
  hard: { types: ALL, maxSimul: 2, density: [2.5, 4.0], handSpeed: 4.5, crossing: 'warning', maxTraceMs: Infinity },
  expert: { types: ALL, maxSimul: 3, maxSimulT: 4, density: [4.0, 6.5], handSpeed: 6.0, crossing: 'warning', maxTraceMs: Infinity },
  master: { types: ALL, maxSimul: 4, maxSimulT: 4, density: null, handSpeed: 8.0, crossing: 'warning', maxTraceMs: Infinity },
});
export const ERGONOMICS = Object.freeze({
  handZones: Object.freeze({ left: 0.4, right: 0.6 }),   // C §2.3 hypothesis 40 / 20 / 40
  topBand: 0.15, topRepeatMs: 750,                        // C §6.4
  occlusionRadius: 3, occlusionMs: 300, occlusionSide: 'inward', // C §5.4 (side as written; RB1-07 checks)
  traceMaxSpeed: 4.0,                                     // heights / s  (screen height per 0.25 s, C §3.5)
  traceMinCurveRadius: 1.0,                               // × judge radius (warning)
  restBars: 32, restGapBars: 1,                           // C §6.6
  topDifficulties: Object.freeze(['expert', 'master']),   // only these may mark T-stance patterns (Q-02)
});

const near = (a, b, tol) => Math.abs(a - b) <= tol;

/**
 * @param {object} json raw np-chart-3
 * @param {{judge?: object, rules?: object}} [o]
 * @returns {{ok:boolean, errors:object[], warnings:object[], stats:object, chart:object|null}}
 */
export function validateChartV3(json, { judge = {}, rules = {} } = {}) {
  const { chart, errors: schemaErrors } = parseChartV3(json);
  const errors = schemaErrors.map(e => ({ ...e, severity: 'error', ids: e.id == null ? [] : [e.id] })), warnings = [];
  if (!chart) return { ok: false, errors, warnings, stats: null, chart: null };
  const s = { ...JUDGE_DEFAULTS, ...judge }, E = { ...ERGONOMICS, ...rules }, R = s.radius, A = s.aspect ?? PLAYFIELD_ASPECT;
  const D = DIFFICULTY_RULES[chart.difficulty];
  const add = (severity, rule, ids, at, message) => (severity === 'error' ? errors : warnings).push({ rule, severity, ids: [...ids], at, message });
  const dist = (a, b) => playDistance(a[0], a[1], b[0], b[1], A);
  const notes = chart.notes, heads = notes.filter(isHead), stance = chart.playfield.stance;
  const chordById = new Map(chart.chords.map(c => [c.id, c]));
  const stanceOf = n => n.stance ?? (n.chord ? chordById.get(n.chord)?.stance : null) ?? stance;

  // Note types per difficulty (C §9) and T-stance patterns only at the top (Q-02).
  for (const n of notes) {
    if (!D.types.includes(n.type)) add('error', 'E-TYPE', [n.id], n.t, `${n.type.toUpperCase()} is not used in ${chart.difficulty.toUpperCase()} (C §9)`);
    if (n.type === 'trace' && n.end - n.t > D.maxTraceMs) add('error', 'E-TRACE-LENGTH', [n.id], n.t, `TRACE of ${n.end - n.t} ms is too long for ${chart.difficulty.toUpperCase()} (max ${D.maxTraceMs} ms)`);
    if ((n.stance === 'T' || stance === 'T') && !E.topDifficulties.includes(chart.difficulty)) add('error', 'E-STANCE', [n.id], n.t, 'table (T) patterns are only allowed in the top difficulty; every lower chart must be playable with two thumbs (Q-02)');
    if (n.type !== 'chord' && n.role == null) add('warning', 'W-ROLE', [n.id], n.t, 'note has no musical role tag (H-01)');
  }

  // Edge margins (C §2.2) for every position a finger must reach.
  const b = noteBounds(R, A);
  for (const n of notes) {
    if (n.type === 'chord') continue;
    const pts = n.type === 'trace' ? n.path : n.type === 'stream' ? n.points : [[n.x, n.y, n.t]];
    for (const [x, y] of pts) if (x < b.x0 - 1e-9 || x > b.x1 + 1e-9 || y < b.y0 - 1e-9 || y > b.y1 + 1e-9) {
      add('error', 'E-MARGIN', [n.id], n.t, `position ${x.toFixed(3)}, ${y.toFixed(3)} is inside the edge margin (C §2.2)`); break;
    }
  }

  // Overlap (C §4.4 / §6.3): different heads whose windows overlap must not share judge area.
  const win = 2 * s.good;
  for (let i = 0; i < heads.length; i++) for (let j = i + 1; j < heads.length && heads[j].t - heads[i].t <= win; j++) {
    const a = heads[i], c = heads[j];
    if (dist([a.x, a.y], [c.x, c.y]) < 2 * R) add('error', 'E-OVERLAP', [a.id, c.id], c.t, `judge areas overlap while both windows are open (${Math.round(c.t - a.t)} ms apart)`);
  }

  // Simultaneous inputs (C §6.5): heads struck together + fingers already busy.
  const busy = notes.filter(n => n.type === 'hold' || n.type === 'trace' || n.type === 'stream');
  let peak = 0;
  for (let i = 0; i < heads.length;) {
    let j = i; while (j + 1 < heads.length && near(heads[j + 1].t, heads[i].t, CHORD_TOLERANCE)) j++;
    const group = heads.slice(i, j + 1), t = group[0].t;
    const holding = busy.filter(n => n.t < t - CHORD_TOLERANCE && n.end > t && !group.includes(n));
    const count = group.length + holding.length; peak = Math.max(peak, count);
    const tStance = group.some(n => stanceOf(n) === 'T');
    const limit = tStance && D.maxSimulT ? D.maxSimulT : D.maxSimul;
    if (count > limit) add('error', 'E-SIMUL', [...group, ...holding].map(n => n.id), t, `${count} simultaneous inputs (max ${limit} in ${chart.difficulty.toUpperCase()})`);
    // Crossing (C §6.2): a left-hand note to the right of a right-hand note at the same moment.
    const at = [...group.map(n => [n, n.x]), ...holding.map(n => [n, n.type === 'trace' ? cursorAt(n.path, t)[0] : n.type === 'stream' ? cursorAt(n.points, t)[0] : n.x])];
    for (const [l, lx] of at) for (const [r, rx] of at) if (l.hand === 'L' && r.hand === 'R' && lx > rx) {
      add(D.crossing, D.crossing === 'error' ? 'E-CROSS' : 'W-CROSS', [l.id, r.id], t, 'hands cross: the left-hand note is right of the right-hand note (C §6.2)');
    }
    i = j + 1;
  }

  // CHORD shape in the two-thumb stance (C §3.3): two notes = one per hand zone; 3+ = top difficulty T only.
  const byId = new Map(notes.map(n => [n.id, n]));
  for (const c of chart.chords) {
    const m = c.members.map(id => byId.get(id));
    if (m.length >= 3) {
      if (!(E.topDifficulties.includes(chart.difficulty) && stanceOf(c) === 'T')) add('error', 'E-CHORD-SIZE', [c.id], c.t, `${m.length}-note CHORD needs a top difficulty and a T-stance mark (C §3.3)`);
    } else if (stanceOf(c) === 'H') {
      const left = m.filter(n => n.x < E.handZones.left).length, right = m.filter(n => n.x > E.handZones.right).length;
      if (left !== 1 || right !== 1) add('error', 'E-CHORD-HANDS', [c.id], c.t, 'a 2-note CHORD needs one note in the left zone and one in the right zone (C §3.3)');
    }
  }

  // Per hand: busy overlap and travel speed (C §6.1).
  for (const hand of ['L', 'R']) {
    const seq = notes.filter(n => n.type !== 'chord' && n.hand === hand).sort((a, c) => a.t - c.t || a.id - c.id);
    for (let i = 1; i < seq.length; i++) {
      const p = seq[i - 1], n = seq[i];
      if (n.t < p.end - 1e-9) { add('error', 'E-HAND-BUSY', [p.id, n.id], n.t, `${hand} hand is still on note ${p.id} until ${Math.round(p.end)} ms`); continue; }
      const pEnd = p.type === 'trace' ? p.path.at(-1) : p.type === 'stream' ? p.points.at(-1) : [p.x, p.y];
      const gap = (n.t - p.end) / 1000, d = dist(pEnd, [n.x, n.y]);
      if (d > 0 && (gap <= 0 || d / gap > D.handSpeed)) add('error', 'E-HAND-SPEED', [p.id, n.id], n.t, `${hand} hand must travel ${d.toFixed(2)} heights in ${Math.round(gap * 1000)} ms (max ${D.handSpeed}/s)`);
    }
  }

  // Top band (C §6.4): in the H stance, single notes only.
  if (stance === 'H') {
    for (let i = 1; i < heads.length; i++) {
      const p = heads[i - 1], n = heads[i];
      if (p.y < E.topBand && n.y < E.topBand && n.t - p.t <= E.topRepeatMs) add('error', 'E-TOP-EDGE', [p.id, n.id], n.t, `consecutive notes in the top ${E.topBand * 100}% band (C §6.4)`);
    }
  }

  // Occlusion (C §5.4): no new head in the cone of a finger that holds a HOLD/TRACE.
  for (const f of notes.filter(n => n.type === 'hold' || n.type === 'trace')) {
    for (const n of heads) {
      if (n === f || n.t <= f.t || n.t > f.end + E.occlusionMs) continue;
      const fp = f.type === 'trace' ? cursorAt(f.path, Math.min(n.t, f.end)) : [f.x, f.y];
      const vx = (n.x - fp[0]) * A, vy = n.y - fp[1];
      if (Math.hypot(vx, vy) >= E.occlusionRadius * R) continue;
      const toward = E.occlusionSide === 'inward' ? Math.sign(0.5 - fp[0]) : -Math.sign(0.5 - fp[0]);
      if (vy > 0 && vx * toward > 0) add('error', 'E-OCCLUSION', [f.id, n.id], n.t, `note sits under the finger holding note ${f.id} (C §5.4)`);
    }
  }

  // TRACE path limits (C §3.5).
  for (const n of notes.filter(n => n.type === 'trace')) {
    const p = n.path;
    for (let i = 1; i < p.length; i++) {
      const v = dist(p[i - 1], p[i]) / ((p[i][2] - p[i - 1][2]) / 1000);
      if (v > E.traceMaxSpeed + 1e-9) { add('error', 'E-TRACE-SPEED', [n.id], p[i][2], `cursor moves ${v.toFixed(2)} heights/s (max ${E.traceMaxSpeed})`); break; }
    }
    for (let i = 1; i + 1 < p.length; i++) {
      const a = dist(p[i - 1], p[i]), c = dist(p[i], p[i + 1]), e = dist(p[i - 1], p[i + 1]);
      const area2 = Math.abs((p[i][0] - p[i - 1][0]) * A * (p[i + 1][1] - p[i - 1][1]) - (p[i + 1][0] - p[i - 1][0]) * A * (p[i][1] - p[i - 1][1]));
      if (area2 > 1e-12 && (a * c * e) / (2 * area2) < E.traceMinCurveRadius * R) add('warning', 'W-TRACE-CURVE', [n.id], p[i][2], 'path turns tighter than the minimum curve radius (C §3.5)');
    }
  }

  // Rest (C §6.6): no run longer than restBars without a gap of restGapBars.
  const bpm = chart.tempo?.bpm, bar = bpm ? (60000 / bpm) * (chart.tempo.beatsPerBar ?? 4) : null;
  let longestRunBars = null;
  if (bar) {
    const spans = notes.filter(n => n.type !== 'chord').map(n => [n.t, n.end]).sort((a, c) => a[0] - c[0]);
    let start = spans[0][0], end = spans[0][1]; longestRunBars = 0;
    const flush = () => {
      const bars = (end - start) / bar; longestRunBars = Math.max(longestRunBars, bars);
      const exempt = (chart.sections ?? []).some(sec => sec.restExempt && (sec.bars[0] - 1) * bar <= start && sec.bars[1] * bar >= end);
      if (bars > E.restBars && !exempt) add('error', 'E-REST', [], start, `${bars.toFixed(1)} bars without a ${E.restGapBars}-bar rest (max ${E.restBars}, C §6.6)`);
    };
    for (const [t0, t1] of spans.slice(1)) { if (t0 - end >= E.restGapBars * bar) { flush(); start = t0; } end = Math.max(end, t1); }
    flush();
  } else add('warning', 'W-TEMPO', [], 0, 'no tempo.bpm: rest rule (C §6.6) not checked');

  // Density (C §9), whole chart.
  const span = (notes.at(-1).end - notes[0].t) / 1000;
  const density = span > 0 ? heads.length / span : 0;
  if (D.density && (density < D.density[0] || density > D.density[1])) add('warning', 'W-DENSITY', [], 0, `${density.toFixed(2)} notes/s is outside the ${chart.difficulty.toUpperCase()} target ${D.density[0]}–${D.density[1]} (C §9)`);

  const counts = Object.fromEntries(ALL.map(t => [t, notes.filter(n => n.type === t).length]));
  return { ok: errors.length === 0, errors, warnings, chart, stats: { counts, heads: heads.length, density, peakSimultaneous: peak, longestRunBars, durationMs: span * 1000 } };
}
