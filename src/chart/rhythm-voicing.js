// Spatial voicing for PULSE SYNC charts — shared by every track.
//
// A rhythm chart is authored as *music*: which notes of the score become SYNC NODES, SIGNAL
// CHAIN links or PHASE BREAKS (see src/tracks/<id>/rhythm.js). This module decides *where*
// they sit so that moving to them feels like playing the line:
//
//   pitch → height     a higher note sits higher on the field (one semitone ≈ `pitchScale`)
//   phrase → travel    each phrase drifts sideways; the direction flips on a new phrase or a wall
//   time → distance    longer notes allow longer moves, short notes stay close
//
// Every candidate position is scored on several real field sizes against:
//   reachability (walk speed), separation (consecutive nodes never overlap), the route the
//   reference player will take (approach, wait, enter on the onset) against live attacks,
//   and distance from the musical contour. Attacks that still block the chosen route are rested
//   (removed) — the melody is always a safe line through the stage, and attacks frame it.
import { arenaRect, hazardDistance, toPx, CORE } from './geometry.js';
import { chartTimeline } from './timeline.js';
import { NODE_RADIUS } from '../engine/pulse-sync.js';
import { WALK_SPEED, dashSpeed, dashDuration } from '../engine/stage.js';
import { PHASE_STAND, phaseSide } from '../engine/autopilot.js';

// Every field the tests play: reach and separation are checked on all of them,
// attack clearance on the four extremes (small, typical, tall, landscape phone).
// [304, 390] is a landscape phone: the game caps the field at 0.78 width per height.
export const TEST_FIELDS = [[320, 418], [390, 664], [430, 900], [304, 390], [375, 812], [390, 613], [480, 850]];
export const REFERENCE_FIELDS = [[320, 418], [390, 664], [430, 900], [304, 390]];
const SAFETY = 7;            // px of clearance the planned route keeps from a lethal surface
const SAMPLE = 1 / 60;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * @param {object} o
 * @param {object[]} o.notes   [{ id, type:'node'|'chain'|'phase', at, beat, warnAt, midi?, pitch?, phrase?, chain?, x?, y?, angle?, attackId? }]
 * @param {object[]} o.chart   compiled chart (hazards are read, never mutated)
 * @param {object}   o.tempo   TempoMap
 * @param {number}   o.center  MIDI pitch drawn at mid height
 * @param {number}  [o.pitchScale=0.022]  field heights per semitone
 * @param {number}  [o.minSep=44]  px between consecutive notes (on every field)
 * @param {number[][]} [o.fields]
 * @returns {{ notes: object[], chart: object[], rested: object[] }}
 */
export function voiceRhythm({ notes, chart, tempo, center, pitchScale = 0.022, minSep = 44,
  reactionSec = 0, travelSpeed = WALK_SPEED * 0.72, fields = REFERENCE_FIELDS, keep = () => false, bounds = { x: [0.1, 0.9], y: [0.13, 0.87] } }) {
  const rects = fields.map(([w, h]) => arenaRect(w, h));
  const reachRects = TEST_FIELDS.map(([w, h]) => arenaRect(w, h));
  const timeline = chartTimeline(chart);
  const beatSec = tempo.spb(0);
  const sorted = [...notes].sort((a, b) => a.at - b.at);
  const out = [];
  // Where the reference player is (normalised) and when it is free to move again.
  let cursor = { x: 0.5, y: 0.5 }, free = -1, dir = 1, lastPhrase = null;
  const hazardsAt = t => timeline.active(t).filter(e => t >= e.tHit && t < e.tEnd);

  // Route model: leave `from` at `t0`, walk toward the staging point beside the node, wait, enter
  // on the onset, stay until `t1`. Returns the worst clearance (px) over all reference fields.
  // Protected attacks (`keep`) count five times: the route bends around them first.
  function routeClearance(from, to, t0, at, t1, phaseAngle = null) {
    let worst = Infinity;
    for (const rect of rects) {
      const [fx, fy] = toPx(rect, from.x, from.y), [nx, ny] = toPx(rect, to.x, to.y);
      let sx, sy;
      if (phaseAngle == null) {
        const d = Math.hypot(fx - nx, fy - ny) || 1;
        sx = nx + (fx - nx) / d * (NODE_RADIUS + 10); sy = ny + (fy - ny) / d * (NODE_RADIUS + 10);
      } else {
        const a = phaseAngle * Math.PI / 180;
        sx = nx - PHASE_STAND * Math.sin(a); sy = ny + PHASE_STAND * Math.cos(a);
      }
      const travel = Math.hypot(sx - fx, sy - fy), speed = WALK_SPEED * 0.82;
      for (let t = t0; t <= t1; t += SAMPLE) {
        let px, py;
        const moved = (t - t0) * speed;
        if (t >= at && phaseAngle == null) { px = nx; py = ny; }
        else if (moved >= travel) { px = sx; py = sy; }
        else { const k = travel ? moved / travel : 1; px = fx + (sx - fx) * k; py = fy + (sy - fy) * k; }
        for (const e of hazardsAt(t)) {
          const d = hazardDistance(e, rect, px, py, t, beatSec);
          const weighted = keep(e) && d < CORE + SAFETY ? d - 4 * (CORE + SAFETY - d) : d;
          if (weighted < worst) worst = weighted;
        }
      }
    }
    return worst;
  }

  // Where a PHASE BREAK dash from `from` lands (normalised), and from which side it starts.
  function landing(n, from) {
    const rect = rects[1], a = (n.angle ?? 0) * Math.PI / 180;
    const [bx, by] = toPx(rect, n.x, n.y), [fx, fy] = toPx(rect, from.x, from.y);
    const side = phaseSide(fx - bx, fy - by, a);
    const len = dashSpeed(rect) * dashDuration(tempo, n.at) - PHASE_STAND;
    return { side, at: { x: clamp((bx + side * Math.sin(a) * len - rect.l) / rect.w, 0.04, 0.96),
      y: clamp((by - side * Math.cos(a) * len - rect.t) / rect.h, 0.04, 0.96) } };
  }

  for (const n of sorted) {
    if (n.type === 'phase') {
      // Fixed by its beam. The player dashes across from its side and lands beyond it.
      out.push({ ...n });
      const beam = chart.find(e => e.id === n.attackId);
      cursor = landing(n, cursor).at;
      free = Math.max(n.at, beam?.tEnd ?? n.at);
      continue;
    }
    if (n.phrase !== lastPhrase) { if (lastPhrase != null) dir = -dir; lastPhrase = n.phrase; }
    const prevOut = out.at(-1);
    const prevEnd = prevOut ? (prevOut.endAt ?? prevOut.at) : -Infinity;
    const gapBeats = Math.max(0.25, (n.at - Math.max(free, prevEnd)) / beatSec);
    // `pitch` is a voicing-only height for notes without a pitch of their own (drum chains)
    const c0 = n.center ?? center, yT = clamp(0.5 - ((n.midi ?? n.pitch ?? c0) - c0) * pitchScale, bounds.y[0], bounds.y[1]);
    let step = n.echo ? clamp(gapBeats * 0.08, 0.06, 0.16) : clamp(gapBeats * 0.1, 0.07, 0.22);
    if (cursor.x + dir * step < bounds.x[0] || cursor.x + dir * step > bounds.x[1]) dir = -dir;
    const xT = clamp(cursor.x + dir * step, bounds.x[0], bounds.x[1]);
    const candidates = [];
    for (const ox of [0, 0.06, -0.06, 0.12, -0.12, 0.2, -0.2]) for (const oy of [0, 0.05, -0.05, 0.1, -0.1, 0.16, -0.16]) {
      candidates.push({ x: clamp(xT + ox * dir, bounds.x[0], bounds.x[1]), y: clamp(yT + oy, bounds.y[0], bounds.y[1]), ox, oy });
    }
    const t0 = Math.max(free, (prevOut ? prevEnd : -1) + 0.02), next = sorted[sorted.indexOf(n) + 1];
    // Reach-limited ring around the cursor, so a leap the field cannot afford still has options.
    const reachPx = travelSpeed * Math.max(0.05, n.at - t0 - reactionSec) + (reactionSec ? 0 : NODE_RADIUS);
    const tight = reachRects.reduce((r, q) => Math.max(q.w, q.h) > Math.max(r.w, r.h) ? q : r);
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8;
      for (const f of [0.55, 0.8, 0.95]) {
        const d = Math.max(minSep + 2, reachPx * f);
        const x = clamp(cursor.x + Math.cos(a) * d / tight.w, bounds.x[0], bounds.x[1]);
        const y = clamp(cursor.y + Math.sin(a) * d / tight.h, bounds.y[0], bounds.y[1]);
        candidates.push({ x, y, ox: (x - xT) * dir, oy: y - yT });
      }
    }
    const t1 = n.type === 'hold' && n.endAt != null
      ? n.endAt
      : Math.min(n.at + 0.12, next ? next.at - 0.05 : n.at + 0.12);
    // The vertical move should follow the melodic interval (higher note → up the field).
    const family = type => (type === 'hold' ? 'node' : type);
    const prevNote = [...out].reverse().find(m => m.type !== 'phase');
    const interval = prevNote?.midi != null && n.midi != null && family(prevNote.type) === family(n.type) ? n.midi - prevNote.midi : 0;
    const want = Math.abs(interval) >= 2 ? -Math.sign(interval) : 0;
    let best = null;
    for (const c of candidates) {
      let cost = Math.abs(c.oy) * 40 + Math.abs(c.ox) * 18;
      if (want && Math.sign(c.y - cursor.y) !== want) cost += 45 + Math.abs(interval) * 3;
      for (const rect of reachRects) {
        const [ax, ay] = toPx(rect, cursor.x, cursor.y), [bx, by] = toPx(rect, c.x, c.y);
        const d = Math.hypot(bx - ax, by - ay), reach = reachPx;
        if (reactionSec && next?.type === 'phase') {
          const fromT = n.type === 'hold' && n.endAt != null ? n.endAt : n.at;
          const prep = (next.at - fromT - reactionSec) * travelSpeed;
          const remaining = Math.hypot((next.x-c.x)*rect.w, (next.y-c.y)*rect.h);
          cost += 10 * Math.max(0, remaining-prep);
        }
        if (d > reach) cost += reactionSec ? (d-reach)*18 : 1e5 + (d-reach)*10;
        if (out.length && d < minSep) cost += 2e4 + (minSep - d) * 100;
      }
      if (cost < 1e4) {
        const clear = routeClearance(cursor, c, t0, n.at, t1, null);
        if (clear < CORE + SAFETY) cost += 3000 + (CORE + SAFETY - clear) * 60;
      }
      if (!best || cost < best.cost) best = { ...c, cost };
    }
    if (best.x - cursor.x) dir = Math.sign(best.x - cursor.x) || dir;
    const note = { ...n, x: +best.x.toFixed(4), y: +best.y.toFixed(4) };
    out.push(note);
    cursor = { x: note.x, y: note.y };
    free = n.type === 'hold' && n.endAt != null ? n.endAt : n.at;
  }

  // Chain links point at each other.
  for (let i = 0; i < out.length; i++) {
    const n = out[i];
    if (n.type !== 'chain') continue;
    const prev = out.slice(0, i).reverse().find(m => m.chain === n.chain && m.type === 'chain');
    if (prev) { n.previous = prev.id; prev.next = n.id; }
  }

  // Rest the attacks that still block the planned route (never a PHASE BREAK beam).
  const protectedIds = new Set(out.filter(n => n.type === 'phase').map(n => n.attackId));
  const blockers = new Set();
  cursor = { x: 0.5, y: 0.5 }; free = -1;
  for (let i = 0; i < out.length; i++) {
    const n = out[i], next = out[i + 1];
    const prevEnd = out[i - 1] ? (out[i - 1].endAt ?? out[i - 1].at) : -1;
    const t0 = Math.max(free, prevEnd + 0.02);
    const t1 = n.type === 'phase' ? n.at
      : n.type === 'hold' && n.endAt != null ? n.endAt
      : Math.min(n.at + 0.12, next ? next.at - 0.05 : n.at + 0.12);
    for (const rect of rects) {
      const probe = { rects: [rect] };
      sampleRoute(probe, cursor, n, t0, t1, (e, d) => {
        if (d < CORE + 3 && !protectedIds.has(e.id) && !keep(e)) blockers.add(e.id);
      });
    }
    if (n.type === 'phase') {
      const beam = chart.find(e => e.id === n.attackId);
      cursor = landing(n, cursor).at;
      free = Math.max(n.at, beam?.tEnd ?? n.at);
      // The pilot holds where the dash lands until the beam is gone.
      const land = { ...cursor, type: 'wait', at: -Infinity };
      sampleRoute({ rects }, cursor, land, n.at + dashDuration(tempo, n.at), free, (e, d) => {
        if (d < CORE + 3 && !protectedIds.has(e.id) && !keep(e)) blockers.add(e.id);
      });
    } else { cursor = { x: n.x, y: n.y }; free = n.type === 'hold' && n.endAt != null ? n.endAt : n.at; }
  }
  const { kept, rested } = restBlockers(chart, blockers, protectedIds);
  return { notes: out, chart: kept, rested };

  function sampleRoute({ rects: list }, from, n, t0, t1, visit) {
    for (const rect of list) {
      const [fx, fy] = toPx(rect, from.x, from.y), [nx, ny] = toPx(rect, n.x, n.y);
      let sx, sy;
      if (n.type !== 'phase') {
        const d = Math.hypot(fx - nx, fy - ny) || 1;
        sx = nx + (fx - nx) / d * (NODE_RADIUS + 10); sy = ny + (fy - ny) / d * (NODE_RADIUS + 10);
      } else {
        const a = (n.angle ?? 0) * Math.PI / 180, side = phaseSide(fx - nx, fy - ny, a);
        sx = nx - side * PHASE_STAND * Math.sin(a); sy = ny + side * PHASE_STAND * Math.cos(a);
      }
      const travel = Math.hypot(sx - fx, sy - fy), speed = WALK_SPEED * 0.82;
      for (let t = t0; t <= t1; t += SAMPLE) {
        const moved = (t - t0) * speed;
        let px, py;
        if (t >= n.at && n.type !== 'phase') { px = nx; py = ny; }
        else if (moved >= travel) { px = sx; py = sy; }
        else { const k = travel ? moved / travel : 1; px = fx + (sx - fx) * k; py = fy + (sy - fy) * k; }
        for (const e of hazardsAt(t)) visit(e, hazardDistance(e, rect, px, py, t, beatSec));
      }
    }
  }
}

/**
 * Remove blocking attacks. A composite attack is rested as a whole, unless it carries a PHASE
 * BREAK beam: then only the blocking parts go and the beam stays.
 */
export function restBlockers(chart, blockerIds, protectedIds = new Set()) {
  const byId = new Map(chart.map(e => [e.id, e]));
  const groups = new Map();
  for (const e of chart) if (e.hazard && e.group != null) { if (!groups.has(e.group)) groups.set(e.group, []); groups.get(e.group).push(e); }
  const drop = new Set();
  for (const id of blockerIds) {
    const e = byId.get(id);
    if (!e || protectedIds.has(id)) continue;
    const members = e.group != null ? groups.get(e.group) : [e];
    if (members.some(m => protectedIds.has(m.id))) drop.add(id);
    else for (const m of members) drop.add(m.id);
  }
  return { kept: chart.filter(e => !drop.has(e.id)), rested: chart.filter(e => drop.has(e.id)) };
}

/**
 * Drop nodes that crowd a PHASE BREAK: the player needs time to line up before the accent and
 * the beam has to be gone before the next node. Works across bar lines.
 */
export function clearAroundPhases(notes, chart, tempo, { before = 1.5, after = 1.25 } = {}) {
  const phases = notes.filter(n => n.type === 'phase');
  return notes.filter(n => n.type === 'phase' || !phases.some(p => {
    const beam = chart.find(e => e.id === p.attackId);
    const start = tempo.beatToSec(p.beat - before);
    const end = Math.max(tempo.beatToSec(p.beat + after), (beam?.tEnd ?? p.at) + 0.1);
    const nEnd = n.endAt ?? n.at;
    return nEnd > start && n.at < end;
  }));
}
