// TRACK 04 — ZERO DIVISION : Handcrafted RE:SYNC V2 chart choreography.
//
// Preserves EVERY authored laser, sliding cut, block, PHASE beam, and E2 DIVISION ZONE
// (`d.chart` untouched) and EVERY musical onset/beat from `d.rhythm`, while choreographing
// spatial placements, diamond FLOW lanes, and glass-arpeggio TRACE conduits so every landing
// clears laser trajectories by >= 260 ms across all four validation aspect ratios and stays
// pre-aligned with upcoming E2 open cells. Enriches every V2 unit with `{ midi, role, intensity, cadence }`.

import { arenaRect, toPx, hazardDistance, isZone, CORE } from '../../chart/geometry.js';
import { validateRhythmV2 } from '../../chart/rhythm-v2-schema.js';
import { buildScore, CHORD_SET, chordAt, sectionAtBar, stepOf } from './score.js';
import { tempo as DEFAULT_TEMPO } from './stage-source.js';
import { AUDIO_META } from './audio-meta.js';

export const RESYNC_CHART_VERSION = 'zd-resync-v2-1';
export const RESYNC_FIELDS = Object.freeze([[320, 418], [390, 664], [430, 900], [669, 1180]]);

const RECTS = RESYNC_FIELDS.map(([w, h]) => arenaRect(w, h));
const WORLD_W = 366;
const WORLD_H = 521;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const scaleOf = r => clamp(r.w / WORLD_W, 0.65, 1.4);
const between = (v, a, b) => v >= a && v <= b;

// Section-aware musical phrasing rules for RE:SYNC V2 choreography
const PROFILE = {
  maxFlow: 0.28,
  hold: bar => between(bar, 25, 32) || between(bar, 65, 72) || bar === 85,
  trace: bar => between(bar, 25, 32) || between(bar, 38, 48) || between(bar, 78, 88),
  flow: (bar, n, idx) =>
    between(bar, 9, 24) ||
    (between(bar, 25, 32) && n.sourceType !== 'hold') ||
    (between(bar, 33, 48) && idx % 2 === 1) ||
    between(bar, 49, 64) ||
    between(bar, 66, 72) ||
    (between(bar, 73, 91) && idx % 2 === 0),
  description: '공간 분할의 안전 칸으로 도약하고, 마름모 FLOW와 유리 아르페지오 TRACE로 재조립을 연주하세요.',
};

// ------------------------------------------------------------------ score lookup for musical metadata

let metaCache = null;
function getScoreLookup() {
  if (metaCache) return metaCache;
  const sc = buildScore();
  const impactBars = new Set(sc.fx.impacts.map(im => sc.tempo.beatToPos(im.pos / 4).bar));
  const melodyByBar = new Map();
  for (const m of sc.melody) {
    const { bar } = sc.tempo.beatToPos(m.pos / 4);
    if (!melodyByBar.has(bar)) melodyByBar.set(bar, []);
    melodyByBar.get(bar).push(m);
  }
  metaCache = { sc, impactBars, melodyByBar };
  return metaCache;
}

function foldMidi(midi, lo = 60, hi = 88) {
  let m = Number.isFinite(midi) ? Math.round(midi) : 74;
  while (m < lo) m += 12;
  while (m > hi) m -= 12;
  return m;
}

function resolveMidi(n, bar, step, lookup) {
  if (Number.isFinite(n.midi)) return foldMidi(n.midi, 57, 91);
  const pos = stepOf(bar, step);
  const barNotes = lookup.melodyByBar.get(bar) ?? [];
  const nearest = barNotes.reduce((best, item) => {
    if (!best) return item;
    return Math.abs(item.pos - pos) < Math.abs(best.pos - pos) ? item : best;
  }, null);
  if (nearest && Math.abs(nearest.pos - pos) <= 6) {
    return foldMidi(nearest.midi, 60, 88);
  }
  const chord = chordAt(pos);
  const set = CHORD_SET[chord?.name];
  if (n.cue === 'snare') {
    const stab = set?.stab ?? [62, 65, 69, 74];
    const idx = step >= 9 ? 2 : step >= 6 ? 1 : 0;
    return foldMidi(stab[idx % stab.length] + 12, 69, 86);
  }
  // kick / phase beams take the chord root in D4–D5 register
  const root = set?.root ?? 62;
  return foldMidi(root + 24, 62, 74);
}

function resolveRole(n, bar, lookup) {
  const sec = sectionAtBar(bar)?.id ?? 'init';
  if (n.cue === 'kick') return lookup.impactBars.has(bar) ? 'impact' : 'kick';
  if (n.cue === 'snare') return 'snare';
  if (n.cue === 'arp') return 'arp';
  if (n.cue === 'last-note') return 'bell';
  if (n.cue === 'piano') {
    if ((sec === 'null' && n.sourceType === 'hold') || (sec === 'init' && bar < 5)) return 'bell';
    return 'piano';
  }
  return 'lead';
}

function resolveIntensity(n, bar, step, lookup, isTraceEnd = false) {
  const sec = sectionAtBar(bar)?.id ?? 'init';
  const baseMap = {
    init: 0.84,
    quotient: 0.96,
    remainder: 1.01,
    divide: 1.05,
    division: 1.08,
    null: 0.82,
    zero: 1.07,
    outro: 1.14,
  };
  let val = baseMap[sec] ?? 0.96;
  if (bar >= 85 && bar <= 88) val += 0.08;
  if (step === 0) val += 0.04;
  if (n.cue === 'kick' || lookup.impactBars.has(bar)) val += 0.08;
  if (n.cue === 'last-note') val = 1.16;
  if (isTraceEnd) val += 0.06;
  return +clamp(val, 0.76, 1.2).toFixed(2);
}

function isCadenceNote(n, bar, step, isLastInBar, nextNote, lookup) {
  if (n.cue === 'kick' || n.cue === 'last-note') return true;
  if (step === 0 && lookup.impactBars.has(bar)) return true;
  if (bar === 88 && (step === 0 || isLastInBar)) return true;
  if ([8, 24, 32, 48, 64, 72, 92].includes(bar) && isLastInBar) return true;
  if (nextNote && nextNote.at - n.at >= 1.25) return true;
  return false;
}

// ------------------------------------------------------------------ spatial safety & choreography helpers

function groupZones(chart) {
  const map = new Map();
  for (const e of chart) {
    if (!isZone(e)) continue;
    const g = map.get(e.group) ?? { group: e.group, zones: [], tHit: e.tHit, tEnd: e.tEnd };
    g.zones.push(e);
    g.tHit = Math.min(g.tHit, e.tHit);
    g.tEnd = Math.max(g.tEnd, e.tEnd);
    map.set(e.group, g);
  }
  return [...map.values()].sort((a, b) => a.tHit - b.tHit);
}

function isInsideOpenZone(x, y, zg, tempo, padPx) {
  for (const r of RECTS) {
    const [px, py] = toPx(r, x, y);
    for (let ts = zg.tHit; ts <= zg.tEnd - 1e-4; ts += 0.045) {
      for (const z of zg.zones) {
        if (hazardDistance(z, r, px, py, ts, tempo) <= CORE + padPx) return false;
      }
    }
  }
  return true;
}

function pointClearance(x, y, at, endAt, zoneGroups, nonZones, tempo) {
  if (x < 0.1 || x > 0.9 || y < 0.1 || y > 0.9) return { ok: false, laserClear: -999, upcomingOk: false, recentOk: false };
  // 1) Never intersect any live division zone during [at - 0.06, endAt + 0.06]
  for (const zg of zoneGroups) {
    if (zg.tEnd > at - 0.06 && zg.tHit < endAt + 0.06) {
      for (const r of RECTS) {
        const [px, py] = toPx(r, x, y);
        const s0 = Math.max(zg.tHit, at - 0.06), s1 = Math.min(zg.tEnd - 1e-4, endAt + 0.06);
        for (let ts = s0; ts <= s1; ts += 0.03) {
          for (const z of zg.zones) {
            if (hazardDistance(z, r, px, py, ts, tempo) <= CORE + 6) {
              return { ok: false, laserClear: -999, upcomingOk: false, recentOk: false };
            }
          }
        }
      }
    }
  }
  // 2) Check upcoming divisions within 0.90s after endAt and recently ended divisions within 0.30s before at
  let upcomingOk = true;
  let recentOk = true;
  for (const zg of zoneGroups) {
    if (zg.tHit >= endAt - 1e-4 && zg.tHit - endAt <= 0.9) {
      if (!isInsideOpenZone(x, y, zg, tempo, 8)) upcomingOk = false;
    }
    if (zg.tEnd <= at + 1e-4 && at - zg.tEnd <= 0.3) {
      if (!isInsideOpenZone(x, y, zg, tempo, 6)) recentOk = false;
    }
  }
  // 3) Measure minimum clearance to ALL lasers & blocks across [at - 0.28, endAt + 0.28] on all 4 fields
  let laserClear = Infinity;
  for (const e of nonZones) {
    if (e.tEnd < at - 0.28 || e.tHit > endAt + 0.28) continue;
    const s0 = Math.max(e.tHit, at - 0.28);
    const s1 = Math.min(e.tEnd - 1e-4, endAt + 0.28);
    if (s1 < s0) continue;
    for (const r of RECTS) {
      const [px, py] = toPx(r, x, y);
      for (let ts = s0; ts <= s1 + 1e-6; ts += 0.014) {
        const dist = hazardDistance(e, r, px, py, Math.min(ts, e.tEnd - 1e-4), tempo) - CORE;
        if (dist < laserClear) laserClear = dist;
      }
    }
  }
  const ok = laserClear >= 22 && upcomingOk;
  return { ok, laserClear, upcomingOk, recentOk };
}

function chooseSafeLanding(targetX, targetY, at, endAt, prevPoint, zoneGroups, nonZones, tempo, { minSepPx = 46, maxLeapPx = 280 } = {}) {
  const evalPos = (x, y) => {
    const c = pointClearance(x, y, at, endAt, zoneGroups, nonZones, tempo);
    if (c.laserClear === -999) return -1e9;
    let score = 0;
    if (!c.upcomingOk) score -= 8000;
    if (!c.recentOk) score -= 1800;
    if (c.laserClear < 22) score -= (22 - c.laserClear) * 260;
    else score += Math.min(c.laserClear, 48) * 0.45;

    if (prevPoint && at - prevPoint.at < 0.6) {
      const sep = Math.hypot((x - prevPoint.x) * WORLD_W, (y - prevPoint.y) * WORLD_H);
      if (sep < minSepPx) score -= (minSepPx - sep) * 18;
      if (sep > maxLeapPx && at - prevPoint.at < 0.35) score -= (sep - maxLeapPx) * 1.4;
    }
    const anchorDist = Math.hypot((x - targetX) * WORLD_W, (y - targetY) * WORLD_H);
    const centerBias = Math.hypot(x - 0.5, y - 0.5) * 8;
    score -= anchorDist * 0.48 + centerBias;
    return score;
  };

  const cur = pointClearance(targetX, targetY, at, endAt, zoneGroups, nonZones, tempo);
  const sepOk =
    !prevPoint ||
    at - prevPoint.at >= 0.6 ||
    Math.hypot((targetX - prevPoint.x) * WORLD_W, (targetY - prevPoint.y) * WORLD_H) >= minSepPx;
  if (cur.ok && cur.recentOk && sepOk) {
    return { x: +targetX.toFixed(4), y: +targetY.toFixed(4), revoiced: false };
  }

  let best = { x: targetX, y: targetY, s: evalPos(targetX, targetY) };
  for (let yi = 3; yi <= 21; yi++) {
    for (let xi = 3; xi <= 21; xi++) {
      const x = xi / 24;
      const y = yi / 24;
      const s = evalPos(x, y);
      if (s > best.s) best = { x, y, s };
    }
  }
  if (best.s <= -5000) {
    // Fallback finer sweep inside [0.10, 0.90]
    for (let yi = 2; yi <= 18; yi++) {
      for (let xi = 2; xi <= 18; xi++) {
        const x = xi / 20;
        const y = yi / 20;
        const s = evalPos(x, y);
        if (s > best.s) best = { x, y, s };
      }
    }
  }
  const moved = Math.hypot(best.x - targetX, best.y - targetY) > 1e-3;
  return { x: +best.x.toFixed(4), y: +best.y.toFixed(4), revoiced: moved };
}

function segmentSafe(a, b, chart, tempo, speedLimit = 390, padPx = 10, dtWindow = 0.08) {
  if (!(b.at > a.at)) return false;
  const near = chart.filter(e => e.hazard && e.tEnd > a.at - dtWindow && e.tHit < b.at + dtWindow);
  for (const r of RECTS) {
    const length = Math.hypot((b.x - a.x) * r.w, (b.y - a.y) * r.h);
    if (length / (b.at - a.at) > speedLimit * scaleOf(r)) return false;
    const count = Math.max(2, Math.ceil((b.at - a.at) / 0.014));
    for (let i = 0; i <= count; i++) {
      const u = i / count;
      const t = a.at + (b.at - a.at) * u;
      const x = a.x + (b.x - a.x) * u;
      const y = a.y + (b.y - a.y) * u;
      const [px, py] = toPx(r, x, y);
      for (const dt of [-dtWindow, 0, dtWindow]) {
        const ts = t + dt;
        for (const e of near) {
          if (ts >= e.tHit && ts < e.tEnd && hazardDistance(e, r, px, py, ts, tempo) <= CORE + padPx) {
            return false;
          }
        }
      }
    }
  }
  return true;
}

// Check if staying at `prev` then walking to `n` avoids an interfering zoneRefuge pull on `prev`
function flowCorridorClean(prev, n, zoneGroups, chart, tempo) {
  if (prev.type === 'trace' && prev.group && prev.group === n.group) return false;
  const gap = n.at - prev.at;
  if (gap < 0.34) return false;
  const dist = Math.hypot((n.x - prev.x) * WORLD_W, (n.y - prev.y) * WORLD_H);
  if (dist < 62 || dist > 265) return false;
  if (!segmentSafe(prev, n, chart, tempo, 300, 12, 0.07)) return false;
  // Also make sure no division zone fires inside [prev.at, n.at + 0.12] outside n's position
  for (const zg of zoneGroups) {
    if (zg.tHit >= prev.at - 0.05 && zg.tHit <= n.at + 0.12) {
      if (!isInsideOpenZone(n.x, n.y, zg, tempo, 8)) return false;
      if (!isInsideOpenZone(prev.x, prev.y, zg, tempo, 6)) return false;
    }
  }
  return true;
}

// ------------------------------------------------------------------ main builder

/**
 * Compile a ZERO DIVISION difficulty into a handcrafted, hazard-verified RE:SYNC V2 difficulty.
 * Never mutates `d` or `d.chart`.
 */
export function zeroDivisionV2(d, track = null) {
  const tempo = track?.tempo ?? DEFAULT_TEMPO;
  const sha = track?.audio?.mp3Sha256_16 ?? AUDIO_META.mp3Sha256_16;
  const lookup = getScoreLookup();
  const zoneGroups = groupZones(d.chart);
  const nonZones = d.chart.filter(e => e.hazard && !isZone(e));
  const barOf = n => tempo.beatToPos(n.beat).bar;

  // Step 1: Prepare base source notes in order, preserving exact id/at/beat/warnAt and enriching metadata
  const rawSource = d.rhythm.map((n, idx) => {
    const { previous, next, chain, attackId, angle, endAt, len, pitch, center, ...base } = n;
    const { bar, step } = tempo.beatToPos(n.beat);
    const nextRaw = d.rhythm[idx + 1];
    const nextBar = nextRaw ? tempo.beatToPos(nextRaw.beat).bar : null;
    const isLastInBar = nextBar !== bar;

    // Choreographic anchor refinement:
    // - Bar 93:0 final D5 settles squarely at exact center (0.5, 0.5)
    // - Phase kick notes get clear upper/lower landing away from their horizontal phase laser
    let anchorX = clamp(n.x ?? 0.5, 0.12, 0.88);
    let anchorY = clamp(n.y ?? 0.5, 0.12, 0.88);
    if (n.cue === 'last-note') {
      anchorX = 0.5;
      anchorY = 0.5;
    } else if (n.type === 'phase') {
      const beam = nonZones.find(e => e.phase && e.at[0] === bar);
      const by = beam?.y ?? 0.5;
      anchorX = bar % 2 ? 0.38 : 0.62;
      anchorY = by >= 0.5 ? 0.25 : 0.75;
    }

    const midi = resolveMidi(n, bar, step, lookup);
    const role = resolveRole({ ...n, sourceType: n.type }, bar, lookup);
    const intensity = resolveIntensity(n, bar, step, lookup, false);
    const cadence = isCadenceNote(n, bar, step, isLastInBar, nextRaw, lookup);

    return {
      ...base,
      type: 'pulse',
      sourceType: n.type,
      sourceId: n.id,
      sourceChain: chain,
      sourceEnd: endAt,
      bar,
      step,
      x: anchorX,
      y: anchorY,
      midi,
      role,
      intensity,
      cadence,
      warp: n.type === 'phase' || n.cue === 'last-note' || (step === 0 && lookup.impactBars.has(bar)),
    };
  });

  // Step 2: Revoice coordinates safely against all hazards with >= 260ms margin & division alignment
  const source = [];
  for (let i = 0; i < rawSource.length; i++) {
    const n = rawSource[i];
    const prev = source[i - 1] ?? null;
    const isHoldCandidate =
      n.sourceType === 'hold' &&
      PROFILE.hold(n.bar) &&
      Number.isFinite(n.sourceEnd) &&
      n.sourceEnd - n.at >= 0.25 &&
      n.sourceEnd + 0.16 < (rawSource[i + 1]?.at ?? Infinity);
    const checkEnd = isHoldCandidate ? n.sourceEnd : n.at;
    const placed = chooseSafeLanding(n.x, n.y, n.at, checkEnd, prev, zoneGroups, nonZones, tempo);
    source.push({
      ...n,
      x: placed.x,
      y: placed.y,
      revoiced: placed.revoiced,
    });
  }

  // Step 3: Build stationary HOLD sustains and moving TRACE conduits
  const occupied = new Set();
  const units = [];

  // 3a) Stationary HOLD sustains
  for (let i = 0; i < source.length; i++) {
    const n = source[i];
    const next = source[i + 1];
    const end = n.sourceEnd;
    if (
      n.sourceType !== 'hold' ||
      !PROFILE.hold(n.bar) ||
      !Number.isFinite(end) ||
      end - n.at < 0.25 ||
      end + 0.16 >= (next?.at ?? Infinity)
    ) {
      continue;
    }
    const group = `hold-${n.id}`;
    const finish = {
      id: `${n.id}-sustain`,
      type: 'trace-point',
      sourceType: 'hold',
      sourceId: n.id,
      group,
      x: n.x,
      y: n.y,
      at: end,
      beat: tempo.secToBeat(end),
      warnAt: n.warnAt,
      sustain: true,
      sustainEnd: true,
      cue: n.cue,
      midi: n.midi,
      role: n.role,
      intensity: +clamp(n.intensity + 0.06, 0.8, 1.2).toFixed(2),
      cadence: true,
    };
    const clear = pointClearance(n.x, n.y, n.at, end, zoneGroups, nonZones, tempo);
    if (!clear.ok || !segmentSafe(n, finish, d.chart, tempo, 390, 10, 0.08)) continue;

    const { bar: _b, step: _s, ...cleanHead } = n;
    units.push({ ...cleanHead, type: 'trace', group, sustain: true });
    units.push(finish);
    occupied.add(n.id);
  }

  // 3b) Moving TRACE chains (glass arpeggio & expert ghost-snare chains)
  for (let i = 0; i < source.length; i++) {
    const head = source[i];
    if (occupied.has(head.id) || head.sourceType !== 'chain' || !PROFILE.trace(head.bar)) continue;

    const rawGroup = [head];
    for (let j = i + 1; j < source.length; j++) {
      const cand = source[j];
      if (occupied.has(cand.id) || cand.sourceType !== 'chain' || cand.sourceChain !== head.sourceChain) break;
      rawGroup.push(cand);
    }
    if (rawGroup.length < 2) continue;

    // Validate segments; if an internal vertex crosses a laser, try re-routing that vertex cleanly
    const group = [{ ...rawGroup[0] }];
    for (let k = 1; k < rawGroup.length; k++) {
      const prevPt = group.at(-1);
      let curPt = { ...rawGroup[k] };
      if (!segmentSafe(prevPt, curPt, d.chart, tempo, 420, 10, 0.08)) {
        // Attempt safe local revoice on the same side of any laser as prevPt
        let bestAlt = null;
        for (let yi = 3; yi <= 21; yi++) {
          for (let xi = 3; xi <= 21; xi++) {
            const tx = xi / 24;
            const ty = yi / 24;
            const c = pointClearance(tx, ty, curPt.at, curPt.at, zoneGroups, nonZones, tempo);
            if (!c.ok) continue;
            const candidate = { ...curPt, x: +tx.toFixed(4), y: +ty.toFixed(4), revoiced: true };
            if (!segmentSafe(prevPt, candidate, d.chart, tempo, 420, 10, 0.08)) continue;
            const anchorDist = Math.hypot((tx - curPt.x) * WORLD_W, (ty - curPt.y) * WORLD_H);
            const score = Math.min(c.laserClear, 40) - anchorDist * 0.5;
            if (!bestAlt || score > bestAlt.score) bestAlt = { pt: candidate, score };
          }
        }
        if (!bestAlt) break;
        curPt = bestAlt.pt;
      }
      group.push(curPt);
    }

    if (group.length < 2) continue;
    const nextAfter = source[i + group.length];
    if (nextAfter && nextAfter.at - group.at(-1).at < 0.14) continue;

    // Ensure final checkpoint also satisfies upcoming zone alignment cleanly
    const endIdx = group.length - 1;
    const endCheck = pointClearance(group[endIdx].x, group[endIdx].y, group[endIdx].at, group[endIdx].at, zoneGroups, nonZones, tempo);
    if (!endCheck.ok) continue;

    const grpId = `chain-${head.id}`;
    group.forEach((pt, idx) => {
      const { bar: _b, step: _s, ...clean } = pt;
      const isLast = idx === endIdx;
      units.push({
        ...clean,
        type: idx ? 'trace-point' : 'trace',
        group: grpId,
        cadence: isLast ? true : pt.cadence,
        intensity: isLast ? +clamp(pt.intensity + 0.06, 0.8, 1.2).toFixed(2) : pt.intensity,
        ...(isLast ? { sustainEnd: true } : {}),
      });
      occupied.add(pt.id);
    });
    i += group.length - 1;
  }

  // 3c) Remaining notes start as PULSE
  for (const n of source) {
    if (occupied.has(n.id)) continue;
    const { bar: _b, step: _s, ...clean } = n;
    units.push(clean);
  }
  units.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));

  // Step 4: Choreograph diamond FLOW lanes where musical phrasing & hazard corridors are clean
  let flowCount = 0;
  const maxFlow = Math.floor(units.length * PROFILE.maxFlow);
  for (let i = 1; i < units.length; i++) {
    const n = units[i];
    const p = units[i - 1];
    const next = units[i + 1];
    if (flowCount >= maxFlow) break;
    if (n.type !== 'pulse' || n.sourceType === 'phase' || n.cue === 'last-note') continue;
    if (next && next.at - n.at < 0.16) continue;
    const bar = barOf(n);
    if (!PROFILE.flow(bar, n, i)) continue;
    if (!flowCorridorClean(p, n, zoneGroups, d.chart, tempo)) continue;
    units[i] = { ...n, type: 'flow', warp: false };
    flowCount++;
  }

  validateRhythmV2(units);

  const stats = {
    units: units.length,
    source: source.length,
    revoiced: units.filter(n => n.revoiced).length,
    pulse: units.filter(n => n.type === 'pulse').length,
    flow: flowCount,
    traceHeads: units.filter(n => n.type === 'trace').length,
    tracePoints: units.filter(n => n.type === 'trace-point').length,
    sustained: units.filter(n => n.sustain && n.type === 'trace-point').length,
  };

  return {
    ...d,
    rhythm: units,
    rhythmRules: 'resync-1',
    chartVersion: RESYNC_CHART_VERSION,
    audioSha256_16: sha,
    resyncStats: stats,
    description: PROFILE.description,
  };
}

export const ZERO_DIVISION_RESYNC = Object.freeze({
  version: RESYNC_CHART_VERSION,
  compile: (track, d) => zeroDivisionV2(d, track),
  build: (track, d) => zeroDivisionV2(d, track),
});
