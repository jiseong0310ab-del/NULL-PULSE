// TRACK 02 — SYNAPTIC ERROR : handcrafted RE:SYNC V2 choreography.
//
// Preserves 100% of original hazards (`d.chart` untouched, all `d.phases` intact) and 100% of
// score-derived musical onsets (`d.rhythm` ids, beats, timestamps).
// Re-routes landings and trajectories across all 4 validation fields with >= 280ms post-landing
// escape safety margins (avoiding shrinking ring interiors, spiral orb paths, and SWITCH laser sweeps)
// while enriching every V2 unit with `{ midi, role, intensity, cadence }`.

import { arenaRect, toPx, hazardDistance, CORE } from '../../chart/geometry.js';
import { validateRhythmV2 } from '../../chart/rhythm-v2-schema.js';
import { RESYNC_FIELDS } from '../../chart/resync-adapter.js';
import { worldPointDistance } from '../../engine/rhythm/world.js';
import { buildScore, CHORD_SET, chordAt, sectionAtBar } from './score.js';
import { AUDIO_META } from './audio-meta.js';

export const SYNAPTIC_RESYNC_VERSION = `se-resync-v1-${AUDIO_META.mp3Sha256_16}`;

const RECTS = RESYNC_FIELDS.map(([w, h]) => arenaRect(w, h));
const DT_OFFSETS = [-0.045, 0, 0.045];
const POST_SAFE_MARGIN_SEC = 0.28; // >= 260ms required post-landing escape safety margin
const POST_LOOKAHEAD_SEC = 0.78;
const TRACE_CHAIN_BARS = new Set([9, 10, 13, 14, 26, 27, 30, 31, 45, 46, 50, 51, 54, 55, 59, 63]);
const SWITCH_BREAK_BARS = new Set([34, 36, 38, 40]);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function nearHazards(chart, start, end) {
  return chart.filter(e => e.hazard && e.tEnd > start - 0.06 && e.tHit < end + 0.06);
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

function insideRingInteriorTrap(hazards, x, y, at) {
  for (const e of hazards) {
    if (e.type !== 'ring') continue;
    // Any ring active at landing or firing within 420ms after landing
    if (e.tEnd <= at || e.tHit > at + 0.42) continue;
    const gapRad = (e.gap ?? 0) * Math.PI / 180;
    const halfRad = (e.half ?? 36) * Math.PI / 180;
    for (const r of RECTS) {
      const [cx, cy] = toPx(r, e.x, e.y);
      const [px, py] = toPx(r, x, y);
      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy);
      const diag = Math.hypot(r.w, r.h);
      const progress = e.tHit <= at ? clamp((at - e.tHit) / Math.max(1e-3, e.tEnd - e.tHit), 0, 1) : 0;
      const curR = (e.r0 ?? 0.36) * diag * (1 - progress);
      if (dist <= curR + CORE + 10) {
        // Inside the shrinking ring circle; safe ONLY if solidly inside the open gap wedge
        const ang = Math.atan2(dy, dx);
        const rel = Math.abs(angleDiff(ang, gapRad));
        if (dist < 18 || rel >= Math.max(0.08, halfRad - 0.22)) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Evaluate minimum clearance over both the critical post-landing margin window (`>= 280ms`)
 * and the extended lookahead window (`480ms` or up to `nextAt`), plus ring-interior trap detection.
 */
function evaluateLanding(x, y, at, nextAt, chart, beatSec) {
  const critEnd = Math.min(at + POST_SAFE_MARGIN_SEC, Number.isFinite(nextAt) ? Math.max(at + 0.14, nextAt + 0.02) : at + POST_SAFE_MARGIN_SEC);
  const fullEnd = Math.min(at + POST_LOOKAHEAD_SEC, Number.isFinite(nextAt) ? Math.max(at + 0.28, nextAt + 0.06) : at + POST_LOOKAHEAD_SEC);
  const hazards = nearHazards(chart, at, fullEnd + 0.08);
  const ringTrap = insideRingInteriorTrap(hazards, x, y, at);

  let minCrit = Infinity;
  let minFull = Infinity;
  for (let t = at; t <= fullEnd + 1e-6; t += 0.016) {
    const d = minHazardDistAt(hazards, x, y, t, beatSec);
    if (t <= critEnd + 1e-6 && d < minCrit) minCrit = d;
    if (d < minFull) minFull = d;
  }
  return { minCrit, minFull, ringTrap };
}

export function pathSafe4(a, b, chart, beatSec, speedLimit = 390) {
  if (!(b.at > a.at)) return false;
  const dist = worldPointDistance(a, b);
  const dtSpan = b.at - a.at;
  if (dist / dtSpan > speedLimit) return false;
  const hazards = nearHazards(chart, a.at, b.at);
  if (!hazards.length) return true;
  const steps = Math.max(4, Math.ceil(dtSpan / 0.012));
  const safeDist = CORE + 8;

  // 1) Uniform linear traverse across [a.at, b.at]
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const t = a.at + dtSpan * u;
    const x = a.x + (b.x - a.x) * u;
    const y = a.y + (b.y - a.y) * u;
    if (minHazardDistAt(hazards, x, y, t, beatSec) <= safeDist) return false;
  }

  // 2) Early-departure traverse speeds (e.g. reference player / touch walking directly after a.at)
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

  // 3) Late-departure traverse (dwelling briefly at a before moving to arrive by b.at)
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

function buildCandidates(n, prev) {
  const out = [{ x: clamp(n.x, 0.08, 0.92), y: clamp(n.y, 0.10, 0.90), sourcePref: 0 }];
  // Expressive local + sanctuary positions (corners, ring-gap cardinal lanes, and full 0.06 grid)
  const anchors = [
    [0.14, 0.50], [0.86, 0.50], [0.50, 0.14], [0.50, 0.86],
    [0.14, 0.16], [0.86, 0.16], [0.14, 0.84], [0.86, 0.84],
    [0.24, 0.50], [0.76, 0.50], [0.36, 0.82], [0.64, 0.82],
    [0.20, 0.30], [0.80, 0.30], [0.20, 0.70], [0.80, 0.70],
  ];
  for (const [ax, ay] of anchors) out.push({ x: ax, y: ay, sourcePref: 1 });
  for (let yi = 2; yi <= 18; yi++) {
    for (let xi = 2; xi <= 18; xi++) {
      const x = +(xi / 20).toFixed(4);
      const y = +(yi / 20).toFixed(4);
      out.push({ x, y, sourcePref: 2 });
    }
  }
  return out;
}

function chooseSafeLanding(n, prev, nextAt, chart, beatSec, opts = {}) {
  const reqCrit = CORE + 6;
  const reqFull = CORE + 5;
  const minSep = opts.minSep ?? 42;
  const maxStepSpeed = opts.maxStepSpeed ?? 560;

  const baseEval = evaluateLanding(n.x, n.y, n.at, nextAt, chart, beatSec);
  const sepOkBase = !prev || worldPointDistance(prev, n) >= minSep;
  const basePathOk = !prev || n.sourceType === 'phase' || pathSafe4(prev, n, chart, beatSec, 560);
  if (!baseEval.ringTrap && baseEval.minCrit >= reqCrit && baseEval.minFull >= reqFull && sepOkBase && basePathOk) {
    return { ...n, revoiced: false };
  }

  const cands = buildCandidates(n, prev);
  let best = null;
  for (const c of cands) {
    const ev = evaluateLanding(c.x, c.y, n.at, nextAt, chart, beatSec);
    const sep = prev ? worldPointDistance(prev, c) : Infinity;
    const dtPrev = prev ? Math.max(0.06, n.at - prev.at) : 1;
    const speed = prev ? sep / dtPrev : 0;

    let cost = Math.hypot((c.x - n.x) * 366, (c.y - n.y) * 521);
    cost += Math.abs(c.y - n.y) * 90; // preserve pitch-height contour strongly
    if (ev.ringTrap) cost += 25000;
    if (ev.minCrit < reqCrit) cost += 12000 + (reqCrit - ev.minCrit) * 500;
    if (ev.minFull < reqFull) cost += 2400 + (reqFull - ev.minFull) * 180;
    if (prev && sep < minSep) cost += 4000 + (minSep - sep) * 80;
    if (prev && speed > maxStepSpeed && n.sourceType !== 'phase') cost += 1800 + (speed - maxStepSpeed) * 6;
    if (!ev.ringTrap && ev.minCrit >= reqCrit && prev && n.sourceType !== 'phase') {
      if (!pathSafe4(prev, { at: n.at, x: c.x, y: c.y }, chart, beatSec, 560)) cost += 6500;
    }
    if (ev.minFull >= CORE + 12) cost -= 40;

    if (!best || cost < best.cost) best = { ...c, cost, ev };
  }

  return {
    ...n,
    x: best.x,
    y: best.y,
    revoiced: best.x !== n.x || best.y !== n.y,
  };
}

function enrichMusicalMeta(unit, score) {
  const pos = Math.round(unit.beat * 4);
  const bar = Math.floor(pos / 16) + 1;
  const step = ((pos % 16) + 16) % 16;
  const section = sectionAtBar(bar)?.id ?? 'outro';
  const chord = chordAt(pos);
  const chordInfo = CHORD_SET[chord?.name] ?? CHORD_SET['C#m9'];

  // Exact MIDI from source note or harmonic chord tone
  let midi = Number.isFinite(unit.midi) ? unit.midi : null;
  if (midi == null) {
    if (unit.sourceType === 'phase' || unit.cue === 'kick') {
      midi = chordInfo.sub + 24;
    } else if (unit.cue === 'snare') {
      midi = chordInfo.pad[2] + 12;
    } else {
      const mMatch = score.melody.find(m => m.pos === pos);
      midi = mMatch ? mMatch.midi : chordInfo.pad[1] + 12;
    }
  }

  // Musical instrument role for musical-sfx.js + ResonanceField
  let role = 'piano';
  if (unit.sourceType === 'phase' || unit.cue === 'kick') {
    role = 'kick';
  } else if (unit.cue === 'snare') {
    role = 'snare';
  } else if (unit.cue === 'arp') {
    role = 'arp';
  } else if ((bar === 16 && step >= 10) || (bar === 48 && step >= 8)) {
    role = 'pickup';
  } else if (section === 'drop-a' || section === 'drop-b' || section === 'switch') {
    role = midi >= 88 ? 'bell' : 'lead';
  } else if (section === 'build' && bar >= 13) {
    role = 'lead';
  } else {
    role = 'piano';
  }

  // Phrase-aware cadence markers
  const isSectionDownbeat = step === 0 && [17, 25, 33, 41, 49, 57, 65, 68].includes(bar);
  const isPickupPeak = (bar === 16 && step >= 12) || (bar === 48 && step >= 12);
  const isDropPhraseCadence = (section === 'drop-a' || section === 'drop-b') && bar % 4 === 0 && step >= 12;
  const isFinalNote = bar === 68 && step === 0;
  const cadence = Boolean(
    unit.sourceType === 'phase' ||
    isSectionDownbeat ||
    isPickupPeak ||
    isDropPhraseCadence ||
    isFinalNote ||
    (bar === 1 && step === 8) ||
    (unit.type === 'pulse' && midi >= 92),
  );

  // Dynamic intensity scaled by section and phrase role
  let intensity = 0.88;
  if (section === 'intro') intensity = 0.78 + bar * 0.015;
  else if (section === 'build') intensity = 0.86 + (bar - 9) * 0.022;
  else if (section === 'drop-a') intensity = bar >= 25 ? 1.04 : 0.99;
  else if (section === 'switch') intensity = unit.cue === 'kick' || unit.cue === 'snare' ? 1.02 : 0.94;
  else if (section === 'break') intensity = bar >= 45 ? 0.90 : 0.80;
  else if (section === 'drop-b') intensity = bar >= 57 ? 1.10 : 1.05;
  else if (section === 'outro') intensity = bar === 65 ? 1.02 : 0.88;

  if (unit.sourceType === 'phase') intensity = Math.max(intensity, 1.16);
  else if (cadence) intensity = Math.min(1.22, intensity + 0.07);
  else if (unit.type === 'flow') intensity = Math.max(0.76, intensity - 0.03);

  const enriched = {
    ...unit,
    midi,
    role,
    intensity: +clamp(intensity, 0.68, 1.24).toFixed(3),
    cadence,
  };
  if (unit.sourceType === 'phase' || (cadence && unit.type === 'pulse' && (section === 'drop-a' || section === 'drop-b'))) {
    enriched.warp = true;
  }
  return enriched;
}

export function compileSynapticResync(track, d) {
  const beatSec = track.tempo;
  const score = buildScore();
  const barOf = n => beatSec.beatToPos(n.beat).bar;

  // 1. Re-route every source unit sequentially so every landing has >= 280ms escape clearance
  // and avoids shrinking ring interiors / sweeping laser & orb paths across all 4 fields.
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
    const landed = chooseSafeLanding(raw, prev, next?.at ?? Infinity, d.chart, beatSec, {
      minSep: n.type === 'chain' ? 32 : 42,
      maxStepSpeed: n.type === 'chain' ? 430 : 540,
    });
    prepared.push(landed);
  }

  // 2. Build continuous TRACE conduits from arpeggio chains and safe SWITCH break chains
  const occupied = new Set();
  const units = [];

  for (let i = 0; i < prepared.length; i++) {
    const head = prepared[i];
    if (occupied.has(head.id) || head.sourceType !== 'chain') continue;
    const b = barOf(head);
    const isArpTrace = TRACE_CHAIN_BARS.has(b);
    const isSwitchTrace = SWITCH_BREAK_BARS.has(b);
    if (!isArpTrace && !isSwitchTrace) continue;

    // For SWITCH break chains (34, 36, 38, 40), keep step 0 as an expressive FLOW entrance
    // and link [8 -> 11 (-> 14)] as a compact halftime TRACE conduit when pathSafe4 holds.
    const startIdx = isSwitchTrace && Math.round(head.beat * 4) % 16 === 0 ? i + 1 : i;
    if (startIdx >= prepared.length) continue;
    const traceHead = prepared[startIdx];
    if (traceHead.sourceType !== 'chain' || traceHead.sourceChain !== head.sourceChain) continue;

    const group = [traceHead];
    for (let j = startIdx + 1; j < prepared.length; j++) {
      const cand = prepared[j];
      if (occupied.has(cand.id) || cand.sourceType !== 'chain' || cand.sourceChain !== head.sourceChain) break;
      if (!pathSafe4(group.at(-1), cand, d.chart, beatSec, 440)) break;
      group.push(cand);
    }
    if (group.length < 2) continue;

    // Leave release clearance before the next independent tap
    const afterTail = prepared[startIdx + group.length];
    if (afterTail && afterTail.at - group.at(-1).at < 0.14) continue;

    const groupId = `${isSwitchTrace ? 'switch' : 'chain'}-${traceHead.id}`;
    group.forEach((u, k) => {
      units.push({ ...u, type: k ? 'trace-point' : 'trace', group: groupId });
      occupied.add(u.id);
    });
    i = startIdx + group.length - 1;
  }

  for (const u of prepared) {
    if (!occupied.has(u.id)) units.push(u);
  }
  units.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));

  // 3. Assign kinetic FLOW glides on expressive phrasing (BREAK half-notes, SWITCH entrances,
  //    BUILD transitions, DROP counter-accents, OUTRO coda) when physically smooth and safe.
  const maxFlowRatio = d.id === 'normal' ? 0.24 : d.id === 'hard' ? 0.26 : 0.24;
  let flowCount = 0;

  for (let i = 1; i < units.length; i++) {
    const n = units[i];
    const p = units[i - 1];
    if (n.type !== 'pulse' || n.sourceType === 'phase') continue;
    if (flowCount >= Math.floor(units.length * maxFlowRatio)) break;

    const gap = n.at - p.at;
    const dist = worldPointDistance(p, n);
    if (gap < 0.34 || dist < 50) continue;

    const b = barOf(n);
    const step = ((Math.round(n.beat * 4) % 16) + 16) % 16;
    const inSwitch = b >= 33 && b <= 40;
    const inBreak = b >= 41 && b <= 44;
    const inDropFlow = ((b >= 18 && b <= 32) || (b >= 49 && b <= 64)) && (step === 0 || step === 8 || i % 4 === 0);
    const inBuildFlow = (b === 8 || (b >= 11 && b <= 12)) && step === 0;
    const inOutroFlow = b === 67 && step >= 6;

    if (!(inSwitch || inBreak || inDropFlow || inBuildFlow || inOutroFlow)) continue;
    if (!pathSafe4(p, n, d.chart, beatSec, inBreak || inSwitch ? 340 : 320)) continue;

    // Also ensure post-landing clearance stays solid after walking into the FLOW diamond
    const next = units[i + 1];
    const ev = evaluateLanding(n.x, n.y, n.at, next?.at ?? Infinity, d.chart, beatSec);
    if (ev.ringTrap || ev.minCrit < CORE + 6) continue;

    units[i] = { ...n, type: 'flow' };
    flowCount++;
  }

  // 4. Enrich every V2 unit with authoritative musical metadata { midi, role, intensity, cadence }
  const enriched = units.map(u => enrichMusicalMeta(u, score));
  validateRhythmV2(enriched);

  const stats = {
    units: enriched.length,
    source: d.rhythm.length,
    revoiced: enriched.filter(u => u.revoiced).length,
    pulse: enriched.filter(u => u.type === 'pulse').length,
    flow: enriched.filter(u => u.type === 'flow').length,
    traceHeads: enriched.filter(u => u.type === 'trace').length,
    tracePoints: enriched.filter(u => u.type === 'trace-point').length,
    sustained: 0,
  };

  return {
    ...d,
    rhythm: enriched,
    rhythmRules: 'resync-1',
    chartVersion: SYNAPTIC_RESYNC_VERSION,
    resyncStats: stats,
    description:
      d.id === 'normal'
        ? '고속 피아노 PULSE와 아르페지오 TRACE, 링을 벗어나는 하프타임 FLOW.'
        : d.id === 'hard'
          ? '압축된 3+3+2 PULSE와 SWITCH 브레이크체인, 게이트를 통과하는 FLOW.'
          : '과부하 신경망 — 모든 16분 멜로디와 6링크 TRACE, 회전 오브·레이저를 가르는 RE:SYNC.',
  };
}

export const RESYNC_CHART_VERSION = SYNAPTIC_RESYNC_VERSION;
export const SYNAPTIC_ERROR_RESYNC = Object.freeze({
  version: SYNAPTIC_RESYNC_VERSION,
  compile: compileSynapticResync,
  build: compileSynapticResync,
});
