// Offline chart validation: music sync, telegraph time, and playability.
// Used by tests/ (node --test) and tools/validate-chart.mjs. No DOM required.
import { arenaRect, hazardDistance, CORE, GRAZE, isZone, openCells } from './geometry.js';

// Absolute grid step of an event: compileChart stores it as `pos` (E1 — meter-aware); hand-made
// events without it are 4/4.
const posOf = e => e.pos ?? (e.at[0] - 1) * 16 + e.at[1];

/** Every cue must coincide with the musical event it claims to follow (exact 16th/32nd grid). */
export function checkSync(compiled, score) {
  const errors = [];
  const has = (arr, pos, pred = () => true) => Array.isArray(arr) && arr.some(h => Math.abs(h.pos - pos) < 1e-6 && pred(h));
  for (const e of compiled) {
    const p = e.echoOriginPos ?? posOf(e), D = score.drums;
    let ok = true;
    switch (e.cue) {
      case 'kick': ok = has(D.kick, p); break;
      case 'snare': ok = has(D.snare, p) || has(D.clap, p); break;
      case 'roll': ok = has(D.snare, p, h => h.roll); break;
      case 'tom': ok = has(D.tom, p); break;
      case 'arp': ok = has(score.arp, p); break;
      case 'piano': ok = has(score.melody, p); break;
      case 'bell': ok = has(score.bell, p); break;
      case 'bass': ok = has(score.bass, p); break;
      case 'impact': ok = score.fx.impacts.some(m => m.pos === p); break;
      case 'stutter': ok = score.fx.stutters.some(s => p >= s.from && p < s.to); break;
      case 'last-note': ok = score.lastNote.pos === p; break;
      default: ok = true;
    }
    if (!ok) errors.push(`cue '${e.cue}' has no matching note at bar ${e.at[0]} step ${e.at[1]} (${e.type})`);
  }
  return errors;
}

export function checkTelegraphs(compiled, { minWarnSec }) {
  return compiled.filter(e => e.hazard && e.tHit - e.tWarn < minWarnSec - 1e-9)
    .map(e => `warn ${(e.tHit - e.tWarn).toFixed(3)}s < ${minWarnSec}s at bar ${e.at[0]} step ${e.at[1]} (${e.type})`);
}

function grid(rect, cell) {
  const nx = Math.floor(rect.w / cell) + 1, ny = Math.floor(rect.h / cell) + 1;
  const xs = Float64Array.from({ length: nx }, (_, i) => rect.l + Math.min(rect.w, i * cell));
  const ys = Float64Array.from({ length: ny }, (_, j) => rect.t + Math.min(rect.h, j * cell));
  return { nx, ny, xs, ys, n: nx * ny };
}

function maskOf(e, rect, g, t, beatSec, margin) {
  const m = new Uint8Array(g.n), lim = CORE + margin;
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) if (hazardDistance(e, rect, g.xs[i], g.ys[j], t, beatSec) <= lim) m[j * g.nx + i] = 1;
  return m;
}

const isStatic = e => (e.type === 'laser' && !e.sweep && !e.slide) || (e.type === 'gate' && (e.gapEnd == null || e.gapEnd === e.gap)) || (e.type === 'block' && !e.move);

/**
 * Reachable-set simulation without dashing. A cell is reachable at time t if the player could be
 * there, alive, having moved at most `speed` px/s since the start. Fails if the set empties.
 */
export function simulateReachability(compiled, { W, H, beatSec, cell = 6, dt = 1 / 60, speed = 360, margin = 2, start = [0.5, 0.5] }) {
  const rect = arenaRect(W, H), g = grid(rect, cell);
  const hazards = compiled.filter(e => e.hazard);
  const masks = new Map(hazards.filter(isStatic).map(e => [e.id, maskOf(e, rect, g, 0, beatSec, margin)]));
  let R = new Uint8Array(g.n), next = new Uint8Array(g.n), unsafe = new Uint8Array(g.n);
  const si = Math.round((start[0] * rect.w) / cell), sj = Math.round((start[1] * rect.h) / cell);
  R[Math.min(g.ny - 1, sj) * g.nx + Math.min(g.nx - 1, si)] = 1;
  const k = Math.floor(speed * dt / cell + 1e-9);
  if (k < 1) throw new RangeError('adjust cell or timestep for the movement speed');
  const tEnd = Math.max(...hazards.map(e => e.tEnd)) + 0.1;
  let minReach = Infinity, minReachAt = 0, minSafeFrac = 1, minSafeAt = 0;
  for (let t = 0; t <= tEnd; t += dt) {
    unsafe.fill(0);
    let any = false;
    for (const e of hazards) {
      if (t < e.tHit || t >= e.tEnd) continue;
      any = true;
      const m = masks.get(e.id) || maskOf(e, rect, g, t, beatSec, margin);
      for (let i = 0; i < g.n; i++) unsafe[i] |= m[i];
    }
    for (let r = 0; r < k; r++) { // cardinal movement by one cell
      next.fill(0);
      for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
        if (!R[j * g.nx + i]) continue;
        for (let dj = -1; dj <= 1; dj++) { const jj = j + dj; if (jj < 0 || jj >= g.ny) continue; for (let di = -1; di <= 1; di++) { const ii = i + di; if (Math.abs(di) + Math.abs(dj) <= 1 && ii >= 0 && ii < g.nx && !unsafe[jj * g.nx + ii]) next[jj * g.nx + ii] = 1; } }
      }
      [R, next] = [next, R];
    }
    let count = 0, safe = 0;
    for (let i = 0; i < g.n; i++) { if (!unsafe[i]) safe++; if (R[i] && unsafe[i]) R[i] = 0; if (R[i]) count++; }
    if (any) {
      if (count < minReach) { minReach = count; minReachAt = t; }
      if (safe / g.n < minSafeFrac) { minSafeFrac = safe / g.n; minSafeAt = t; }
    }
    if (count === 0) {
      const act = hazards.filter(e => t >= e.tHit && t < e.tEnd).map(e => `${e.type}@${e.at.join(':')}`);
      return { ok: false, failAt: t, active: act, rect };
    }
  }
  return { ok: true, minReachableCells: minReach, minReachAt, minSafeFrac, minSafeAt, cells: g.n, rect };
}

/**
 * Escape check: for each attack (group), wherever the player stands when its telegraph appears,
 * a cell that stays safe for the whole active window is reachable before it fires.
 * maxDist ≤ escapeSpeed × (warn − reaction).
 */
export function checkEscape(compiled, { W, H, beatSec, cell = 6, escapeSpeed = 300, reaction = 0.3, margin = 2 }) {
  const rect = arenaRect(W, H), g = grid(rect, cell);
  const hazards = compiled.filter(e => e.hazard);
  const groups = new Map();
  for (const e of hazards) { const k = e.group ?? `#${e.id}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
  const errors = []; let worst = { ratio: 0 };
  for (const [key, evs] of groups) {
    const tHit = Math.min(...evs.map(e => e.tHit)), tEnd = Math.max(...evs.map(e => e.tEnd));
    const warn = Math.min(...evs.map(e => e.tHit - e.tWarn));
    const overlapping = hazards.filter(e => e.tHit < tEnd && e.tEnd > tHit);
    const unsafe = new Uint8Array(g.n);
    for (const e of overlapping) {
      const steps = isStatic(e) ? [e.tHit] : Array.from({ length: 8 }, (_, i) => Math.max(e.tHit, tHit) + i / 7 * (Math.min(e.tEnd, tEnd) - Math.max(e.tHit, tHit)));
      for (const t of steps) { const m = maskOf(e, rect, g, t, beatSec, margin); for (let i = 0; i < g.n; i++) unsafe[i] |= m[i]; }
    }
    // multi-source BFS (cardinal) from safe cells
    const dist = new Int32Array(g.n).fill(-1), q = new Int32Array(g.n); let h = 0, tl = 0;
    for (let i = 0; i < g.n; i++) if (!unsafe[i]) { dist[i] = 0; q[tl++] = i; }
    if (tl === 0) { errors.push(`${key}: no safe cell at all at ${tHit.toFixed(2)}s`); continue; }
    while (h < tl) {
      const c = q[h++], i = c % g.nx, j = (c / g.nx) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj; if (Math.abs(di) + Math.abs(dj) > 1 || ii < 0 || jj < 0 || ii >= g.nx || jj >= g.ny) continue;
        const nc = jj * g.nx + ii; if (dist[nc] < 0) { dist[nc] = dist[c] + 1; q[tl++] = nc; }
      }
    }
    let maxD = 0; for (let i = 0; i < g.n; i++) maxD = Math.max(maxD, dist[i]);
    const need = maxD * cell, allowed = escapeSpeed * (warn - reaction);
    const ratio = need / Math.max(1e-6, allowed);
    if (ratio > worst.ratio) worst = { ratio, key, at: evs[0].at, need, allowed };
    if (need > allowed) errors.push(`${key} at ${evs[0].at.join(':')}: worst-case escape ${need.toFixed(0)}px > ${allowed.toFixed(0)}px allowed`);
  }
  return { errors, worst };
}

/** Attacks per second over a sliding window (density report for difficulty tuning). */
export function densityProfile(compiled, { window = 4 } = {}) {
  const hits = compiled.filter(e => e.hazard).map(e => e.tHit).sort((a, b) => a - b);
  let peak = 0, peakAt = 0;
  for (let i = 0, j = 0; i < hits.length; i++) { while (hits[i] - hits[j] > window) j++; const d = (i - j + 1) / window; if (d > peak) { peak = d; peakAt = hits[i]; } }
  return { total: hits.length, peakPerSec: peak, peakAt, avgPerSec: hits.length / Math.max(1, hits[hits.length - 1] - hits[0]) };
}

/** E2 fairness rule: no moment may cover more than this share of the arena with lethal surface. */
export const MAX_COVERAGE = 0.75;

/**
 * Largest share of the arena that is lethal at once (pure geometry, no player margin), sampled at
 * the start, middle and end of every attack's active window. Errors above `max` (a 4-way division
 * leaving one quadrant open is exactly 75% and allowed).
 */
export function checkCoverage(compiled, { W, H, beatSec, cell = 8, max = MAX_COVERAGE }) {
  const rect = arenaRect(W, H), g = grid(rect, cell);
  const hazards = compiled.filter(e => e.hazard);
  const times = [...new Set(hazards.flatMap(e => [e.tHit + 1e-4, (e.tHit + e.tEnd) / 2, e.tEnd - 1e-4]))].sort((a, b) => a - b);
  let peak = 0, peakAt = 0;
  const errors = [], cover = new Uint8Array(g.n);
  for (const t of times) {
    const live = hazards.filter(e => t >= e.tHit && t < e.tEnd);
    if (!live.length) continue;
    cover.fill(0);
    for (const e of live) for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
      const k = j * g.nx + i;
      if (!cover[k] && hazardDistance(e, rect, g.xs[i], g.ys[j], t, beatSec) < 0) cover[k] = 1;
    }
    let n = 0; for (let k = 0; k < g.n; k++) n += cover[k];
    const frac = n / g.n;
    if (frac > peak) { peak = frac; peakAt = t; }
    if (frac > max + 1e-9 && errors.length < 20) errors.push(`${(frac * 100).toFixed(1)}% of the arena lethal at ${t.toFixed(2)}s (> ${max * 100}%)`);
  }
  return { peak, peakAt, errors };
}

/**
 * E2 ZONE rule: whenever zones divide the arena, at least one cell stays open, and it is big
 * enough to stand in with the graze band to spare (2 × (CORE + GRAZE) px on each side).
 * Checked over every zone attack's active window (moving zones sampled 8 times).
 */
export function checkZones(compiled, { W, H, beatSec, minCell = 2 * (CORE + GRAZE) }) {
  const rect = arenaRect(W, H), zones = compiled.filter(isZone);
  const groups = new Map();
  for (const e of zones) { const k = e.group ?? `#${e.id}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
  const errors = [];
  let tightest = { edge: Infinity };
  for (const [key, evs] of groups) {
    const t0 = Math.min(...evs.map(e => e.tHit)), t1 = Math.max(...evs.map(e => e.tEnd));
    const moving = zones.some(e => e.move && e.tHit < t1 && e.tEnd > t0);
    const samples = moving ? Array.from({ length: 8 }, (_, i) => t0 + 1e-4 + i / 7 * (t1 - t0 - 2e-4)) : [t0 + 1e-4];
    for (const t of samples) {
      const live = zones.filter(e => t >= e.tHit && t < e.tEnd);
      const cells = openCells(live, t, beatSec).map(([x0, y0, x1, y1]) => Math.min((x1 - x0) * rect.w, (y1 - y0) * rect.h));
      const edge = cells.length ? Math.max(...cells) : 0;
      if (edge < tightest.edge) tightest = { edge, key, at: evs[0].at, t };
      if (edge < minCell - 1e-6) {
        errors.push(`${key} at ${evs[0].at.join(':')}: ${cells.length ? `largest open cell ${edge.toFixed(0)}px < ${minCell}px` : 'no open cell'} (${W}×${H}, ${t.toFixed(2)}s)`);
        break;
      }
    }
  }
  return { errors, tightest, groups: groups.size };
}
