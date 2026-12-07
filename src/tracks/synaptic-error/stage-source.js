// TRACK 02 — SYNAPTIC ERROR : authored inputs of the three stages, before voicing.
//
// tools/build-rhythm.mjs reads this module, places the PULSE SYNC notes and rests the attacks
// that block the musical route, and writes rhythm-data.js. track.js combines both at runtime.
import { TempoMap } from '../../engine/tempo-map.js';
import { compileChart } from '../../chart/schema.js';
import { SYNAPTIC_ERROR_CHART } from './chart.js';
import { BPM, BARS } from './score.js';
import { HARD, EXPERT } from './challenges.js';
import { selectNotes } from './rhythm.js';

export const tempo = new TempoMap({ bpm: BPM, beatsPerBar: 4 });
export const clearAt = tempo.posToSec(68, 0);   // the last piano note (D5, after the tape stop)
export const endAt = tempo.posToSec(BARS + 1, 0);
// The drop impacts are never rested: they are the song's signature accents.
export const VOICING = { center: 81, pitchScale: 0.022, keep: e => e.cue === 'impact' };

const AUTHORED = { normal: SYNAPTIC_ERROR_CHART, hard: HARD, expert: EXPERT };

/** Compiled chart + selected notes per difficulty, with PHASE BREAK beams reduced to one line. */
export function sources() {
  return Object.entries(AUTHORED).map(([id, events]) => {
    const chart = compileChart(events, tempo);
    const notes = selectNotes(id, chart, tempo);
    const phase = new Set(notes.filter(n => n.type === 'phase').map(n => n.attackId));
    const shaped = chart.map(e => phase.has(e.id) ? { ...e, angles: [e.angles[0]], sweep: 0 } : e);
    return { id, chart: shaped, notes, voicing: id === 'normal' ? { reactionSec: 0.18, travelSpeed: 360 } : {} };
  });
}
