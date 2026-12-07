import { toPx, laserLines } from '../chart/geometry.js';

export const WINDOW = 0.130;
export const NODE_RADIUS = 14;
export const WEIGHT = { PERFECT: 1, GREAT: 0.8, GOOD: 0.5, MISS: 0 };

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
  constructor(notes) {
    this.notes = notes;
    this.events = new Map();
    this.counts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };
    this.combo = this.maxCombo = this.earned = this.phaseBreaks = this.early = this.late = 0;
    this.first = 0;
    this.usedDash = -Infinity;
    this.crossings = new Map();
  }

  get accuracy() { return this.earned / Math.max(1, this.notes.length); }

  settle(n, error, reason) {
    const rating = error === null ? 'MISS' : grade(error);
    const event = { kind: 'rhythm', id: n.id, action: n.type, rating, errorMs: error === null ? null : error * 1000, reason };
    this.events.set(n.id, event);
    this.counts[rating]++;
    this.earned += WEIGHT[rating];
    this.combo = rating === 'MISS' ? 0 : this.combo + 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    if (error < -1e-8) this.early++;
    if (error > 1e-8) this.late++;
    if (n.type === 'phase' && rating !== 'MISS') this.phaseBreaks++;
    return event;
  }

  visible(t) {
    const out = [];
    for (let i = this.first; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (!this.events.has(n.id) && t >= n.warnAt) out.push({ ...n,
        progress: Math.min(1, (t - n.warnAt) / (n.at - n.warnAt)) });
    }
    return out;
  }

  step(t, dt, x, y, p, rect, active) {
    const candidates = new Map(), out = [];
    for (let i = this.first; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.at > t + WINDOW) break;
      if (this.events.has(n.id)) continue;
      let error;
      if (n.type === 'phase') {
        const offset = p.dashAt - n.at;
        const validDash = Math.abs(offset) <= WINDOW + 1e-9 && p.dashAt !== this.usedDash && t >= p.dashAt && t < p.dashUntil;
        const attack = validDash && active.find(a => a.id === n.attackId && t >= a.tHit && t < a.tEnd);
        if (attack) {
          const line = laserLines(attack, rect, t)[0];
          const side = (px, py) => (px-line.x)*line.uy - (py-line.y)*line.ux;
          const start = side(p.fromX, p.fromY), sign = Math.sign(start), edge = attack.width / 2;
          // Confirm the far edge crossing this tick, with the dash starting on the near side.
          const before = sign * side(x,y), after = sign * side(p.x,p.y);
          if (Math.abs(start) > edge && before > 0 && after <= 0) {
            const crossedAt = t - dt + dt * before / (before - after);
            if (crossedAt >= attack.tHit) this.crossings.set(n.id, p.dashAt);
          }
          if (this.crossings.get(n.id) === p.dashAt && after <= -edge) error = offset;
        }
        if (error === undefined && (validDash || t <= n.at + WINDOW)) continue;
      } else {
        const [cx, cy] = toPx(rect, n.x, n.y);
        const u = entry(x-cx, y-cy, p.x-x, p.y-y);
        const previous = this.events.get(n.previous);
        if (u !== null && (!n.previous || (previous && previous.rating !== 'MISS'))) {
          const offset = t - dt + u * dt - n.at;
          if (grade(offset) !== 'MISS') error = offset;
        }
      }
      if (error !== undefined) {
        const key = n.type === 'phase' ? 'dash' : 'entry';
        if (!candidates.has(key) || Math.abs(error) < Math.abs(candidates.get(key).error)) candidates.set(key, { n, error });
      } else if (t > n.at + WINDOW) {
        out.push(this.settle(n, null, n.type === 'phase' ? 'CROSS BEAM' : n.previous && this.events.get(n.previous)?.rating === 'MISS' ? 'BROKEN CHAIN' : 'ENTER ON BEAT'));
      }
    }
    for (const { n, error } of candidates.values()) {
      if (n.type === 'phase') this.usedDash = p.dashAt;
      out.push(this.settle(n, error));
    }
    while (this.first < this.notes.length && this.events.has(this.notes[this.first].id)) this.first++;
    return out;
  }

  finish() {
    for (const n of this.notes) if (!this.events.has(n.id)) this.settle(n, null, 'UNPLAYED');
  }
}
