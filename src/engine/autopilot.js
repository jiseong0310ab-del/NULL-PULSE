// Reference player. Drives a StageRun only through the same relative drag and directional dash
// a touch player has. It approaches each node along its radius and crosses the near edge on the
// onset; for a PHASE BREAK it waits beside the beam and dashes across it on the accent.
//
// Used by the tests (full-PERFECT reachability), by tools/frames.html (QA sheet) and by the
// preview's DEMO mode. A route it can play is a route a human *could* play; it is not proof
// that a human will find the chart comfortable.
import { SIM_STEP, WALK_SPEED, StageRun } from './stage.js';
import { toPx, hazardDistance, CORE } from '../chart/geometry.js';
import { NODE_RADIUS, HOLD_RADIUS } from './pulse-sync.js';

export const PHASE_STAND = 24;          // px from the beam centre line where the pilot waits
/** +1 / -1: which side of a beam (angle in radians, through the origin) a point lies on. */
export const phaseSide = (dx, dy, angle) => (-dx * Math.sin(angle) + dy * Math.cos(angle) < 0 ? -1 : 1);
const GAIN = 1 - Math.exp(-38 * SIM_STEP);

export class Autopilot {
  constructor(run, { lateMs = 0, avoid = true } = {}) {
    this.run = run;
    this.avoid = avoid;                 // hold position instead of stepping into a live attack
    this.notes = run.rhythm?.notes ?? [];
    this.index = 0;
    this.approach = null;
    this.holdUntil = -Infinity;
    this.late = lateMs / 1000;          // systematic input lag, for robustness tests
  }

  /** Steer for the next simulation step. Call once per SIM_STEP before run.step(). */
  steer() {
    const run = this.run, p = run.player, rect = run.rect, chart = run.track.chart;
    // Stay inside any active HOLD NODE until it completes (micro-shift within HOLD_RADIUS if avoiding a hazard)
    const activeHold = run.rhythm?.activeHolds?.size ? run.rhythm.activeHolds.values().next().value.n : null;
    if (activeHold && run.t >= p.dashUntil) {
      const [hx, hy] = toPx(rect, activeHold.x, activeHold.y);
      let tx = hx, ty = hy;
      if (this.avoid && this.blocked(p.x, p.y)) {
        const inner = this.holdEscape(hx, hy);
        if (inner) { [tx, ty] = inner; }
        else {
          const esc = this.escape(p, hx, hy);
          if (esc) { [tx, ty] = esc; }
        }
      }
      const dx = tx - p.x, dy = ty - p.y, dist = Math.hypot(dx, dy);
      run.release();
      if (dist > 0.5) {
        const stride = Math.min(dist, WALK_SPEED * SIM_STEP);
        const ux = dx / dist, uy = dy / dist;
        if (!(this.avoid && this.blocked(p.x + ux * stride * 6, p.y + uy * stride * 6) && !this.blocked(p.x, p.y))) {
          run.drag(ux * stride / GAIN / 1.25, uy * stride / GAIN / 1.25);
        }
      }
      return;
    }
    while (this.index < this.notes.length && run.rhythm.events.has(this.notes[this.index].id)) this.index++;
    const n = this.notes[this.index];
    if (!n || run.t < Math.max(p.dashUntil, this.holdUntil)) return;
    const [cx, cy] = toPx(rect, n.x, n.y);
    const phase = n.type === 'phase', angle = (n.angle ?? 0) * Math.PI / 180;
    if (this.approach?.id !== n.id) {
      const a = Math.atan2(p.y - cy, p.x - cx);
      // A PHASE BREAK is taken from whichever side of the beam the pilot is already on.
      const side = phaseSide(p.x - cx, p.y - cy, angle);
      this.approach = { id: n.id, ux: Math.cos(a), uy: Math.sin(a), side };
    }
    const time = n.at + this.late - run.t, side = this.approach.side;
    if (phase && time <= SIM_STEP) {
      run.dash(side * Math.sin(angle), -side * Math.cos(angle), n.at + this.late);
      this.holdUntil = chart.find(e => e.id === n.attackId)?.tEnd ?? n.at;
      this.index++;
      return;
    }
    const offset = NODE_RADIUS + Math.max(-6, Math.min(10, time * 140));
    const tx = phase ? cx - side * PHASE_STAND * Math.sin(angle) : cx + this.approach.ux * offset;
    const ty = phase ? cy + side * PHASE_STAND * Math.cos(angle) : cy + this.approach.uy * offset;
    let dx = tx - p.x, dy = ty - p.y, distance = Math.hypot(dx, dy);
    run.release();
    // Something is sweeping onto the core: step to the nearest clear spot toward the target.
    if (this.avoid && this.blocked(p.x, p.y)) {
      const escape = this.escape(p, tx, ty);
      if (escape) { dx = escape[0] - p.x; dy = escape[1] - p.y; distance = Math.hypot(dx, dy); }
    }
    const stride = Math.min(distance, WALK_SPEED * SIM_STEP);
    if (!distance) return;
    const ux = dx / distance, uy = dy / distance;
    if (this.avoid && this.blocked(p.x + ux * stride * 6, p.y + uy * stride * 6) &&
        !this.blocked(p.x, p.y)) return;
    run.drag(ux * stride / GAIN / 1.25, uy * stride / GAIN / 1.25);
  }

  /** Find an unblocked position still inside an active HOLD NODE's sustain radius. */
  holdEscape(hx, hy) {
    const r = this.run.rect, maxR = HOLD_RADIUS - 4;
    for (const rad of [6, 12, maxR]) {
      for (let k = 0; k < 12; k++) {
        const a = k * Math.PI / 6;
        const x = Math.max(r.l, Math.min(r.r, hx + Math.cos(a) * rad));
        const y = Math.max(r.t, Math.min(r.b, hy + Math.sin(a) * rad));
        if (Math.hypot(x - hx, y - hy) <= maxR && !this.blocked(x, y, 8)) return [x, y];
      }
    }
    return null;
  }

  escape(p, tx, ty) {
    const r = this.run.rect;
    let best = null;
    for (const radius of [14, 28, 48, 72]) {
      for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8, x = Math.max(r.l, Math.min(r.r, p.x + Math.cos(a) * radius));
        const y = Math.max(r.t, Math.min(r.b, p.y + Math.sin(a) * radius));
        if (this.blocked(x, y, 8)) continue;
        const cost = Math.hypot(x - tx, y - ty) + radius * 2;
        if (!best || cost < best[2]) best = [x, y, cost];
      }
      if (best) return best;
    }
    return null;
  }

  /** Would the core touch a lethal surface here within the next ~60 ms? */
  blocked(x, y, ticks = 4) {
    const run = this.run, beat = run.track.tempo.spb(0);
    for (let k = 1; k <= ticks; k++) {
      const t = run.t + k * 0.015;
      for (const e of run.timeline.active(t)) {
        if (t < e.tHit || t >= e.tEnd) continue;
        if (hazardDistance(e, run.rect, x, y, t, beat) <= CORE + 2) return true;
      }
    }
    return false;
  }
}

/** Play a whole stage with the reference player. */
export function perform(track, rect, feedback, options) {
  const run = new StageRun({ track, rect, from: -1, mode: 'stage', feedback, integrity: options?.integrity });
  const pilot = new Autopilot(run, options);
  while (!run.result) { pilot.steer(); run.step(); }
  return run;
}
