// Stage scoring: graze / dash graze / just dash / combo / integrity / rank.
// Pure logic (no DOM, no time source) so the game, the preview and tests share it.
import { CORE, GRAZE, hazardDistance } from '../chart/geometry.js';

export const SCORING = {
  graze: 90,            // per hazard, first time it passes within the graze band
  dashGraze: 180,       // graze while dashing (invulnerable) through it
  justDash: 300,        // dash started within JUST window of a nearby hazard's hit time
  goodDash: 120,        // dash within GOOD window
  justWindow: 0.07,     // s  (±)
  goodWindow: 0.13,     // s  (±)
  comboCap: 10,         // combo multiplier cap (×1 … ×10)
  comboKeep: 4,         // beats without a graze before the chain breaks
  integrity: 4,         // hits allowed in stage mode before SIGNAL LOST (fail)
  invulnAfterHit: 1.0,  // s of mercy invulnerability after a hit
  clearBonus: 5000,
  noHitBonus: 10000,
};

// SYNC RATE → rank. S also requires zero hits.
export const RANKS = [
  { rank: 'S', min: 0.95, maxHits: 0 },
  { rank: 'A', min: 0.85 },
  { rank: 'B', min: 0.70 },
  { rank: 'C', min: 0 },
];

export function rankFor(syncRate, hits, cleared) {
  if (!cleared) return 'F';
  for (const r of RANKS) if (syncRate >= r.min && (r.maxHits == null || hits <= r.maxHits)) return r.rank;
  return 'C';
}

export class ScoreKeeper {
  /** @param {{hazardCount:number, beatSec:number}} o */
  constructor({ hazardCount, beatSec, geometryClock = beatSec, rhythm, integrity = SCORING.integrity }) {
    this.rhythm = rhythm;
    this.integrity = integrity;
    this.phaseAttacks = new Set(rhythm?.notes.filter(n => n.type === 'phase').map(n => n.attackId));
    this.hazardCount = hazardCount; this.beatSec = beatSec; this.geometryClock=geometryClock;
    this.score = 0; this.combo = 0; this.maxCombo = 0; this.hits = 0;
    this.grazed = new Set(); this.just = 0; this.good = 0; this.lastGrazeT = -1e9; this.mercyUntil = -1;
    this.timed = new Set(); this.dashes = 0; this.final = null;
  }
  get integrityLeft() { return Math.max(0, this.integrity - this.hits); }
  get failed() { return this.hits >= this.integrity; }

  _chainCheck(t) { if (t - this.lastGrazeT > SCORING.comboKeep * this.beatSec) this.combo = 0; }

  /**
   * Evaluate the player against all active hazards at time t (call every simulation sub-step).
   * Returns events for presentation: [{kind:'hit'|'graze', id, points?}]
   */
  step(hazardsActive, rect, px, py, t, dashing) {
    if (!this.rhythm) this._chainCheck(t);
    const out = [];
    if (this.failed || this.final) return out;
    const vulnerable = !dashing && t >= this.mercyUntil;
    if (vulnerable) {
      for (const e of hazardsActive) {
        if (t < e.tHit || t >= e.tEnd || hazardDistance(e, rect, px, py, t, this.geometryClock) > CORE) continue;
        this.hits++;
        this.combo = 0;
        this.mercyUntil = t + SCORING.invulnAfterHit;
        out.push({ kind: 'hit', id: e.id });
        return out;
      }
    }
    for (const e of hazardsActive) {
      if (t < e.tHit || t >= e.tEnd) continue;
      if (!dashing && !vulnerable) continue;
      const key = e.group ?? e.id;
      if (this.grazed.has(key) || (dashing && this.phaseAttacks.has(e.id))) continue;
      const d = hazardDistance(e, rect, px, py, t, this.geometryClock);
      if (d <= CORE + GRAZE) {
        this.grazed.add(key);
        if (this.rhythm) {
          out.push({ kind:'graze', id:e.id, dash:dashing && d <= CORE });
          continue;
        }
        this.combo++;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.lastGrazeT = t;
        const pts = (dashing && d <= CORE ? SCORING.dashGraze : SCORING.graze) * Math.min(this.combo, SCORING.comboCap);
        this.score += pts;
        out.push({ kind: 'graze', id: e.id, points: pts, dash: dashing && d <= CORE });
      }
    }
    return out;
  }

  /** A timing bonus requires real contact during a dash near the attack's onset. */
  dash(hazards, rect, px, py, startedAt, t) {
    if (this.failed || this.final) return null;
    let best = SCORING.goodWindow, target = null;
    for (const e of hazards) {
      if (t < e.tHit || t >= e.tEnd || this.timed.has(e.group ?? e.id)) continue;
      const dt = Math.abs(e.tHit - startedAt);
      if (dt > best || hazardDistance(e, rect, px, py, t, this.geometryClock) > CORE) continue;
      best = dt;
      target = e;
    }
    if (!target) return null;
    this.timed.add(target.group ?? target.id);
    const just = best <= SCORING.justWindow;
    if (just) this.just++;
    else this.good++;
    const points = just ? SCORING.justDash : SCORING.goodDash;
    this.score += points;
    return { kind: just ? 'just' : 'good', points };
  }

  syncRate(progress = 1) {
    const survival = Math.max(0, 1 - this.hits / this.integrity);
    if (this.rhythm) {
      const phases = this.phaseTotal ??= this.rhythm.notes.filter(n => n.type === 'phase').length;
      const advanced = Math.min(1, (this.rhythm.phaseBreaks + 0.25 * this.grazed.size) / Math.max(1, phases));
      return 0.60 * this.rhythm.accuracy + 0.30 * survival * progress + 0.10 * advanced;
    }
    const graze = Math.min(1, this.grazed.size / Math.max(1, 0.35 * this.hazardCount));
    const timing = Math.min(1, (this.just + this.good * 0.5) / Math.max(1, 0.08 * this.hazardCount));
    return 0.72 * survival + 0.17 * graze + 0.11 * timing;
  }

  finish(cleared, progress = 1) {
    if (this.final) return this.final;
    cleared &&= !this.failed;
    if (this.rhythm) {
      const r = this.rhythm;
      r.finish();
      const syncRate = this.syncRate(progress);
      this.score = Math.round(syncRate * 1e6);
      return this.final = { version: 3, score: this.score, syncRate, cleared, rank: rankFor(syncRate, this.hits, cleared),
        hits: this.hits, noHit: cleared && !this.hits, combo: r.combo, maxCombo: r.maxCombo, accuracy: r.accuracy,
        counts: { ...r.counts }, early: r.early, late: r.late, phaseBreaks: r.phaseBreaks, holds: r.holds, holdTotal: r.holdTotal, grazed: this.grazed.size };
    }
    if (cleared) { this.score += SCORING.clearBonus; if (this.hits === 0) this.score += SCORING.noHitBonus; }
    const sync = this.syncRate();
    return this.final = { score: this.score, rank: rankFor(sync, this.hits, cleared), syncRate: sync, hits: this.hits, maxCombo: this.maxCombo, just: this.just, good: this.good, grazed: this.grazed.size, noHit: cleared && this.hits === 0,
      accuracy: this.dashes ? this.just / this.dashes : null, cleared };
  }
}

// Per-track best records (localStorage, namespaced so v1 'nullpulse.best' stays untouched)
export const records = {
  key: (id, difficulty) => `nullpulse.stage.v3.best.${id}.${difficulty}`,
  get(id, difficulty) { try { return JSON.parse(localStorage.getItem(this.key(id, difficulty))) || null; } catch { return null; } },
  /** v2 (graze-scored) best, kept read-only: never rewritten, never compared with v3 scores. */
  legacyKey: (id, difficulty) => `nullpulse.stage.best.${id}.${difficulty}`,
  legacy(id, difficulty) { try { return JSON.parse(localStorage.getItem(this.legacyKey(id, difficulty))) || null; } catch { return null; } },
  /**
   * Chart stamp of a track bundle: `chart/audio/tempo` of its CHART_VERSION (TRACK.chartVersion),
   * or null for a track that does not version its charts (TRACK 01–03).
   */
  chartTag: track => (track?.chartVersion ? `${track.chartVersion.chart}/${track.chartVersion.audio}/${track.chartVersion.tempo}` : null),
  /** A record made on another chart generation of the track (re-chart / re-sync / new audio). */
  stale: (record, chart) => !!(record?.chart && chart && record.chart !== chart),
  /**
   * `chart` (records.chartTag(track), optional) stamps the record with the chart it was played on.
   * A best from a different chart generation is not compared with the new one: the new result starts
   * a fresh best and the old one is kept read-only under `previous` (as the v2 legacy best is). A
   * record without a stamp (played before stamping existed) is not assumed stale.
   */
  put(id, difficulty, result, chart = null) {
    if (result.mode !== 'stage') return { record: this.get(id, difficulty), newBest: false };
    const stored = this.get(id, difficulty);
    const prev = this.stale(stored, chart) ? null : stored;
    const order = ['F', 'C', 'B', 'A', 'S'];
    const better = !prev || result.score > prev.score;
    // Phase IV fields (accuracy, maxCombo, noHit) come only from stage results played since they
    // were added: an older record keeps them absent rather than receiving invented values.
    const best = (key, value) => (Number.isFinite(value) ? Math.max(value, Number.isFinite(prev?.[key]) ? prev[key] : -Infinity) : prev?.[key]);
    const next = { score: Math.max(result.score, prev?.score || 0), rank: !prev || order.indexOf(result.rank) > order.indexOf(prev.rank) ? result.rank : prev.rank,
      cleared: result.cleared || !!prev?.cleared, progress: Math.max(result.progress || 0, prev?.progress || 0), at: Date.now(),
      accuracy: best('accuracy', result.accuracy), maxCombo: best('maxCombo', result.maxCombo),
      noHit: typeof result.noHit === 'boolean' ? result.noHit || prev?.noHit === true : prev?.noHit };
    if (chart) next.chart = chart; else if (prev?.chart) next.chart = prev.chart;
    if (!prev && stored) next.previous = { chart: stored.chart, score: stored.score, rank: stored.rank, at: stored.at };
    else if (prev?.previous) next.previous = prev.previous;
    for (const key of ['accuracy', 'maxCombo', 'noHit']) if (next[key] === undefined) delete next[key];
    try { localStorage.setItem(this.key(id, difficulty), JSON.stringify(next)); } catch { /* private mode */ }
    return { record: next, newBest: better };
  },
};
