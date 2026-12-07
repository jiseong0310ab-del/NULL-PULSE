// TRACK 03 — AFTERLIGHT : authored inputs of the three stages, before spatial voicing.
//
// tools/build-rhythm.mjs reads this module, voices every SYNC NODE / HOLD NODE / ECHO LINK /
// SIGNAL CHAIN / PHASE BREAK and rests blocking hazards, writing rhythm-data.js.
import { TempoMap } from '../../engine/tempo-map.js';
import { compileChart } from '../../chart/schema.js';
import { AFTERLIGHT_CHART } from './chart.js';
import { BPM, BARS } from './score.js';
import { HARD, EXPERT } from './challenges.js';
import { selectNotes } from './rhythm.js';

export const tempo = new TempoMap({ bpm: BPM, beatsPerBar: 4 });
export const clearAt = tempo.posToSec(64, 0);        // bar 64 beat 1: unresolved E♭5
export const endAt = tempo.posToSec(BARS + 1, 0);    // 64 full bars = 105.205479 s (exact audio length)
// Section impact frames are never rested; the melodic route bends around them.
export const VOICING = { center: 76, pitchScale: 0.022, keep: e => e.cue === 'impact' };

const AUTHORED = { normal: AFTERLIGHT_CHART, hard: HARD, expert: EXPERT };

/** Compiled chart + selected notes per difficulty, with PHASE BREAK beams reduced to a single static line. */
export function sources() {
  return Object.entries(AUTHORED).map(([id, events]) => {
    const chart = compileChart(events, tempo);
    const notes = selectNotes(id, chart, tempo);
    const phase = new Set(notes.filter(n => n.type === 'phase').map(n => n.attackId));
    const shaped = chart.map(e => phase.has(e.id) ? { ...e, angles: [e.angles[0]], sweep: 0, slide: null } : e);
    return {
      id,
      chart: shaped,
      notes,
      voicing: id === 'normal' ? { reactionSec: 0.18, travelSpeed: 360 } : {},
    };
  });
}
