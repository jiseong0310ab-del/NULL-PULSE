// X-07 CUT: lab-only experiment (Q-01 keeps CUT out of the five note types). A CUT is a short
// slash mark; a finger must swipe across it near its time. Judged here, not by core/judge, and
// never part of chart v3. Pure.
import { gradeFor, JUDGE_DEFAULTS } from '../../src/core/judge/judge.js';
import { BEAT, LEAD_IN, LAB_BPM } from './charts.js';

/** Segment intersection parameter of p→q across a→b, or null. */
function cross(p, q, a, b) {
  const r = [q[0] - p[0], q[1] - p[1]], s = [b[0] - a[0], b[1] - a[1]], d = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(d) < 1e-12) return null;
  const u = ((a[0] - p[0]) * s[1] - (a[1] - p[1]) * s[0]) / d, v = ((a[0] - p[0]) * r[1] - (a[1] - p[1]) * r[0]) / d;
  return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? u : null;
}

export function buildCutChart() {
  const notes = []; let id = 0;
  const T = b => Math.round(LEAD_IN + b * BEAT);
  const tap = (b, x, y, hand) => notes.push({ id: ++id, type: 'tap', t: T(b), x, y, hand, role: 'rhythm' });
  const cuts = [];
  const cut = (b, x, y, angle, hand) => cuts.push({ id: 1000 + cuts.length + 1, type: 'cut', t: T(b), x, y, angle, hand, len: 0.16 });
  for (let i = 0; i < 8; i++) {
    const left = i % 2 === 0;
    tap(i * 2, left ? 0.22 : 0.78, 0.5, left ? 'L' : 'R');
    cut(i * 2 + 1, left ? 0.28 : 0.72, 0.6, left ? Math.PI / 4 : -Math.PI / 4, left ? 'L' : 'R');
  }
  return {
    chart: Object.freeze({
      schema: 'np-chart-3', chartVersion: 'lab-cut', title: 'CUT', label: 'CUT 실험', difficulty: 'normal',
      tempo: { bpm: LAB_BPM, beatsPerBar: 4 }, playfield: { aspect: '16:9', stance: 'H' }, durationMs: T(18) + 2000, notes,
      meta: { lab: true, focus: 'X-07 CUT swipe, lab only' },
    }),
    cuts: Object.freeze(cuts),
  };
}

/** Ends of a cut mark in play coordinates (length in play heights). */
export function cutEnds(c, aspect = 16 / 9) {
  const h = c.len / 2, dx = Math.cos(c.angle) * h / aspect, dy = Math.sin(c.angle) * h;
  return [[c.x - dx, c.y - dy], [c.x + dx, c.y + dy]];
}

export class CutJudge {
  constructor(cuts, s = JUDGE_DEFAULTS) { this.cuts = cuts.map(c => ({ ...c, ends: cutEnds(c), done: false })); this.s = s; this.last = new Map(); this.out = []; }
  push(ev) {
    const prev = this.last.get(ev.id);
    if (ev.phase === 'down') this.last.set(ev.id, [ev.x, ev.y, ev.t]);
    else if (prev) {
      for (const c of this.cuts) {
        if (c.done || Math.abs(ev.t - c.t) > this.s.good + 50) continue;
        const u = cross([prev[0], prev[1]], [ev.x, ev.y], ...c.ends);
        if (u == null) continue;
        const tc = prev[2] + (ev.t - prev[2]) * u, dt = tc - c.t;
        if (Math.abs(dt) > this.s.good) continue;
        c.done = true; this.out.push({ id: c.id, part: 'head', index: 0, grade: gradeFor(dt, this.s), at: tc, offset: dt, contact: ev.id });
      }
      if (ev.phase === 'move') this.last.set(ev.id, [ev.x, ev.y, ev.t]); else this.last.delete(ev.id);
    }
    return this.drain();
  }
  advance(t) {
    for (const c of this.cuts) if (!c.done && c.t + this.s.good < t) { c.done = true; this.out.push({ id: c.id, part: 'head', index: 0, grade: 'MISS', at: c.t + this.s.good, offset: null, contact: null }); }
    return this.drain();
  }
  drain() { const o = this.out; this.out = []; return o; }
}
