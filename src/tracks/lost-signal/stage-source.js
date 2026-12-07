// TRACK 01 — LOST SIGNAL : authored inputs of the three stages, before voicing.
//
// tools/build-rhythm.mjs reads this module, places the PULSE SYNC notes and rests the attacks
// that block the musical route, and writes rhythm-data.js. track.js combines both at runtime.
import { TempoMap } from '../../engine/tempo-map.js';
import { compileChart } from '../../chart/schema.js';
import { LOST_SIGNAL_CHART } from './chart.js';
import { BPM, BARS } from './score.js';
import { HARD, EXPERT } from './challenges.js';
import { selectNotes } from './rhythm.js';

export const tempo = new TempoMap({ bpm: BPM, beatsPerBar: 4 });
export const clearAt = tempo.posToSec(48, 0);   // the last piano note
export const endAt = tempo.posToSec(BARS + 1, 0);
// Signature accents are never rested: the drop impact, the final impact, the C7 peak, the outro.
export const VOICING = { center: 84, pitchScale: 0.022, keep: e => e.cue === 'impact' || e.group === 'peak' };

const AUTHORED = { normal: LOST_SIGNAL_CHART, hard: HARD, expert: EXPERT };

/** Compiled chart + selected notes per difficulty, with PHASE BREAK beams reduced to one line. */
export function sources() {
  return Object.entries(AUTHORED).map(([id, events]) => {
    const [snare] = compileChart([{ type: 'laser', at: [22, 4], x: .49, y: .46, angles: [0],
      cue: 'snare', warn: 2.5, dur: .36, width: 10 }], tempo);
    snare.id = 'backbeat-22';
    const chart = [...compileChart(events, tempo), snare].sort((a, b) => a.tHit - b.tHit);
    const notes = selectNotes(id, chart, tempo);
    const phase = new Set(notes.filter(n => n.type === 'phase').map(n => n.attackId));
    const shaped = chart.map(e => phase.has(e.id) ? { ...e, angles: [e.angles[0]], sweep: 0 } : e);
    return { id, chart: shaped, notes, voicing: id === 'normal' ? { reactionSec: 0.18, travelSpeed: 360 } : {} };
  });
}
