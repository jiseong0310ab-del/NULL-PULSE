// PULSE SYNC — the rhythm half of a stage. Pure logic on the simulation clock.
//
//   SYNC NODE    enter the disk on the onset of a melody note (judged at the edge crossing)
//   SIGNAL CHAIN the same entry rule on consecutive arpeggio notes; each hit that follows a
//                hit on the previous link closes a LINK
//   PHASE BREAK  start a dash on an accent and carry it across the beam (judged on the dash start)
//
// A player who is already inside a node when its onset passes is not punished with a MISS:
// the note is HELD and rated GOOD/EARLY at the end of the window. Entering on the beat is
// always better than waiting, but parking on the melody still keeps the signal alive.
import { toPx, laserLines } from '../chart/geometry.js';

export const WINDOW = 0.130;
export const WINDOWS = { PERFECT: 0.045, GREAT: 0.085, GOOD: 0.130 };
export const NODE_RADIUS = 14;
export const WEIGHT = { PERFECT: 1, GREAT: 0.8, GOOD: 0.5, MISS: 0 };
export const RESOLVE_SEC = 0.42;   // how long a judged note stays in `resolved()` for the renderer

export function grade(error) {
  const ms = Math.abs(error) * 1000;
  return ms <= 45 + 1e-8 ? 'PERFECT' : ms <= 85 + 1e-8 ? 'GREAT' : ms <= 130 + 1e-8 ? 'GOOD' : 'MISS';
}

// First outside-to-inside intersection of this simulation segment with the disk.
function entry(x, y, dx, dy) {
  const c = x*x + y*y - NODE_RADIUS*NODE_RADIUS, a = dx*dx + dy*dy;
  const b = x*dx + y*dy, discriminant = b*b - a*c;
  if (c <= 0 || !a || b >= 0 || discriminant < 0) return null;
  const u = (-b - Math.sqrt(discriminant)) / a;
  return u >= 0 && u <= 1 ? u : null;
}

export class PulseSync {
  /** @param {object[]} notes sorted by `at`  @param {object[]} chart compiled chart (phase beams) */
  constructor(notes, chart = []) {
    this.notes = notes;
    this.byId = new Map(notes.map(n => [n.id, n]));
    this.attacks = new Map(chart.filter(e => e.hazard).map(e => [e.id, e]));
    this.maxLead = Math.max(0, ...notes.map(n => n.at - n.warnAt));
    this.events = new Map();
    this.counts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };
    this.combo = this.maxCombo = this.earned = this.phaseBreaks = this.early = this.late = this.links = this.held = 0;
    this.first = 0;
    this.usedDash = -Infinity;
    this.crossings = new Map();
    this.present = new Set();
    this.settled = [];
  }

  get accuracy() { return this.earned / Math.max(1, this.notes.length); }

  settle(n, error, reason, t = n.at) {
    const rating = error === null ? 'MISS' : grade(error);
    const previous = n.previous && this.events.get(n.previous);
    const link = n.type === 'chain' && rating !== 'MISS' && !!previous && previous.rating !== 'MISS';
    const event = { kind: 'rhythm', id: n.id, action: n.type, rating, errorMs: error === null ? null : error * 1000,
      reason, link, x: n.x, y: n.y, at: n.at };
    this.events.set(n.id, event);
    this.counts[rating]++;
    this.earned += WEIGHT[rating];
    this.combo = rating === 'MISS' ? 0 : this.combo + 1;
    event.combo = this.combo;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    if (error < -1e-8) this.early++;
    if (error > 1e-8) this.late++;
    if (reason === 'HELD') this.held++;
    if (link) this.links++;
    if (n.type === 'phase' && rating !== 'MISS') this.phaseBreaks++;
    this.settled.push({ n, event, t });
    if (this.settled.length > 24) this.settled.shift();
    return event;
  }

  /** Notes between their telegraph and their judgement, with approach progress 0..1. */
  visible(t) {
    const out = [];
    for (let i = this.first; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.at - this.maxLead > t) break;
      if (!this.events.has(n.id) && t >= n.warnAt) out.push({ ...n,
        progress: Math.min(1, (t - n.warnAt) / (n.at - n.warnAt)), late: Math.max(0, t - n.at) });
    }
    return out;
  }

  /** Recently judged notes (for resolution graphics), newest last. */
  resolved(t) {
    return this.settled.filter(r => t >= r.t && t - r.t < RESOLVE_SEC);
  }

  step(t, dt, x, y, p, rect, active) {
    const candidates = new Map(), out = [];
    for (let i = this.first; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.at > t + WINDOW) break;
      if (this.events.has(n.id)) continue;
      let error;
      if (n.type === 'phase') {
        const offset = p.inputAt - n.at;
        const validDash = Math.abs(offset) <= WINDOW + 1e-9 && p.dashAt !== this.usedDash && t >= p.dashAt && t < p.dashUntil;
        const attack = validDash && this.attacks.get(n.attackId);
        // The beam may be crossed slightly before it fires (an EARLY dash inside the window)
        // or while it is lethal; once it is gone there is nothing left to break.
        if (attack && attack.type === 'laser' && t < attack.tEnd) {
          const line = laserLines(attack, rect, Math.max(t, attack.tHit))[0];
          const side = (px, py) => (px-line.x)*line.uy - (py-line.y)*line.ux;
          const start = side(p.fromX, p.fromY), sign = Math.sign(start), edge = attack.width / 2;
          // Confirm the far edge crossing this tick, with the dash starting on the near side.
          const before = sign * side(x,y), after = sign * side(p.x,p.y);
          if (Math.abs(start) > edge && before > -edge && after <= -edge) this.crossings.set(n.id, p.dashAt);
          if (this.crossings.get(n.id) === p.dashAt) error = offset;
        }
        if (error === undefined && (validDash || t <= n.at + WINDOW)) continue;
      } else {
        const [cx, cy] = toPx(rect, n.x, n.y);
        const u = entry(x-cx, y-cy, p.x-x, p.y-y);
        if (u !== null) {
          const offset = t - dt + u * dt - n.at;
          if (grade(offset) !== 'MISS') error = offset;
        }
        // Presence on the onset: the core sits on the node when the note sounds.
        if (error === undefined && t - dt < n.at && t >= n.at && Math.hypot(p.x - cx, p.y - cy) <= NODE_RADIUS) this.present.add(n.id);
      }
      if (error !== undefined) {
        const key = n.type === 'phase' ? 'dash' : 'entry';
        if (!candidates.has(key) || Math.abs(error) < Math.abs(candidates.get(key).error)) candidates.set(key, { n, error });
      } else if (t > n.at + WINDOW) {
        if (n.type !== 'phase' && this.present.has(n.id)) out.push(this.settle(n, -WINDOW, 'HELD', t));
        else out.push(this.settle(n, null, n.type === 'phase' ? 'CROSS BEAM' : 'ENTER ON BEAT', t));
      }
    }
    for (const { n, error } of candidates.values()) {
      if (n.type === 'phase') this.usedDash = p.dashAt;
      out.push(this.settle(n, error, undefined, t));
    }
    while (this.first < this.notes.length && this.events.has(this.notes[this.first].id)) this.first++;
    return out;
  }

  finish() {
    for (const n of this.notes) if (!this.events.has(n.id)) this.settle(n, null, 'UNPLAYED');
  }
}
