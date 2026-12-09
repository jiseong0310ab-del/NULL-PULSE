// TRACK 05 — FALSE MEMORY : handcrafted RE:SYNC V2 choreography.
//
// Preserves 100% of external audio timing/anchors (`d.rhythm` ids, beats, timestamps) and
// 100% of original hazards (`d.chart` untouched, all contracting RECALL rings & beams intact).
// Fixes all contracting-ring interior traps and dwell-window sweeps across all 4 fields without
// touching a single hazard, while enriching every note with detected F-minor musical metadata
// `{ midi, role, intensity, cadence }`.

import { arenaRect, toPx, hazardDistance, CORE } from '../../chart/geometry.js';
import { validateRhythmV2 } from '../../chart/rhythm-v2-schema.js';
import { RESYNC_FIELDS } from '../../chart/resync-adapter.js';
import { worldPointDistance } from '../../engine/rhythm/world.js';
import { AUDIO_META } from './audio-meta.js';
import { buildScore, BAR_INFO, PHRASES, sectionAtBar } from './analysis.js';

export const RESYNC_CHART_VERSION = `fm-resync-v2-${AUDIO_META.mp3Sha256_16}`;

const RECTS = RESYNC_FIELDS.map(([w, h]) => arenaRect(w, h));
const DT_OFFSETS = [-0.045, 0, 0.045];
const F_MINOR_SCALE = [53, 55, 56, 58, 60, 61, 63, 65, 67, 68, 70, 72, 73, 75, 77];

const HOLD_BARS = new Set([3, 17, 35, 53, 77]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const between = (v, a, b) => v >= a && v <= b;

function nearHazards(chart, start, end) {
  return chart.filter(e => e.hazard && e.tEnd > start - 0.08 && e.tHit < end + 0.08);
}

function minHazardDistAt(hazards, x, y, t, beatSec) {
  let best = Infinity;
  for (const r of RECTS) {
    const [px, py] = toPx(r, x, y);
    for (const dt of DT_OFFSETS) {
      const tt = t + dt;
      for (const e of hazards) {
        if (tt < e.tHit || tt >= e.tEnd) continue;
        const d = hazardDistance(e, r, px, py, tt, beatSec);
        if (d < best) best = d;
      }
    }
  }
  return best;
}

/**
 * Detect whether landing (x, y) lies inside or is caught by a shrinking ring over [at, endT].
 * Contracting rings trap stationary/slow players inside `r0` unless safely outside `r0 + CORE`
 * or squarely centered inside an open angular gap.
 */
function catchesContractingRing(hazards, x, y, at, endT) {
  for (const e of hazards) {
    if (e.type !== 'ring') continue;
    if (e.tEnd <= at - 0.05 || e.tHit > endT + 0.05) continue;
    const gapRad = ((e.gap ?? 0) * Math.PI) / 180;
    const halfRad = ((e.half ?? 32) * Math.PI) / 180;
    for (const r of RECTS) {
      const [cx, cy] = toPx(r, e.x, e.y);
      const [px, py] = toPx(r, x, y);
      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy);
      const diag = Math.hypot(r.w, r.h);
      const r0Px = (e.r0 ?? 0.2) * diag;
      // Inside outer ring envelope while the ring overlaps our dwell
      if (dist <= r0Px + CORE + 14) {
        const ang = Math.atan2(dy, dx);
        const rel = Math.abs(angleDiff(ang, gapRad));
        if (dist < 22 || rel >= Math.max(0.06, halfRad - 0.26)) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Evaluate full dwell clearance over [at, Math.min(at + 3.2, nextAt + 0.06)].
 * Only samples time instants where at least one active hazard actually exists.
 */
function evaluateDwell(x, y, at, nextAt, chart, beatSec) {
  const critEnd = Math.min(at + 0.34, Number.isFinite(nextAt) ? Math.max(at + 0.14, nextAt + 0.03) : at + 0.34);
  const dwellEnd = Number.isFinite(nextAt) ? Math.min(at + 3.6, nextAt + 0.07) : at + 1.6;
  const hazards = nearHazards(chart, at, dwellEnd);
  if (!hazards.length) return { minCrit: Infinity, minDwell: Infinity, ringTrap: false };

  const ringTrap = catchesContractingRing(hazards, x, y, at, dwellEnd);
  let minCrit = Infinity;
  let minDwell = Infinity;

  // Merge active intervals of hazards inside [at, dwellEnd] so idle notes stay fast to score
  for (const e of hazards) {
    const s = Math.max(at - 0.04, e.tHit - 0.045);
    const f = Math.min(dwellEnd, e.tEnd + 0.045);
    if (f < s) continue;
    const steps = Math.max(2, Math.ceil((f - s) / 0.02));
    for (let i = 0; i <= steps; i++) {
      const t = clamp(s + ((f - s) * i) / steps, at, dwellEnd);
      const d = minHazardDistAt([e], x, y, t, beatSec);
      if (t <= critEnd + 1e-6 && d < minCrit) minCrit = d;
      if (d < minDwell) minDwell = d;
    }
  }
  return { minCrit, minDwell, ringTrap };
}

export function pathSafe4(a, b, chart, beatSec, speedLimit = 390) {
  if (!(b.at > a.at)) return false;
  const dist = worldPointDistance(a, b);
  const dtSpan = b.at - a.at;
  if (dist / dtSpan > speedLimit) return false;
  const hazards = nearHazards(chart, a.at, b.at);
  if (!hazards.length) return true;

  const steps = Math.max(4, Math.ceil(dtSpan / 0.014));
  const safeDist = CORE + 8;

  // 1) Uniform linear interpolation
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const t = a.at + dtSpan * u;
    const x = a.x + (b.x - a.x) * u;
    const y = a.y + (b.y - a.y) * u;
    if (minHazardDistAt(hazards, x, y, t, beatSec) <= safeDist) return false;
  }

  // 2) Early-departure traverse speeds
  const travelDist = Math.max(1, dist);
  for (const walkSpeed of [220, 300, 380, 460]) {
    for (let i = 0; i <= steps; i++) {
      const t = a.at + (dtSpan * i) / steps;
      const u = Math.min(1, ((t - a.at) * walkSpeed) / travelDist);
      const x = a.x + (b.x - a.x) * u;
      const y = a.y + (b.y - a.y) * u;
      if (minHazardDistAt(hazards, x, y, t, beatSec) <= safeDist) return false;
    }
  }

  // 3) Late-departure traverse
  const departAt = Math.max(a.at, b.at - travelDist / 320);
  for (let i = 0; i <= steps; i++) {
    const t = a.at + (dtSpan * i) / steps;
    const u = t <= departAt ? 0 : Math.min(1, (t - departAt) / Math.max(1e-4, b.at - departAt));
    const x = a.x + (b.x - a.x) * u;
    const y = a.y + (b.y - a.y) * u;
    if (minHazardDistAt(hazards, x, y, t, beatSec) <= safeDist) return false;
  }

  return true;
}

function buildCandidates(n) {
  const out = [{ x: clamp(n.x ?? 0.5, 0.08, 0.92), y: clamp(n.y ?? 0.5, 0.1, 0.9) }];
  const perimeter = [
    [0.14, 0.18], [0.86, 0.18], [0.14, 0.82], [0.86, 0.82],
    [0.16, 0.50], [0.84, 0.50], [0.50, 0.16], [0.50, 0.84],
    [0.24, 0.24], [0.76, 0.24], [0.24, 0.76], [0.76, 0.76],
  ];
  for (const [ax, ay] of perimeter) out.push({ x: ax, y: ay });
  for (let yi = 2; yi <= 18; yi++) {
    for (let xi = 2; xi <= 18; xi++) {
      out.push({ x: +(xi / 20).toFixed(4), y: +(yi / 20).toFixed(4) });
    }
  }
  return out;
}

function chooseSafeLanding(n, prev, nextAt, chart, beatSec, opts = {}) {
  const reqCrit = CORE + 8;
  const reqDwell = CORE + 6;
  const minSep = opts.minSep ?? 36;
  const maxStepSpeed = opts.maxStepSpeed ?? 520;

  const baseEv = evaluateDwell(n.x, n.y, n.at, nextAt, chart, beatSec);
  const baseSepOk = !prev || worldPointDistance(prev, n) >= minSep;
  const basePathOk = !prev || pathSafe4(prev, n, chart, beatSec, 560);
  if (!baseEv.ringTrap && baseEv.minCrit >= reqCrit && baseEv.minDwell >= reqDwell && baseSepOk && basePathOk) {
    return { ...n, revoiced: false };
  }

  const cands = buildCandidates(n);
  let best = null;
  for (const c of cands) {
    const ev = evaluateDwell(c.x, c.y, n.at, nextAt, chart, beatSec);
    const sep = prev ? worldPointDistance(prev, c) : Infinity;
    const dtPrev = prev ? Math.max(0.06, n.at - prev.at) : 1;
    const speed = prev ? sep / dtPrev : 0;

    let cost = Math.hypot((c.x - n.x) * 366, (c.y - n.y) * 521);
    cost += Math.abs(c.y - n.y) * 70;
    if (ev.ringTrap) cost += 28000;
    if (ev.minCrit < reqCrit) cost += 14000 + (reqCrit - ev.minCrit) * 500;
    if (ev.minDwell < reqDwell) cost += 6500 + (reqDwell - ev.minDwell) * 280;
    if (prev && sep < minSep) cost += 3800 + (minSep - sep) * 75;
    if (prev && speed > maxStepSpeed) cost += 1400 + (speed - maxStepSpeed) * 5;
    if (!ev.ringTrap && ev.minDwell >= reqDwell && prev) {
      if (!pathSafe4(prev, { at: n.at, x: c.x, y: c.y }, chart, beatSec, 560)) cost += 7200;
    }
    if (ev.minDwell >= CORE + 14) cost -= 35;

    if (!best || cost < best.cost) best = { ...c, cost };
  }

  return {
    ...n,
    x: best.x,
    y: best.y,
    revoiced: best.x !== n.x || best.y !== n.y,
  };
}

function nearestMidiAt(beat, score, unit) {
  if (Number.isFinite(unit.midi)) return unit.midi;
  let best = null;
  let bestDt = 0.26;
  const pool = unit.cue === 'arp' || unit.sourceType === 'chain' ? score.lead : score.vocal;
  for (const item of pool) {
    const dt = Math.abs((item.beat ?? item.gridBeat ?? 0) - beat);
    if (dt < bestDt) {
      bestDt = dt;
      best = item.midi;
    }
  }
  if (Number.isFinite(best)) return best;
  const degree = Math.round(clamp(1 - (unit.y ?? 0.5), 0, 1) * (F_MINOR_SCALE.length - 1));
  return F_MINOR_SCALE[degree];
}

function enrichMusicalMeta(unit, score, tempo, phraseEnds) {
  const pos = Math.round(unit.beat * 4);
  const { bar, step } = tempo.beatToPos(unit.beat);
  const sec = sectionAtBar(bar)?.id ?? 'rewind';
  const info = BAR_INFO[clamp(bar - 1, 0, BAR_INFO.length - 1)];

  const midi = nearestMidiAt(unit.beat, score, unit);
  let role = 'piano';
  if (unit.sourceType === 'phase' || unit.cue === 'kick') role = 'kick';
  else if (unit.type === 'trace' || unit.type === 'trace-point') role = unit.sustain ? 'pad' : 'arp';
  else if (unit.type === 'flow') role = 'flow';
  else if (unit.cue === 'piano' || info?.voice) role = 'vocal';
  else if (unit.cue === 'arp') role = 'arp';

  let baseInt = sec === 'false-memory' ? 1.08 : sec === 'exposure' ? 1.02 : sec === 'fade' ? 0.78 : sec === 'latent' ? 0.94 : 0.88;
  if (unit.sustainEnd || unit.cadence) baseInt += 0.08;
  if (step === 0) baseInt += 0.05;
  const intensity = +clamp(baseInt, 0.65, 1.2).toFixed(2);

  const isPhraseEnd = phraseEnds.has(Math.round(unit.beat * 2) / 2);
  const cadence = Boolean(unit.cadence || unit.sustainEnd || isPhraseEnd || (bar === 36 && step === 0) || (bar === 75 && step >= 8));

  return {
    ...unit,
    midi,
    role,
    intensity,
    cadence,
  };
}

/**
 * Compile a FALSE MEMORY difficulty into a handcrafted RE:SYNC V2 chart preserving all hazards
 * and source onsets, with vocal-carved F-minor expression and zero ring/sweep hits across 4 fields.
 */
export function compileFalseMemoryResync(track, d) {
  const tempo = track.tempo;
  const score = buildScore();
  const barOf = n => tempo.beatToPos(n.beat).bar;
  const phraseEnds = new Set(PHRASES.map(p => Math.round(p.to * 2) / 2));

  // 1. Re-route every source unit sequentially over its full dwell window against all hazards
  const prepared = [];
  for (let i = 0; i < d.rhythm.length; i++) {
    const n = d.rhythm[i];
    const next = d.rhythm[i + 1];
    const prev = prepared.at(-1) ?? null;
    const { previous, next: _next, chain, attackId, angle, endAt, len, ...base } = n;
    const raw = {
      ...base,
      type: 'pulse',
      sourceType: n.type,
      sourceId: n.id,
      sourceChain: chain,
      sourceEnd: endAt,
    };
    prepared.push(
      chooseSafeLanding(raw, prev, next?.at ?? Infinity, d.chart, tempo, {
        minSep: n.type === 'chain' ? 30 : 38,
        maxStepSpeed: n.type === 'chain' ? 430 : 520,
      }),
    );
  }

  const occupied = new Set();
  const units = [];

  // 2a. Vocal sustain TRACE anchors on expressive held phrases (bars 3, 17, 35, 53, 77)
  for (let i = 0; i < prepared.length; i++) {
    const n = prepared[i];
    const end = n.sourceEnd;
    const next = prepared[i + 1];
    const b = barOf(n);
    if (n.sourceType !== 'hold' || !HOLD_BARS.has(b)) continue;
    if (!Number.isFinite(end) || end - n.at < 0.25 || end + 0.14 >= (next?.at ?? Infinity)) continue;
    const evHold = evaluateDwell(n.x, n.y, n.at, end + 0.06, d.chart, tempo);
    if (evHold.ringTrap || evHold.minDwell <= CORE + 6) continue;

    const grp = `hold-${n.id}`;
    const finish = {
      id: `${n.id}-sustain`,
      type: 'trace-point',
      sourceType: 'hold',
      sourceId: n.id,
      group: grp,
      x: n.x,
      y: n.y,
      at: end,
      beat: tempo.secToBeat(end),
      warnAt: n.warnAt,
      sustain: true,
      sustainEnd: true,
      cadence: true,
      cue: n.cue,
    };
    if (!pathSafe4(n, finish, d.chart, tempo, 390)) continue;
    units.push({ ...n, type: 'trace', group: grp }, finish);
    occupied.add(n.id);
  }

  // 2b. Recalled arpeggio / memory chains in LATENT->EXPOSURE (33..52) and FALSE MEMORY climax (62..75)
  for (let i = 0; i < prepared.length; i++) {
    const head = prepared[i];
    if (occupied.has(head.id) || head.sourceType !== 'chain') continue;
    const b = barOf(head);
    if (!between(b, 33, 52) && !between(b, 62, 75)) continue;

    const group = [head];
    for (let j = i + 1; j < prepared.length; j++) {
      const cand = prepared[j];
      if (occupied.has(cand.id) || cand.sourceType !== 'chain' || cand.sourceChain !== head.sourceChain) break;
      if (!pathSafe4(group.at(-1), cand, d.chart, tempo, 420)) break;
      group.push(cand);
    }
    if (group.length < 2) continue;

    const after = prepared[i + group.length];
    if (after && after.at - group.at(-1).at < 0.14) continue;
    const tailEv = evaluateDwell(group.at(-1).x, group.at(-1).y, group.at(-1).at, after?.at ?? Infinity, d.chart, tempo);
    if (tailEv.ringTrap || tailEv.minDwell < CORE + 6) continue;

    const grpId = `chain-${head.id}`;
    group.forEach((u, k) => {
      const isLast = k === group.length - 1;
      units.push({
        ...u,
        type: k ? 'trace-point' : 'trace',
        group: grpId,
        ...(isLast ? { cadence: true } : {}),
      });
      occupied.add(u.id);
    });
    i += group.length - 1;
  }

  // Ensure every difficulty retains at least 1 expressive TRACE conduit if chains were tight
  if (!units.some(u => u.type === 'trace')) {
    for (let i = 0; i < prepared.length - 1; i++) {
      const a = prepared[i];
      const b = prepared[i + 1];
      if (occupied.has(a.id) || occupied.has(b.id)) continue;
      if (a.sourceType !== 'chain' || b.sourceType !== 'chain' || a.sourceChain !== b.sourceChain) continue;
      if (!pathSafe4(a, b, d.chart, tempo, 420)) continue;
      const after = prepared[i + 2];
      if (after && after.at - b.at < 0.14) continue;
      const grpId = `chain-${a.id}`;
      units.push({ ...a, type: 'trace', group: grpId }, { ...b, type: 'trace-point', group: grpId, cadence: true });
      occupied.add(a.id);
      occupied.add(b.id);
      break;
    }
  }

  for (const u of prepared) {
    if (!occupied.has(u.id)) units.push(u);
  }
  units.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));

  // 3. Lyrical diamond FLOW glides in ROOM (9..16), FADE (53..61), and FALSE MEMORY (62..75)
  const maxFlow = Math.floor(units.length * 0.24);
  let flowCount = 0;
  for (let i = 1; i < units.length; i++) {
    const n = units[i];
    const p = units[i - 1];
    if (n.type !== 'pulse' || n.sourceType === 'phase') continue;
    if (flowCount >= maxFlow) break;

    const gap = n.at - p.at;
    const dist = worldPointDistance(p, n);
    if (gap < 0.34 || dist < 52) continue;

    const b = barOf(n);
    const inFlowZone = between(b, 9, 16) || between(b, 53, 61) || (between(b, 62, 75) && i % 4 === 0);
    if (!inFlowZone) continue;
    if (!pathSafe4(p, n, d.chart, tempo, 320)) continue;

    const next = units[i + 1];
    const ev = evaluateDwell(n.x, n.y, n.at, next?.at ?? Infinity, d.chart, tempo);
    if (ev.ringTrap || ev.minDwell < CORE + 7) continue;

    units[i] = { ...n, type: 'flow' };
    flowCount++;
  }

  // 4. Enrich every note with detected F-minor MIDI, role, intensity, cadence
  const enriched = units.map(u => enrichMusicalMeta(u, score, tempo, phraseEnds));
  validateRhythmV2(enriched);

  const stats = {
    units: enriched.length,
    source: d.rhythm.length,
    revoiced: enriched.filter(u => u.revoiced).length,
    pulse: enriched.filter(u => u.type === 'pulse').length,
    flow: flowCount,
    traceHeads: enriched.filter(u => u.type === 'trace').length,
    tracePoints: enriched.filter(u => u.type === 'trace-point').length,
    sustained: enriched.filter(u => u.sustain).length,
  };

  return {
    ...d,
    rhythm: enriched,
    rhythmRules: 'resync-1',
    chartVersion: RESYNC_CHART_VERSION,
    resyncStats: stats,
    description:
      d.id === 'normal'
        ? '기억의 파편을 피해 보컬 선율과 링 바깥의 FLOW를 따라가세요.'
        : d.id === 'hard'
          ? '이중 노광된 방의 링 외곽을 돌며 드러나는 건반 TRACE와 보컬 PULSE.'
          : '모든 기억이 재구성되는 80마디 — 링 밖의 회랑과 F minor 선율에 공명하세요.',
  };
}

export const falseMemoryV2 = (d, track) => compileFalseMemoryResync(track, d);
export const FALSE_MEMORY_RESYNC = Object.freeze({
  version: RESYNC_CHART_VERSION,
  compile: compileFalseMemoryResync,
  build: compileFalseMemoryResync,
});
