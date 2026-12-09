// Source-derived RE:SYNC V2 compiler for TR01 — LOST SIGNAL.
// Legacy baked charts remain byte-identical; record-identity hashed fields
// { id, type, group, at, warnAt, x, y, endAt } and RESYNC_CHART_VERSION stay preserved
// while enriching every V2 note with musical metadata { midi, role, intensity, cadence }.
import { validateRhythmV2 } from '../../chart/rhythm-v2-schema.js';
import { arenaRect, toPx, hazardDistance, CORE } from '../../chart/geometry.js';
import { tempo } from './stage-source.js';
import { MELODY, buildScore } from './score.js';

export const RESYNC_CHART_VERSION = 'ls-resync-pilot-7';

// Reject a trace if its straight, timed centerline intersects an existing hazard
// on any of the four initial validation fields. Do not erase the original hazards.
const fields = [[320, 418], [390, 664], [430, 900], [669, 1180]];

function safeTrace(group, chart) {
  const hazards = chart.filter(e => e.hazard && e.tEnd > group[0].at - 0.045 && e.tHit < group.at(-1).at + 0.045);
  for (const [w, h] of fields) {
    const r = arenaRect(w, h);
    for (let i = 1; i < group.length; i++) {
      const a = group[i - 1], b = group[i], steps = Math.ceil((b.at - a.at) / 0.012);
      for (let j = 0; j <= steps; j++) {
        const u = j / steps, t = a.at + (b.at - a.at) * u;
        const [x, y] = toPx(r, a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u);
        for (const dt of [-0.045, 0, 0.045]) {
          if (hazards.some(e => t + dt >= e.tHit && t + dt < e.tEnd && hazardDistance(e, r, x, y, t + dt, tempo) <= CORE + 2)) {
            return false;
          }
        }
      }
    }
  }
  return true;
}

const round3 = v => Math.round(v * 1000) / 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let scoreIndexCache = null;
function scoreIndex() {
  if (scoreIndexCache) return scoreIndexCache;
  const sc = buildScore();
  const melodyByPos = new Map();
  for (const n of MELODY) melodyByPos.set(n.pos, n);
  const arpByPos = new Map();
  for (const n of sc.arp) if (!n.layer) arpByPos.set(n.pos, n);
  const kickPos = new Set(sc.drums.kick.map(k => k.pos));
  const snarePos = new Set(sc.drums.snare.filter(s => !s.ghost && !s.roll).map(s => s.pos));
  const impactPos = new Set(sc.fx.impacts.map(x => x.pos));
  scoreIndexCache = { melodyByPos, arpByPos, kickPos, snarePos, impactPos };
  return scoreIndexCache;
}

const SECTION_ARRIVAL_BARS = new Set([9, 17, 21, 25, 29, 37, 41, 45, 48]);
const DROP_IMPACT_BARS = new Set([17, 21, 25, 37, 41, 45]);

function enrichNote(n, idx, all) {
  const { melodyByPos, arpByPos, kickPos, snarePos, impactPos } = scoreIndex();
  const pos = Math.round(n.beat * 4);
  const bar = Math.floor(pos / 16) + 1;
  const step = ((pos % 16) + 16) % 16;

  const mel = melodyByPos.get(pos);
  const arp = arpByPos.get(pos);
  const midi = Number.isFinite(n.midi) ? n.midi : (mel?.midi ?? arp?.midi ?? 77);

  const isPickup = (bar === 16 || bar === 36) && step >= 10 && step <= 13;
  const isDropOrFinal = (bar >= 17 && bar <= 28) || (bar >= 37 && bar <= 44);
  const isImpactDownbeat = DROP_IMPACT_BARS.has(bar) && step === 0 && n.type === 'pulse';
  const isTraceTail = n.type === 'trace-point' && (all[idx + 1]?.group !== n.group);

  let role;
  if (n.cue === 'arp') role = 'arp';
  else if (isPickup) role = 'pickup';
  else if (isImpactDownbeat && (kickPos.has(pos) || impactPos.has(pos))) role = 'kick';
  else if (isDropOrFinal && snarePos.has(pos) && n.type === 'flow') role = 'snare';
  else if (isDropOrFinal) role = 'lead';
  else role = 'piano';

  const vel = Number.isFinite(mel?.vel) ? mel.vel : Number.isFinite(arp?.vel) ? arp.vel : 0.72;
  const sectionLift = bar >= 37 && bar <= 44 ? 0.08 : bar >= 17 && bar <= 28 ? 0.05 : bar >= 9 && bar <= 16 ? 0.02 : 0;
  const cadence = Boolean(
    (step === 0 && SECTION_ARRIVAL_BARS.has(bar)) ||
    (bar === 28 && step === 8) ||
    (bar === 43 && step === 6) ||
    ((bar === 16 || bar === 36) && step === 13) ||
    (bar === 48 && step === 0) ||
    isTraceTail ||
    impactPos.has(pos)
  );
  const rawIntensity = 0.76 + vel * 0.34 + sectionLift + (cadence ? 0.05 : 0);
  const intensity = round3(clamp(rawIntensity, 0.76, 1.18));

  return { ...n, midi, role, intensity, cadence };
}

export function lostSignalV2(d) {
  const source = d.rhythm;
  const eligible = source.filter(n => n.type !== 'phase');
  const groups = new Map();
  for (const n of eligible) {
    if (n.type === 'chain') {
      if (!groups.has(n.chain)) groups.set(n.chain, []);
      groups.get(n.chain).push(n);
    }
  }
  // Start with easier movement chains. Only selected phrases become continuous traces.
  // For Expert dense arps, keep taps unless the chain's full travel budget is safe.
  const traceBars = new Set(d.id === 'expert' ? [25, 27] : [25, 26, 27]);
  const traceGroups = new Map();
  for (const [bar, g] of groups) {
    if (!traceBars.has(bar) || g.length < 2) continue;
    const feasible = g.slice(1).every((n, i) => Math.hypot((n.x - g[i].x) * 366, (n.y - g[i].y) * 521) / (n.at - g[i].at) < 440);
    if (feasible && safeTrace(g, d.chart)) traceGroups.set(bar, g);
  }
  const baseNotes = eligible.map((n, i) => {
    const { previous, next, chain, attackId, angle, ...base } = n;
    const group = traceGroups.get(chain);
    if (group) return { ...base, type: group[0].id === n.id ? 'trace' : 'trace-point', group: 'trace-' + chain };
    // FLOW in BUILD and selected later phrases, only with enough travel time.
    const prev = eligible[i - 1], bar = Math.floor(n.beat / 4) + 1;
    const gap = prev ? n.at - prev.at : 0;
    const dist = prev ? Math.hypot((n.x - prev.x) * 366, (n.y - prev.y) * 521) : Infinity;
    const wantFlow = (bar >= 9 && bar <= 16) || (bar >= 29 && bar <= 36) || (bar >= 37 && bar <= 44 && i % 3 === 0);
    const flow = wantFlow && prev && gap >= 0.34 && dist >= 55 && dist / gap < 330 && !traceGroups.has(prev.chain);
    return { ...base, type: flow ? 'flow' : 'pulse' };
  });

  const notes = baseNotes.map((n, idx) => enrichNote(n, idx, baseNotes));
  validateRhythmV2(notes);
  return {
    ...d,
    rhythm: notes,
    rhythmRules: 'resync-1',
    chartVersion: RESYNC_CHART_VERSION,
    description: '원형은 터치 · 마름모는 이동 수집 · 연결된 원은 궤적 따라가기. RE:SYNC 첫 채보.',
  };
}

export function buildLostSignalResync(_track, d) {
  return lostSignalV2(d);
}

export const LOST_SIGNAL_RESYNC = Object.freeze({
  version: RESYNC_CHART_VERSION,
  compile: buildLostSignalResync,
  build: buildLostSignalResync,
});
