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
  justRange: 60,        // px: hazard must be this close for a dash to count as "on the attack"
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
  constructor({ hazardCount, beatSec }) {
    this.hazardCount = hazardCount; this.beatSec = beatSec;
    this.score = 0; this.combo = 0; this.maxCombo = 0; this.hits = 0;
    this.grazed = new Set(); this.just = 0; this.good = 0; this.lastGrazeT = -1e9; this.mercyUntil = -1;
    this.log = [];
  }
  get integrityLeft() { return Math.max(0, SCORING.integrity - this.hits); }
  get failed() { return this.hits >= SCORING.integrity; }

  _chainCheck(t) { if (t - this.lastGrazeT > SCORING.comboKeep * this.beatSec) this.combo = 0; }

  /**
   * Evaluate the player against all active hazards at time t (call every simulation sub-step).
   * Returns events for presentation: [{kind:'hit'|'graze', id, points?}]
   */
  step(hazardsActive, rect, px, py, t, dashing) {
    this._chainCheck(t);
    const out = [];
    let lethal = null;
    for (const e of hazardsActive) {
      const d = hazardDistance(e, rect, px, py, t, this.beatSec);
      if (d <= CORE && !dashing && t >= this.mercyUntil) { lethal = e; break; }
      if (d <= CORE + GRAZE && !this.grazed.has(e.id)) {
        this.grazed.add(e.id);
        this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); this.lastGrazeT = t;
        const pts = (dashing ? SCORING.dashGraze : SCORING.graze) * Math.min(this.combo, SCORING.comboCap);
        this.score += pts; out.push({ kind: 'graze', id: e.id, points: pts, dash: dashing });
      }
    }
    if (lethal) {
      this.hits++; this.combo = 0; this.mercyUntil = t + SCORING.invulnAfterHit;
      out.push({ kind: 'hit', id: lethal.id });
    }
    return out;
  }

  /** Dash timing judgement against hazards that hit near now and near the player. */
  dash(hazards, rect, px, py, t) {
    let best = Infinity;
    for (const e of hazards) {
      const dt = Math.abs(e.tHit - t);
      if (dt > SCORING.goodWindow) continue;
      if (hazardDistance(e, rect, px, py, e.tHit, this.beatSec) > SCORING.justRange) continue;
      best = Math.min(best, dt);
    }
    if (best <= SCORING.justWindow) { this.just++; this.score += SCORING.justDash; return { kind: 'just', points: SCORING.justDash }; }
    if (best <= SCORING.goodWindow) { this.good++; this.score += SCORING.goodDash; return { kind: 'good', points: SCORING.goodDash }; }
    return null;
  }

  /** SYNC RATE 0..1: survival 50%, graze coverage 35%, just dashes 15%. */
  syncRate() {
    const survival = 1 - Math.min(1, this.hits / SCORING.integrity);
    const grazeCov = Math.min(1, this.grazed.size / Math.max(1, 0.6 * this.hazardCount));
    const justCov = Math.min(1, (this.just + 0.5 * this.good) / Math.max(1, 0.12 * this.hazardCount));
    return 0.5 * survival + 0.35 * grazeCov + 0.15 * justCov;
  }

  finish(cleared) {
    if (cleared) { this.score += SCORING.clearBonus; if (this.hits === 0) this.score += SCORING.noHitBonus; }
    const sync = this.syncRate();
    return { score: this.score, rank: rankFor(sync, this.hits, cleared), syncRate: sync, hits: this.hits, maxCombo: this.maxCombo, just: this.just, good: this.good, grazed: this.grazed.size, cleared };
  }
}

// Per-track best records (localStorage, namespaced so v1 'nullpulse.best' stays untouched)
export const records = {
  key: id => `nullpulse.v2.best.${id}`,
  get(id) { try { return JSON.parse(localStorage.getItem(this.key(id))) || null; } catch { return null; } },
  put(id, result) {
    const prev = this.get(id);
    const order = ['F', 'C', 'B', 'A', 'S'];
    const better = !prev || result.score > prev.score;
    const next = { score: Math.max(result.score, prev?.score || 0), rank: !prev || order.indexOf(result.rank) > order.indexOf(prev.rank) ? result.rank : prev.rank,
      cleared: result.cleared || !!prev?.cleared, progress: Math.max(result.progress || 0, prev?.progress || 0), at: Date.now() };
    try { localStorage.setItem(this.key(id), JSON.stringify(next)); } catch { /* private mode */ }
    return { record: next, newBest: better };
  },
};
