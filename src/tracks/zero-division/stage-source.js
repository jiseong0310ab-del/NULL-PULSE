// TRACK 04 — ZERO DIVISION : authored inputs of the three stages, before spatial voicing.
//
// tools/build-rhythm.mjs reads this module, voices every note and rests the attacks that block
// the musical route, writing rhythm-data.js. The tempo map is the score's own (E1 METER MAP:
// DIVISION bars 49–64 alternate 7/8 and 5/8), so the charts, the notes and the audio share one clock.
import { compileChart } from '../../chart/schema.js';
import { isZone } from '../../chart/geometry.js';
import { TEMPO, BARS } from './score.js';
import { CHARTS } from './charts.js';
import { selectNotes } from './rhythm.js';

export const tempo = TEMPO;
export const clearAt = tempo.posToSec(93, 0);       // bar 93: the last D
export const endAt = tempo.posToSec(BARS + 1, 0);   // 368 beats = 122.666667 s (the audio's song length)
// DIVISION ZONES and the drop impacts are protected: a note that would stand in a lethal cell yields
// (is dropped) instead — the division is the gimmick, the line bends around it.
export const VOICING = { center: 74, pitchScale: 0.02, keep: e => isZone(e) || e.cue === 'impact' };

/** Compiled chart + selected notes per difficulty; PHASE BREAK beams are single static lines. */
export function sources() {
  return Object.entries(CHARTS).map(([id, author]) => {
    const chart = compileChart(author(), tempo);
    const notes = selectNotes(id, chart, tempo);
    return { id, chart, notes, voicing: id === 'normal' ? { reactionSec: 0.18, travelSpeed: 340 } : {} };
  });
}
