// PULSE SYNC — the rhythm half of a stage. Pure logic on the simulation clock.
//
//   SYNC NODE    enter the disk on the onset of a melody note (judged at the edge crossing)
//   HOLD NODE    enter on the onset like a SYNC NODE, then remain inside HOLD_RADIUS until endAt
//                for a +0.25 note-weight HOLD completion bonus (leaving early emits RELEASE and
//                preserves entry judgement & combo)
//   SIGNAL CHAIN the same entry rule on consecutive arpeggio/echo notes; each hit that follows a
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
export const HOLD_RADIUS = 22;        // forgiving sustain radius once entered
export const HOLD_BONUS = 0.25;       // extra note-weight awarded on completing a HOLD NODE
export const HOLD_END_TOLERANCE = 0.045; // completes cleanly within the final PERFECT window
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
    this.totalWeight = notes.reduce((sum, n) => sum + (n.type === 'hold' ? 1 + HOLD_BONUS : 1), 0);
    this.judgedWeight = 0;
    this.events = new Map();
    this.holdEvents = new Map();
    this.activeHolds = new Map();
    this.counts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };
    this.combo = this.maxCombo = this.earned = this.phaseBreaks = this.early = this.late = this.links = this.held = 0;
    this.holds = this.releases = 0;
    this.holdTotal = notes.filter(n => n.type === 'hold').length;
    this.first = 0;
    this.usedDash = -Infinity;
    this.crossings = new Map();
    this.present = new Set();
    this.settled = [];
  }

  get accuracy() { return this.earned / Math.max(1, this.totalWeight); }
  get liveAccuracy() { return this.judgedWeight ? this.earned / this.judgedWeight : null; }

  settle(n, error, reason, t = n.at) {
    const rating = error === null ? 'MISS' : grade(error);
    const previous = n.previous && this.events.get(n.previous);
    const link = n.type === 'chain' && rating !== 'MISS' && !!previous && previous.rating !== 'MISS';
    const event = { kind: 'rhythm', id: n.id, action: n.type, rating, errorMs: error === null ? null : error * 1000,
      reason, link, x: n.x, y: n.y, at: n.at };
    this.events.set(n.id, event);
    this.counts[rating]++;
    this.earned += WEIGHT[rating];
    this.judgedWeight += n.type === 'hold' && rating === 'MISS' ? 1 + HOLD_BONUS : 1;
    this.combo = rating === 'MISS' ? 0 : this.combo + 1;
    event.combo = this.combo;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    if (error < -1e-8) this.early++;
    if (error > 1e-8) this.late++;
    if (reason === 'HELD') this.held++;
    if (link) this.links++;
    if (n.type === 'phase' && rating !== 'MISS') this.phaseBreaks++;
    if (n.type === 'hold' && rating !== 'MISS') {
      const endAt = n.endAt ?? n.at;
      if (endAt > t + HOLD_END_TOLERANCE) this.activeHolds.set(n.id, { n, enteredAt: t });
      else this.settleHold(n, true, t);
    }
    this.settled.push({ n, event, t });
    if (this.settled.length > 24) this.settled.shift();
    return event;
  }

  settleHold(n, completed, t) {
    this.activeHolds.delete(n.id);
    const rating = completed ? 'HOLD' : 'RELEASE';
    const bonus = completed ? HOLD_BONUS : 0;
    const event = {
      kind: 'rhythm', id: n.id, action: 'hold', rating, holdOutcome: rating, bonus,
      errorMs: null, reason: completed ? 'SUSTAINED' : 'EARLY RELEASE', link: false,
      x: n.x, y: n.y, at: t, combo: this.combo,
    };
    this.holdEvents.set(n.id, event);
    this.judgedWeight += HOLD_BONUS;
    if (completed) { this.earned += bonus; this.holds++; }
    else this.releases++;
    this.settled.push({ n, event, t });
    if (this.settled.length > 24) this.settled.shift();
    return event;
  }

  /** Notes between their telegraph and their judgement, plus active HOLD NODEs being sustained. */
  visible(t) {
    const out = [];
    for (const { n } of this.activeHolds.values()) {
      const endAt = n.endAt ?? n.at;
      out.push({
        ...n, progress: 1, late: 0, holding: true,
        holdProgress: Math.max(0, Math.min(1, (t - n.at) / Math.max(1e-3, endAt - n.at))),
      });
    }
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
    // Evaluate active HOLD NODEs first so sustain completion / early release fires immediately
    for (const [, activeHold] of [...this.activeHolds]) {
      const n = activeHold.n, endAt = n.endAt ?? n.at;
      const [cx, cy] = toPx(rect, n.x, n.y);
      const inside = Math.hypot(p.x - cx, p.y - cy) <= HOLD_RADIUS;
      if (t >= endAt - HOLD_END_TOLERANCE && inside) out.push(this.settleHold(n, true, t));
      else if (!inside) out.push(this.settleHold(n, false, t));
      else if (t >= endAt) out.push(this.settleHold(n, true, t));
    }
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
    for (const [, activeHold] of [...this.activeHolds]) this.settleHold(activeHold.n, false, activeHold.n.endAt ?? activeHold.n.at);
    for (const n of this.notes) if (!this.events.has(n.id)) this.settle(n, null, 'UNPLAYED');
  }
}
