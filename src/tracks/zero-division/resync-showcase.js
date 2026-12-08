// TRACK 04 — ZERO DIVISION : Batch 02 Handcrafted Odd-Meter Spatial Fracture Showcase (Bars 49–58).
//
// Experimental playable candidate (practice-only — zero production record writes, preserves classic charts).
// Showcases ZERO DIVISION's unmistakable signature gameplay:
//   - Alternating 7/8 (3+2+2) and 5/8 (3+2) odd-meter rhythm at 180 BPM!
//   - Every 7/8 downbeat detonates 6 of 8 arena cells — and the downbeat PULSE warp teleports the
//     player directly into the exact center of the OPEN safe cell!
//   - Each 5/8 bar slices the arena with a vertical snare laser while asymmetric FLOW / TRACE gestures
//     thread the open half and prime the next 7/8 cell-hop!

import { validateRhythmV2 } from '../../chart/rhythm-v2-schema.js';

export const SHOWCASE_META = Object.freeze({
  id: 'zero-division-showcase-b49-58',
  version: 'zd-showcase-b02-v1',
  label: 'ODD-METER SHOWCASE',
  fromBar: 49,
  toBar: 58,
  difficultyId: 'hard',
  summary: 'BAR 49–58 (10.0s · 7/8 + 5/8 변박) · 8분할 안전 칸 직행 PULSE 워프 & 비대칭 변박 FLOW/TRACE 실험',
});

// Beats use ZERO DIVISION's real odd-meter TempoMap:
//   Bar 49 (7/8): 192.00..195.50  |  Bar 50 (5/8): 195.50..198.00
//   Bar 51 (7/8): 198.00..201.50  |  Bar 52 (5/8): 201.50..204.00
//   Bar 53 (7/8): 204.00..207.50  |  Bar 54 (5/8): 207.50..210.00
//   Bar 55 (7/8): 210.00..213.50  |  Bar 56 (5/8): 213.50..216.00
//   Bar 57 (7/8): 216.00..219.50  |  Bar 58 (5/8): 219.50..222.00
const UNITS = [
  // ---- PAIR 1: Bar 49 (7/8 — OPEN cells (0.125,0.75) & (0.875,0.25)) + Bar 50 (5/8 — V laser x=0.50 at 197.0)
  // Downbeat warps into Open Cell A (0.14, 0.74), step-3 warps inside the same open cell / clear corridor before exit
  { id: 'zd-49-0',  type: 'pulse', beat: 192.00, warnBeats: 3.0, x: 0.14, y: 0.74, midi: 74, role: 'kick',  intensity: 1.12, cadence: true },
  { id: 'zd-49-3',  type: 'pulse', beat: 192.75, warnBeats: 3.0, x: 0.14, y: 0.62, midi: 77, role: 'lead',  intensity: 0.96 },
  { id: 'zd-49-6',  type: 'pulse', beat: 193.50, warnBeats: 3.0, x: 0.34, y: 0.38, midi: 81, role: 'snare', intensity: 1.02 },
  { id: 'zd-49-10', type: 'pulse', beat: 194.50, warnBeats: 3.0, x: 0.22, y: 0.28, midi: 77, role: 'lead',  intensity: 0.94 },
  // Bar 50 (5/8: 3+2): stay cleanly left of x=0.50 laser on 197.0
  { id: 'zd-50-0',  type: 'flow',  beat: 195.50, warnBeats: 3.0, x: 0.24, y: 0.44, midi: 74, role: 'arp',   intensity: 0.94 },
  { id: 'zd-50-3',  type: 'flow',  beat: 196.25, warnBeats: 3.0, x: 0.28, y: 0.58, midi: 77, role: 'arp',   intensity: 0.98 },
  { id: 'zd-50-6',  type: 'pulse', beat: 197.00, warnBeats: 3.0, x: 0.26, y: 0.32, midi: 81, role: 'snare', intensity: 1.06 },

  // ---- PAIR 2: Bar 51 (7/8 — OPEN cells (0.375,0.25) & (0.625,0.75)) + Bar 52 (5/8 — V laser x=0.50 at 203.0)
  // Warp directly into OPEN upper-center-left cell (0.375, 0.25), then leap to OPEN (0.625, 0.72)!
  { id: 'zd-51-0',  type: 'pulse',       beat: 198.00, warnBeats: 3.0, x: 0.375, y: 0.25, midi: 75, role: 'kick',  intensity: 1.12, cadence: true },
  { id: 'zd-51-3',  type: 'pulse',       beat: 198.75, warnBeats: 3.0, x: 0.625, y: 0.72, midi: 79, role: 'lead',  intensity: 0.98 },
  { id: 'zd-51-6',  type: 'pulse',       beat: 199.50, warnBeats: 3.0, x: 0.74,  y: 0.54, midi: 82, role: 'snare', intensity: 1.04 },
  { id: 'zd-51-10', type: 'pulse',       beat: 200.50, warnBeats: 3.0, x: 0.76,  y: 0.30, midi: 79, role: 'lead',  intensity: 0.96 },
  // Bar 52 (5/8: 3+2): crisp ascending right-corridor TRACE clearing x=0.50 laser on 203.0
  { id: 'zd-52-0',  type: 'trace',       beat: 201.50, warnBeats: 3.0, x: 0.74, y: 0.24, group: 'zd-odd-52', midi: 75, role: 'lead', intensity: 1.00 },
  { id: 'zd-52-3',  type: 'trace-point', beat: 202.25, warnBeats: 3.0, x: 0.76, y: 0.44, group: 'zd-odd-52', midi: 79, role: 'lead', intensity: 1.02 },
  { id: 'zd-52-6',  type: 'trace-point', beat: 203.00, warnBeats: 3.0, x: 0.78, y: 0.66, group: 'zd-odd-52', midi: 86, role: 'snare', intensity: 1.10, cadence: true },

  // ---- PAIR 3: Bar 53 (7/8 — OPEN cells (0.125,0.25) & (0.875,0.75)) + Bar 54 (5/8 — V laser x=0.50 at 209.0)
  // Warp right into OPEN cell (0.86, 0.75), then teleport cleanly into opposite OPEN cell (0.14, 0.26)!
  { id: 'zd-53-0',  type: 'pulse', beat: 204.00, warnBeats: 3.0, x: 0.86, y: 0.75, midi: 74, role: 'kick',  intensity: 1.12, cadence: true },
  { id: 'zd-53-3',  type: 'pulse', beat: 204.75, warnBeats: 3.0, x: 0.14, y: 0.26, midi: 77, role: 'lead',  intensity: 0.98 },
  { id: 'zd-53-6',  type: 'pulse', beat: 205.50, warnBeats: 3.0, x: 0.30, y: 0.36, midi: 82, role: 'snare', intensity: 1.04 },
  { id: 'zd-53-10', type: 'pulse', beat: 206.50, warnBeats: 3.0, x: 0.22, y: 0.52, midi: 77, role: 'lead',  intensity: 0.96 },
  // Bar 54 (5/8: 3+2): left-side FLOW sweep clearing x=0.50 laser on 209.0
  { id: 'zd-54-0',  type: 'flow',  beat: 207.50, warnBeats: 3.0, x: 0.24, y: 0.68, midi: 77, role: 'arp',   intensity: 0.96 },
  { id: 'zd-54-3',  type: 'flow',  beat: 208.25, warnBeats: 3.0, x: 0.32, y: 0.54, midi: 81, role: 'arp',   intensity: 1.00 },
  { id: 'zd-54-6',  type: 'pulse', beat: 209.00, warnBeats: 3.0, x: 0.34, y: 0.74, midi: 82, role: 'snare', intensity: 1.08 },

  // ---- PAIR 4: Bar 55 (7/8 — OPEN cells (0.375,0.75) & (0.625,0.25)) + Bar 56 (5/8 — V laser x=0.50 at 215.0)
  // Warp cleanly into OPEN cell (0.625, 0.25) → opposite OPEN cell (0.375, 0.74) → right sanctuary!
  { id: 'zd-55-0',  type: 'pulse',       beat: 210.00, warnBeats: 3.0, x: 0.625, y: 0.25, midi: 76, role: 'kick',  intensity: 1.12, cadence: true },
  { id: 'zd-55-3',  type: 'pulse',       beat: 210.75, warnBeats: 3.0, x: 0.375, y: 0.74, midi: 79, role: 'lead',  intensity: 0.98 },
  { id: 'zd-55-6',  type: 'pulse',       beat: 211.50, warnBeats: 3.0, x: 0.74,  y: 0.64, midi: 84, role: 'snare', intensity: 1.06 },
  { id: 'zd-55-10', type: 'pulse',       beat: 212.50, warnBeats: 3.0, x: 0.66,  y: 0.74, midi: 81, role: 'lead',  intensity: 0.98 },
  // Bar 56 (5/8: 3+2): vertical right-corridor TRACE clearing x=0.50 laser on 215.0
  { id: 'zd-56-0',  type: 'trace',       beat: 213.50, warnBeats: 3.0, x: 0.68, y: 0.70, group: 'zd-odd-56', midi: 76, role: 'lead', intensity: 1.00 },
  { id: 'zd-56-3',  type: 'trace-point', beat: 214.25, warnBeats: 3.0, x: 0.72, y: 0.48, group: 'zd-odd-56', midi: 79, role: 'lead', intensity: 1.04 },
  { id: 'zd-56-6',  type: 'trace-point', beat: 215.00, warnBeats: 3.0, x: 0.68, y: 0.26, group: 'zd-odd-56', midi: 84, role: 'snare', intensity: 1.12, cadence: true },

  // ---- PAIR 5: Bar 57 (7/8 — OPEN cells (0.125,0.75) & (0.625,0.25)) + Bar 58 (5/8 — V laser x=0.375 at 221.0)
  // Peak odd-meter payoff: jump across open (0.125, 0.75) → right sanctuary clearing x=0.375!
  { id: 'zd-57-0',  type: 'pulse', beat: 216.00, warnBeats: 3.0, x: 0.14, y: 0.75, midi: 86, role: 'kick',  intensity: 1.15, cadence: true },
  { id: 'zd-57-3',  type: 'pulse', beat: 216.75, warnBeats: 3.0, x: 0.625, y: 0.26, midi: 81, role: 'lead', intensity: 1.04 },
  { id: 'zd-57-6',  type: 'pulse', beat: 217.50, warnBeats: 3.0, x: 0.74, y: 0.44, midi: 77, role: 'snare', intensity: 1.06 },
  { id: 'zd-57-10', type: 'pulse', beat: 218.50, warnBeats: 3.0, x: 0.66, y: 0.64, midi: 81, role: 'lead',  intensity: 1.02 },
  // Bar 58 (5/8: 3+2): final asymmetric closing TRACE cleanly right of x=0.375 laser on 221.0
  { id: 'zd-58-0',  type: 'trace',       beat: 219.50, warnBeats: 3.0, x: 0.64, y: 0.68, group: 'zd-end-58', midi: 86, role: 'kick',  intensity: 1.08 },
  { id: 'zd-58-3',  type: 'trace-point', beat: 220.25, warnBeats: 3.0, x: 0.72, y: 0.46, group: 'zd-end-58', midi: 84, role: 'lead',  intensity: 1.10 },
  { id: 'zd-58-6',  type: 'trace-point', beat: 221.00, warnBeats: 3.0, x: 0.64, y: 0.26, group: 'zd-end-58', midi: 81, role: 'snare', intensity: 1.16, cadence: true },
];

export const SHOWCASE_UNITS = UNITS;

/** Build the playable ZERO DIVISION odd-meter showcase difficulty + section window from a loaded track bundle. */
export function buildZeroDivisionShowcase(track) {
  const baseDiff = track.difficulties.find(d => d.id === SHOWCASE_META.difficultyId) ?? track.difficulties[0];
  const tempo = track.tempo;
  const rhythm = validateRhythmV2(
    UNITS.map(u => ({
      ...u,
      at: tempo.beatToSec(u.beat),
      warnAt: tempo.beatToSec(u.beat - u.warnBeats),
    })),
  );
  const start = tempo.posToSec(SHOWCASE_META.fromBar, 0);
  const end = tempo.posToSec(SHOWCASE_META.toBar + 1, 0);
  return {
    meta: SHOWCASE_META,
    section: { id: 'showcase', name: 'ODD-METER 49–58', from: SHOWCASE_META.fromBar, to: SHOWCASE_META.toBar, start, end },
    difficulty: {
      ...baseDiff,
      label: 'SHOWCASE',
      rhythm,
      rhythmRules: 'resync-1',
      chartVersion: SHOWCASE_META.version,
      description: SHOWCASE_META.summary,
    },
  };
}
