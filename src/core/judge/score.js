// RE:BIRTH score (C_GAMEPLAY.md §8): no health, no failure — finishing the song always completes it.
// 1,000,000 = accuracy × 900,000 + (max combo / units) × 100,000. Ranks from accuracy only.
import { GRADE_WEIGHT } from './judge.js';

export const SCORE_VERSION = 'rebirth-score-1';
export const RANKS = Object.freeze([['S+', 0.99], ['S', 0.97], ['A', 0.92], ['B', 0.85], ['C', 0]]);

/**
 * @param {readonly {grade:string, part:string, offset:number|null}[]} judgements in judge order
 * @param {number} total units in the chart (judgementCount); judgements still to come count as nothing yet
 */
export function scoreOf(judgements, total) {
  const counts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };
  let weight = 0, combo = 0, maxCombo = 0;
  const timed = [];
  for (const j of judgements) {
    counts[j.grade]++; weight += GRADE_WEIGHT[j.grade];
    if (j.grade === 'MISS') combo = 0; else maxCombo = Math.max(maxCombo, ++combo);
    // STREAM points have no aim moment (a resting finger is valid), so only heads feed timing stats.
    if (j.part === 'head' && j.offset != null) timed.push(j.offset);
  }
  const n = Math.max(1, total), judged = judgements.length;
  const accuracy = weight / n;
  const score = Math.round(accuracy * 900000 + (maxCombo / n) * 100000);
  const rank = accuracy >= 0.99 && counts.MISS === 0 ? 'S+' : RANKS.find(([r, min]) => r !== 'S+' && accuracy >= min)[0];
  const mean = timed.length ? timed.reduce((a, b) => a + b, 0) / timed.length : null;
  const sd = timed.length > 1 ? Math.sqrt(timed.reduce((a, b) => a + (b - mean) ** 2, 0) / (timed.length - 1)) : null;
  return Object.freeze({
    score, accuracy, rank, counts: Object.freeze(counts), combo, maxCombo, judged, total,
    complete: judged >= total,
    fullCombo: judged >= total && counts.MISS === 0,
    allPerfect: judged >= total && judged === counts.PERFECT,
    meanOffset: mean, offsetSd: sd, early: timed.filter(v => v < 0).length, late: timed.filter(v => v > 0).length,
  });
}

/** Offsets in buckets of `width` ms for the result histogram. */
export function offsetHistogram(judgements, { range = 135, width = 15 } = {}) {
  const bins = Array.from({ length: Math.ceil((2 * range) / width) }, (_, i) => ({ from: -range + i * width, count: 0 }));
  for (const j of judgements) {
    if (j.part !== 'head' || j.offset == null) continue;
    const i = Math.min(bins.length - 1, Math.max(0, Math.floor((j.offset + range) / width)));
    bins[i].count++;
  }
  return bins;
}

/** CHORD members all PERFECT → the full chord sound / print (C §3.3). */
export function completedChords(chart, judgements) {
  const perfect = new Set(judgements.filter(j => j.part === 'head' && j.grade === 'PERFECT').map(j => j.id));
  return (chart.chords ?? chart.notes.filter(n => n.type === 'chord')).filter(c => c.members.every(id => perfect.has(id))).map(c => c.id);
}
