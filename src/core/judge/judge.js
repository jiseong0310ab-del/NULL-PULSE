// RE:BIRTH judge — pure, platform-independent judgement (card RB1-03, C_GAMEPLAY.md §3–§4,
// F_TECH_ARCHITECTURE.md §2.1 core/judge).
//
//   (notes, contact events, settings) → Judgement[]
//
// * Time only comes from contact timestamps (song ms on the audio clock). No frames, no rendering.
// * Same input → same output: judgeAll() and an incremental Judge fed the same events produce the
//   same list, however often advance() is called in between (golden vectors pin this down).
// * Finger position between two events of a contact is its last reported position (step hold).
//   That keeps the judge causal, so a live game and an offline replay agree.
// * Position only decides hit / no hit. It never lowers a grade (C §4.2).
// * No BAD (Q-03): PERFECT / GREAT / GOOD / MISS. A contact earlier than the GOOD window does not
//   consume the note ("early input ignored", C §4.1).
// * No note lock: the earliest open note wins, then the nearest, then the lowest id (C §4.4).
// * A HOLD or TRACE finger owns its note but never blocks another finger (C §3.5).

import { PLAYFIELD_ASPECT, DEFAULT_RADIUS } from '../playfield.js';

export const JUDGE_VERSION = 'rebirth-judge-1';
export const GRADES = Object.freeze(['PERFECT', 'GREAT', 'GOOD', 'MISS']);
export const GRADE_WEIGHT = Object.freeze({ PERFECT: 1, GREAT: 0.7, GOOD: 0.4, MISS: 0 });

/** Starting values from C §3–§4. All are HYPOTHESIS until iPhone playtests (RB1-07). */
export const JUDGE_DEFAULTS = Object.freeze({
  perfect: 45, great: 90, good: 135,          // ms, TAP / CHORD / HOLD head / TRACE head
  streamPerfect: 90, streamGood: 135,         // ms, STREAM points
  radius: DEFAULT_RADIUS,                     // judge radius in play-rect height units
  holdRadius: 1.5, traceRadius: 1.4, streamRadius: 0.9,   // × radius
  holdLeniency: 120, traceLeniency: 120,      // ms before the end after which letting go is fine
  traceTicks: 'marker',                       // 'marker' | 'judged' (experiment X-02)
  traceGrades: Object.freeze([0.9, 0.75, 0.5]),           // coverage for PERFECT / GREAT / GOOD
  aspect: PLAYFIELD_ASPECT,
});

const PART_ORDER = { head: 0, tick: 1, point: 1, body: 2, tail: 2 };
const HEAD_TYPES = new Set(['tap', 'hold', 'trace']);

export function gradeFor(dt, s = JUDGE_DEFAULTS) {
  const a = Math.abs(dt);
  return a <= s.perfect ? 'PERFECT' : a <= s.great ? 'GREAT' : a <= s.good ? 'GOOD' : 'MISS';
}

/** Units each note contributes to the result (used by score and by tests). */
export function judgementCount(notes, settings = {}) {
  const s = { ...JUDGE_DEFAULTS, ...settings };
  let n = 0;
  for (const note of notes) {
    if (note.type === 'tap') n += 1;
    else if (note.type === 'hold') n += 2;
    else if (note.type === 'trace') n += 2 + (s.traceTicks === 'judged' ? (note.ticks?.length ?? 0) : 0);
    else if (note.type === 'stream') n += note.points.length;
  }
  return n;
}

/** Cursor position of a TRACE path ([[x,y,t],…]) at time t, clamped to the ends. */
export function cursorAt(path, t) {
  if (t <= path[0][2]) return [path[0][0], path[0][1]];
  for (let i = 1; i < path.length; i++) {
    const [x1, y1, t1] = path[i];
    if (t <= t1) {
      const [x0, y0, t0] = path[i - 1], k = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
      return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
    }
  }
  const last = path[path.length - 1];
  return [last[0], last[1]];
}

const sortOut = (a, b) => a.at - b.at || a.id - b.id || PART_ORDER[a.part] - PART_ORDER[b.part] || a.index - b.index;

export class Judge {
  /**
   * @param {{notes:object[]}|object[]} chart normalized np-chart-3 (or its notes)
   * @param {Partial<typeof JUDGE_DEFAULTS>} [settings]
   */
  constructor(chart, settings = {}) {
    const s = this.s = { ...JUDGE_DEFAULTS, ...settings };
    if (s.traceTicks !== 'marker' && s.traceTicks !== 'judged') throw new Error(`traceTicks: ${s.traceTicks}`);
    const notes = (Array.isArray(chart) ? chart : chart.notes).filter(n => n.type !== 'chord');
    this.heads = []; this.points = []; this.held = [];
    for (const n of [...notes].sort((a, b) => a.t - b.t || a.id - b.id)) {
      if (HEAD_TYPES.has(n.type)) {
        const [hx, hy] = n.type === 'trace' ? [n.path[0][0], n.path[0][1]] : [n.x, n.y];
        const end = n.type === 'hold' ? n.end : n.type === 'trace' ? n.path[n.path.length - 1][2] : n.t;
        this.heads.push({ n, id: n.id, type: n.type, t: n.t, end, x: hx, y: hy, head: null, owner: null,
          start: 0, covered: 0, done: false, ticks: n.type === 'trace' ? (n.ticks ?? []).map(t => ({ t, done: false })) : [] });
      } else if (n.type === 'stream') {
        n.points.forEach(([x, y, t], index) => this.points.push({ id: n.id, index, x, y, t, state: 'open', cand: null }));
      } else throw new Error(`unknown note type: ${n.type}`);
    }
    this.points.sort((a, b) => a.t - b.t || a.id - b.id || a.index - b.index);
    this.contacts = new Map();   // contact id → { x, y }
    this.now = -Infinity; this.out = []; this.all = []; this.lo = 0; this.plo = 0;
  }

  _dist(ax, ay, bx, by) { return Math.hypot((ax - bx) * this.s.aspect, ay - by); }
  _emit(id, part, index, grade, at, offset = null, contact = null) {
    const j = Object.freeze({ id, part, index, grade, at, offset, contact });
    this.out.push(j); this.all.push(j);
  }

  /** Feed one contact event. Events must be in non-decreasing time. Returns new judgements. */
  push(ev) {
    if (!(ev.t >= this.now)) throw new Error(`contact events must not go back in time (${ev.t} < ${this.now})`);
    this._advance(ev.t);
    const c = this.contacts.get(ev.id);
    if (ev.phase === 'down') {
      if (c) throw new Error(`contact ${ev.id} is already down`);
      this.contacts.set(ev.id, { x: ev.x, y: ev.y, owner: null });
      this._tap(ev);
    } else if (c) {
      if (ev.phase === 'move') { c.x = ev.x; c.y = ev.y; this._moved(ev, c); }
      else { c.x = ev.x; c.y = ev.y; this._released(ev, c); this.contacts.delete(ev.id); }
    }
    // A down or move can put a finger on a STREAM point at this very instant.
    this._streams(this.now, this.now);
    return this.drain();
  }

  /** Let song time pass (no input). Returns new judgements. */
  advance(t) { if (t > this.now) this._advance(t); return this.drain(); }
  drain() { const o = this.out.sort(sortOut); this.out = []; return o; }
  /** Every judgement so far, in order. */
  get judgements() { return [...this.all].sort(sortOut); }

  _tap(ev) {
    const s = this.s; let best = null, bestD = Infinity;
    while (this.lo < this.heads.length && this.heads[this.lo].head && this.heads[this.lo].t + s.good < ev.t) this.lo++;
    for (let i = this.lo; i < this.heads.length; i++) {
      const h = this.heads[i];
      if (h.t - s.good > ev.t) break;
      if (h.head || ev.t > h.t + s.good) continue;
      const d = this._dist(ev.x, ev.y, h.x, h.y);
      if (d > s.radius) continue;
      if (!best || h.t < best.t || (h.t === best.t && (d < bestD || (d === bestD && h.id < best.id)))) { best = h; bestD = d; }
    }
    if (!best) return;
    const dt = ev.t - best.t;
    best.head = gradeFor(dt, s);
    this._emit(best.id, 'head', 0, best.head, ev.t, dt, ev.id);
    if (best.type === 'tap') { best.done = true; return; }
    best.owner = ev.id; best.start = Math.max(best.t, ev.t);
    this.contacts.get(ev.id).owner = best;
    this.held.push(best);
    if (best.type === 'hold' && ev.t >= best.end) this._holdTail(best, 'PERFECT', ev.t);
  }

  _moved(ev, c) {
    const h = c.owner;
    if (h?.type === 'hold' && this._dist(ev.x, ev.y, h.x, h.y) > this.s.radius * this.s.holdRadius) this._letGo(h, ev.t);
  }

  _released(ev, c) { if (c.owner) this._letGo(c.owner, ev.t); }

  _letGo(h, t) {
    const c = this.contacts.get(h.owner); if (c) c.owner = null;
    h.owner = null;
    if (h.type === 'hold' && !h.done) this._holdTail(h, t >= h.end - this.s.holdLeniency ? 'PERFECT' : 'MISS', t);
    // TRACE keeps its covered time; the body is graded at its end.
  }

  _holdTail(h, grade, at) {
    if (h.done) return;
    h.done = true;
    if (h.owner != null) { const c = this.contacts.get(h.owner); if (c) c.owner = null; h.owner = null; }
    this._emit(h.id, 'tail', 0, grade, at, null, null);
  }

  /** Covered ms of a trace cursor by a finger fixed at (px,py) during [a,b]. */
  _cover(h, px, py, a, b) {
    if (!(b > a)) return 0;
    const path = h.n.path, R = this.s.radius * this.s.traceRadius, k = this.s.aspect;
    let sum = 0;
    for (let i = 0; i + 1 < path.length; i++) {
      const [x0, y0, t0] = path[i], [x1, y1, t1] = path[i + 1];
      const lo = Math.max(a, t0), hi = Math.min(b, t1);
      if (!(hi > lo)) continue;
      const dt = t1 - t0, dx = (x0 - px) * k, dy = y0 - py;
      const vx = dt > 0 ? (x1 - x0) * k / dt : 0, vy = dt > 0 ? (y1 - y0) / dt : 0;
      const A = vx * vx + vy * vy, B = 2 * (dx * vx + dy * vy), C = dx * dx + dy * dy - R * R;
      if (A === 0) { if (C <= 0) sum += hi - lo; continue; }
      const disc = B * B - 4 * A * C;
      if (disc < 0) continue;
      const r = Math.sqrt(disc), s1 = t0 + (-B - r) / (2 * A), s2 = t0 + (-B + r) / (2 * A);
      const u = Math.max(lo, s1), v = Math.min(hi, s2);
      if (v > u) sum += v - u;
    }
    return sum;
  }

  _advance(to) {
    const from = this.now, s = this.s;
    while (this.lo < this.heads.length && this.heads[this.lo].head && this.heads[this.lo].t + s.good < from) this.lo++;
    // Continuous parts with fingers frozen at their last position on [from, to].
    for (const h of this.held) {
      if (h.type !== 'trace' || h.done || h.owner == null) continue;
      const c = this.contacts.get(h.owner), coverEnd = Math.max(h.start, h.end - s.traceLeniency);
      h.covered += this._cover(h, c.x, c.y, Math.max(from, h.start), Math.min(to, coverEnd));
    }
    this._streams(from, to);
    // Deadlines strictly before `to`, in time order. A judgement is never stamped before `from`.
    const due = [];
    for (let i = this.lo; i < this.heads.length; i++) {
      const h = this.heads[i];
      if (h.t + s.good >= to) break;
      if (!h.head) due.push([h.t + s.good, 0, h]);
    }
    for (const h of this.held) {
      if (h.done) continue;
      for (const tk of h.ticks) if (!tk.done && tk.t < to) due.push([tk.t, 1, h, tk]);
      if (h.end < to) due.push([h.end, 2, h]);
    }
    due.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2].id - b[2].id || (a[3]?.t ?? 0) - (b[3]?.t ?? 0));
    for (const [when, kind, h, tk] of due) {
      const at = Math.max(when, from);
      if (kind === 0) {
        if (h.head) continue;
        h.head = 'MISS'; h.done = true;
        this._emit(h.id, 'head', 0, 'MISS', at);
        // A missed head loses the rest of the note at once.
        if (h.type === 'hold') this._emit(h.id, 'tail', 0, 'MISS', at);
        if (h.type === 'trace') {
          if (s.traceTicks === 'judged') h.ticks.forEach((_, i) => this._emit(h.id, 'tick', i, 'MISS', at));
          this._emit(h.id, 'body', 0, 'MISS', at);
        }
      } else if (kind === 1) {
        if (tk.done || h.done) continue;
        tk.done = true;
        if (s.traceTicks !== 'judged') continue;
        const c = h.owner != null ? this.contacts.get(h.owner) : null;
        let grade = 'MISS';
        if (c) { const [cx, cy] = cursorAt(h.n.path, tk.t); if (this._dist(c.x, c.y, cx, cy) <= s.radius * s.traceRadius) grade = 'PERFECT'; }
        this._emit(h.id, 'tick', h.ticks.indexOf(tk), grade, at);
      } else {
        if (h.done) continue;
        if (h.type === 'hold') { this._holdTail(h, 'PERFECT', at); continue; }
        h.done = true;
        if (h.owner != null) { const c = this.contacts.get(h.owner); if (c) c.owner = null; h.owner = null; }
        const span = Math.max(h.start, h.end - s.traceLeniency) - h.start;
        const ratio = span > 0 ? h.covered / span : 1, [p, g, ok] = s.traceGrades;
        const grade = ratio >= p - 1e-9 ? 'PERFECT' : ratio >= g - 1e-9 ? 'GREAT' : ratio >= ok - 1e-9 ? 'GOOD' : 'MISS';
        this._emit(h.id, 'body', 0, grade, at);
      }
    }
    if (this.held.some(h => h.done)) this.held = this.held.filter(h => !h.done);
    this.now = to;
  }

  /** STREAM points on [from, to] with fingers frozen (C §3.6). Partition-independent. */
  _streams(from, to) {
    const s = this.s, R = s.radius * s.streamRadius;
    while (this.plo < this.points.length && this.points[this.plo].state === 'done') this.plo++;
    for (let i = this.plo; i < this.points.length; i++) {
      const p = this.points[i];
      if (p.t - s.streamGood > to) break;
      if (p.state === 'done') continue;
      const w0 = p.t - s.streamGood, w1 = p.t + s.streamGood, pp0 = p.t - s.streamPerfect, pp1 = p.t + s.streamPerfect;
      const a = Math.max(from, w0), b = Math.min(to, w1);
      if (a <= b) {
        let who = null;
        for (const [id, c] of this.contacts) if (this._dist(c.x, c.y, p.x, p.y) <= R) { who = id; break; }
        if (who != null) {
          if (b >= pp0 && a <= pp1) { const at = Math.max(a, pp0); this._point(p, 'PERFECT', at, at - p.t, who); continue; }
          if (b < pp0) { if (!p.cand) p.cand = { offset: a - p.t, contact: who }; }
          else if (!p.cand) { this._point(p, 'GOOD', a, a - p.t, who); continue; }
        }
      }
      if (p.cand && pp1 < to) { this._point(p, 'GOOD', pp1, p.cand.offset, p.cand.contact); continue; }
      if (w1 < to) this._point(p, 'MISS', w1, null, null);
    }
  }
  _point(p, grade, at, offset, contact) { p.state = 'done'; this._emit(p.id, 'point', p.index, grade, at, offset, contact); }
}

/** Offline judgement: every contact event, then the end of time. */
export function judgeAll(chart, events, settings = {}) {
  const j = new Judge(chart, settings);
  const sorted = events.map((e, i) => [e, i]).sort((a, b) => a[0].t - b[0].t || a[1] - b[1]).map(([e]) => e);
  for (const e of sorted) j.push(e);
  j.advance(Infinity);
  return j.judgements;
}
