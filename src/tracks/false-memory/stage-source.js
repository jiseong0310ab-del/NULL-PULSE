// TRACK 05 — FALSE MEMORY : authored inputs of the three stages, before spatial voicing.
//
// tools/build-rhythm.mjs reads this module, voices every note and rests the attacks that block the
// musical route, writing rhythm-data.js. The tempo map is the recording's own (E8 AnchorTempoMap
// over the measured beats, E1 meters for the 2/4 pickup bar 36), so the charts, the notes and the
// audio share one clock.
import { compileChart } from '../../chart/schema.js';
import { TEMPO, BARS } from './analysis.js';
import { CHARTS } from './charts.js';
import { selectNotes, CLEAR_POS } from './rhythm.js';
import { TEST_FIELDS } from '../../chart/rhythm-voicing.js';

export const tempo = TEMPO;
export const clearAt = tempo.posToSec(...CLEAR_POS);  // bar 79 beat 1½: the last keys attack (beat 310.5)
export const endAt = tempo.posToSec(BARS + 1, 0);     // 318 beats: the closing vocal ends the song
// The impacts' windows and PHASE BREAK beams are protected; memory C (the reconstruction) is not —
// a recalled attack that blocks the line is rested like any other.
// The game's real field on larger screens (measured in Chromium: `.game-content` caps the width at
// 0.78 × height): desktop 1280×720 → 562×720, iPad 1024×768 → 599×768, iPad 768×1024 → 669×1024,
// tall tablets → 669×1180. The shared TEST_FIELDS stop at 480 px wide; TR05 is voiced and checked on
// these too: tools/build-rhythm.mjs plays the reference player on FIELDS (TR01–04 keep the shared
// default — see docs/tracks/05-false-memory.md §QA).
export const LARGE_FIELDS = [[562, 720], [599, 768], [669, 1024], [669, 1180]];
export const FIELDS = [...TEST_FIELDS, ...LARGE_FIELDS];
export const VOICING = { center: 68, pitchScale: 0.02, keep: e => e.cue === 'impact' };

/** Compiled chart + selected notes per difficulty. */
export function sources() {
  return Object.entries(CHARTS).map(([id, author]) => {
    const chart = compileChart(author(), tempo);
    const notes = selectNotes(id, chart, tempo);
    return { id, chart, notes, voicing: id === 'normal' ? { reactionSec: 0.18, travelSpeed: 340 } : {} };
  });
}
