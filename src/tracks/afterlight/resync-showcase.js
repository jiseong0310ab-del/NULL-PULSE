// TRACK 03 — AFTERLIGHT : Batch 02 Handcrafted Sunlit Melodic Line Showcase (Bars 45–56).
//
// Experimental playable candidate (practice-only — zero production record writes, preserves classic charts).
// Highlights AFTERLIGHT's distinct melodic identity (unlike TR01's crisp warp triangulation or TR04's odd-meter jumps):
//   Bars 45–47  ASCENT LIFT      Sweeping felt-piano TRACE arcs & sunlit upper-sky FLOW arches over rising horizon beams
//   Bar 48      BREATH SILENCE   Two framing PULSE beats → luminous stationary HOLD TRACE suspended in 48.12 total silence!
//   Bar 49      LIGHT B BLOOM    Instant radiant PULSE warp into open quadrant → sweeping major-S golden TRACE hook
//   Bars 50–56  RADIANT CANON    Flowing bell-echo FLOW ribbons gliding cleanly around moving horizon rays & vertical echoes

import { validateRhythmV2 } from '../../chart/rhythm-v2-schema.js';

export const SHOWCASE_META = Object.freeze({
  id: 'afterlight-showcase-b45-56',
  version: 'al-showcase-b02-v1',
  label: 'MELODIC SHOWCASE',
  fromBar: 45,
  toBar: 56,
  difficultyId: 'hard',
  summary: 'BAR 45–56 (19.7s) · 48.12 완전 정적 HOLD → LIGHT B 황금 선율 TRACE & 유리 벨 FLOW 수작업 실험',
});

const UNITS = [
  // ---- BAR 45 (beats 176–179.9): +35° center laser at 176.0 (dur 0.31), V laser x=0.78 at 178.0
  // Stay safely in lower-left / center-left rising gracefully into upper-left
  { id: 'al-45-0',  type: 'pulse',       beat: 176.00, warnBeats: 2.5, x: 0.24, y: 0.72, midi: 74, role: 'piano', intensity: 0.94 },
  { id: 'al-45-3',  type: 'trace',       beat: 176.75, warnBeats: 2.5, x: 0.24, y: 0.56, group: 'al-asc-45', midi: 77, role: 'piano', intensity: 0.92 },
  { id: 'al-45-6',  type: 'trace-point', beat: 177.50, warnBeats: 2.5, x: 0.38, y: 0.36, group: 'al-asc-45', midi: 82, role: 'bell',  intensity: 0.98 },
  { id: 'al-45-8',  type: 'trace-point', beat: 178.00, warnBeats: 2.5, x: 0.52, y: 0.24, group: 'al-asc-45', midi: 84, role: 'bell',  intensity: 1.04, cadence: true },

  // ---- BAR 46 (beats 180–183.9): H sliding laser y=0.76→0.54 at 180.0, V laser x=0.22 at 182.0
  // Sunlit upper-sky FLOW arch well above y=0.54 and right of x=0.22
  { id: 'al-46-0',  type: 'flow',  beat: 180.00, warnBeats: 2.5, x: 0.68, y: 0.24, midi: 82, role: 'bell',  intensity: 0.92 },
  { id: 'al-46-4',  type: 'flow',  beat: 181.00, warnBeats: 2.5, x: 0.78, y: 0.34, midi: 81, role: 'bell',  intensity: 0.94 },
  { id: 'al-46-8',  type: 'pulse', beat: 182.00, warnBeats: 2.5, x: 0.58, y: 0.38, midi: 79, role: 'piano', intensity: 0.96 },

  // ---- BAR 47 (beats 184–187.9): -35° center laser at 184.0, V laser x=0.78 at 186.0
  // Ascending choir cadence climbing from lower-right through lower-center up to upper-center-left
  { id: 'al-47-0',  type: 'pulse',       beat: 184.00, warnBeats: 2.5, x: 0.76, y: 0.72, midi: 79, role: 'piano', intensity: 0.96 },
  { id: 'al-47-3',  type: 'pulse',       beat: 184.75, warnBeats: 2.5, x: 0.54, y: 0.72, midi: 81, role: 'piano', intensity: 0.98 },
  { id: 'al-47-6',  type: 'pulse',       beat: 185.50, warnBeats: 2.5, x: 0.32, y: 0.62, midi: 82, role: 'bell',  intensity: 1.00 },
  { id: 'al-47-8',  type: 'trace',       beat: 186.00, warnBeats: 2.5, x: 0.30, y: 0.44, group: 'al-climb-47', midi: 84, role: 'bell', intensity: 1.02 },
  { id: 'al-47-12', type: 'trace-point', beat: 187.00, warnBeats: 2.5, x: 0.46, y: 0.24, group: 'al-climb-47', midi: 86, role: 'bell', intensity: 1.08, cadence: true },

  // ---- BAR 48 (beats 188–191.9): V x=0.22 (188), V x=0.78 (189), H y=0.82 (190), then 48.12 TOTAL SILENCE!
  { id: 'al-48-0',  type: 'pulse',       beat: 188.00, warnBeats: 2.5, x: 0.46, y: 0.32, midi: 84, role: 'piano', intensity: 0.96 },
  { id: 'al-48-4',  type: 'pulse',       beat: 189.00, warnBeats: 2.5, x: 0.54, y: 0.42, midi: 82, role: 'piano', intensity: 0.94 },
  // Suspended breath HOLD right into the 48.12–49.00 total silence!
  { id: 'al-48-8h', type: 'trace',       beat: 190.00, warnBeats: 2.5, x: 0.50, y: 0.46, group: 'al-breath-48', midi: 79, role: 'bell', intensity: 1.05 },
  { id: 'al-48-8t', type: 'trace-point', beat: 191.50, warnBeats: 2.5, x: 0.50, y: 0.46, group: 'al-breath-48', sustain: true, midi: 79, role: 'bell', intensity: 1.00, cadence: true },

  // ---- BAR 49 (beats 192–195.9): LIGHT B GOLDEN CLIMAX! Cross [0,90] + blocks (0.22,0.22) & (0.78,0.78)
  // Instant radiant PULSE warp into upper-right sanctuary → sweeping major S melodic TRACE
  { id: 'al-49-0',  type: 'pulse',       beat: 192.00, warnBeats: 2.5, x: 0.74, y: 0.28, midi: 70, role: 'kick',  intensity: 1.15, cadence: true },
  { id: 'al-49-3',  type: 'pulse',       beat: 192.75, warnBeats: 2.5, x: 0.28, y: 0.72, midi: 74, role: 'piano', intensity: 0.98 },
  { id: 'al-49-6',  type: 'trace',       beat: 193.50, warnBeats: 2.5, x: 0.34, y: 0.54, group: 'al-light-49', midi: 77, role: 'bell', intensity: 1.04 },
  { id: 'al-49-8',  type: 'trace-point', beat: 194.00, warnBeats: 2.5, x: 0.52, y: 0.44, group: 'al-light-49', midi: 75, role: 'bell', intensity: 1.00 },
  { id: 'al-49-14', type: 'trace-point', beat: 195.50, warnBeats: 2.5, x: 0.68, y: 0.62, group: 'al-light-49', midi: 74, role: 'piano', intensity: 0.96 },

  // ---- BAR 50 (beats 196–199.9): H sliding laser y=0.2→0.44 at 196.0, center orb at 198.25 (r0=0.36)
  // Lower radiant arc completely below y=0.44 and below orb orbit
  { id: 'al-50-0',  type: 'pulse', beat: 196.00, warnBeats: 2.5, x: 0.74, y: 0.76, midi: 72, role: 'kick',  intensity: 1.04 },
  { id: 'al-50-3',  type: 'flow',  beat: 196.75, warnBeats: 2.5, x: 0.54, y: 0.80, midi: 74, role: 'bell',  intensity: 0.94 },
  { id: 'al-50-6',  type: 'flow',  beat: 197.50, warnBeats: 2.5, x: 0.32, y: 0.78, midi: 77, role: 'bell',  intensity: 0.98 },
  { id: 'al-50-8',  type: 'pulse', beat: 198.00, warnBeats: 2.5, x: 0.22, y: 0.76, midi: 81, role: 'bell',  intensity: 1.06, cadence: true },

  // ---- BAR 51 (beats 200–203.9): H laser y=0.40 at 200.0 (dur 0.21)
  // Leap gracefully across the horizon into the bright upper sky
  { id: 'al-51-0',  type: 'pulse',       beat: 200.00, warnBeats: 2.5, x: 0.24, y: 0.22, midi: 79, role: 'kick',  intensity: 1.04 },
  { id: 'al-51-3',  type: 'pulse',       beat: 200.75, warnBeats: 2.5, x: 0.44, y: 0.20, midi: 77, role: 'piano', intensity: 0.96 },
  { id: 'al-51-6',  type: 'pulse',       beat: 201.50, warnBeats: 2.5, x: 0.64, y: 0.24, midi: 74, role: 'piano', intensity: 0.96 },
  { id: 'al-51-8',  type: 'trace',       beat: 202.00, warnBeats: 2.5, x: 0.76, y: 0.26, group: 'al-sky-51', midi: 82, role: 'bell', intensity: 1.06 },
  { id: 'al-51-12', type: 'trace-point', beat: 203.00, warnBeats: 2.5, x: 0.58, y: 0.22, group: 'al-sky-51', midi: 81, role: 'bell', intensity: 1.00 },
  { id: 'al-51-14', type: 'trace-point', beat: 203.50, warnBeats: 2.5, x: 0.42, y: 0.24, group: 'al-sky-51', midi: 79, role: 'bell', intensity: 0.98 },

  // ---- BAR 52 (beats 204–207.9): H sliding laser y=0.8→0.56 at 204.0, center orb at 206.25
  // Remain serene in upper sunlit arch well above y=0.56 and orb
  { id: 'al-52-0',  type: 'pulse', beat: 204.00, warnBeats: 2.5, x: 0.24, y: 0.24, midi: 78, role: 'kick',  intensity: 1.04 },
  { id: 'al-52-6',  type: 'flow',  beat: 205.50, warnBeats: 2.5, x: 0.48, y: 0.18, midi: 77, role: 'bell',  intensity: 0.96 },
  { id: 'al-52-8',  type: 'flow',  beat: 206.00, warnBeats: 2.5, x: 0.74, y: 0.22, midi: 75, role: 'bell',  intensity: 1.02, cadence: true },

  // ---- BAR 53 (beats 208–211.9): V lasers x=0.20 (208.75), x=0.35 (210.25), x=0.50 (211.75), block (0.78,0.70) at 211.0
  // Right-upper sunlit corridor x=0.72..0.78, y=0.24..0.46 stays 100% clear of all 3 vertical rays & lower block
  { id: 'al-53-0',  type: 'pulse',       beat: 208.00, warnBeats: 2.5, x: 0.76, y: 0.28, midi: 74, role: 'kick',  intensity: 1.04 },
  { id: 'al-53-3',  type: 'pulse',       beat: 208.75, warnBeats: 2.5, x: 0.68, y: 0.42, midi: 77, role: 'bell',  intensity: 0.98 },
  { id: 'al-53-6',  type: 'pulse',       beat: 209.50, warnBeats: 2.5, x: 0.78, y: 0.34, midi: 82, role: 'bell',  intensity: 1.04 },
  { id: 'al-53-8',  type: 'trace',       beat: 210.00, warnBeats: 2.5, x: 0.76, y: 0.22, group: 'al-corridor-53', midi: 81, role: 'bell', intensity: 1.02 },
  { id: 'al-53-12', type: 'trace-point', beat: 211.00, warnBeats: 2.5, x: 0.66, y: 0.40, group: 'al-corridor-53', midi: 77, role: 'piano', intensity: 0.98 },

  // ---- BAR 54 (beats 212–215.9): H sliding laser y=0.2→0.44 at 212.0, center orb at 214.25
  // Drop warmly into lower-right / lower-left golden floor
  { id: 'al-54-0',  type: 'pulse', beat: 212.00, warnBeats: 2.5, x: 0.76, y: 0.76, midi: 77, role: 'kick',  intensity: 1.05 },
  { id: 'al-54-6',  type: 'flow',  beat: 213.50, warnBeats: 2.5, x: 0.52, y: 0.80, midi: 73, role: 'bell',  intensity: 0.96 },
  { id: 'al-54-8',  type: 'flow',  beat: 214.00, warnBeats: 2.5, x: 0.26, y: 0.78, midi: 70, role: 'piano', intensity: 0.98 },
  { id: 'al-54-12', type: 'pulse', beat: 215.00, warnBeats: 2.5, x: 0.24, y: 0.62, midi: 73, role: 'bell',  intensity: 1.00 },
  { id: 'al-54-14', type: 'pulse', beat: 215.50, warnBeats: 2.5, x: 0.34, y: 0.46, midi: 77, role: 'bell',  intensity: 1.04 },

  // ---- BAR 55 (beats 216–219.9): H laser y=0.60 at 216.0
  // Sweep luminously across upper horizon
  { id: 'al-55-0',  type: 'pulse',       beat: 216.00, warnBeats: 2.5, x: 0.26, y: 0.34, midi: 75, role: 'kick',  intensity: 1.04 },
  { id: 'al-55-3',  type: 'trace',       beat: 216.75, warnBeats: 2.5, x: 0.38, y: 0.28, group: 'al-horizon-55', midi: 77, role: 'bell', intensity: 1.00 },
  { id: 'al-55-6',  type: 'trace-point', beat: 217.50, warnBeats: 2.5, x: 0.56, y: 0.24, group: 'al-horizon-55', midi: 79, role: 'bell', intensity: 1.04 },
  { id: 'al-55-8',  type: 'trace-point', beat: 218.00, warnBeats: 2.5, x: 0.74, y: 0.28, group: 'al-horizon-55', midi: 77, role: 'bell', intensity: 1.06, cadence: true },

  // ---- BAR 56 (beats 220–223.9): H sliding laser y=0.8→0.56 at 220.0, orb 222.25, blocks (0.22,0.24) & (0.78,0.76) at 223.25/223.75
  // Soaring sunlit finale arch in upper center-right (clears both lower beam, center orb, and corner blocks)
  { id: 'al-56-0',  type: 'pulse',       beat: 220.00, warnBeats: 2.5, x: 0.76, y: 0.24, midi: 72, role: 'kick',  intensity: 1.06 },
  { id: 'al-56-3',  type: 'pulse',       beat: 220.75, warnBeats: 2.5, x: 0.62, y: 0.20, midi: 74, role: 'piano', intensity: 1.00 },
  { id: 'al-56-6',  type: 'pulse',       beat: 221.50, warnBeats: 2.5, x: 0.44, y: 0.18, midi: 77, role: 'bell',  intensity: 1.04 },
  { id: 'al-56-8',  type: 'trace',       beat: 222.00, warnBeats: 2.5, x: 0.50, y: 0.20, group: 'al-peak-56', midi: 81, role: 'bell', intensity: 1.12 },
  { id: 'al-56-14', type: 'trace-point', beat: 223.50, warnBeats: 2.5, x: 0.72, y: 0.22, group: 'al-peak-56', midi: 79, role: 'bell', intensity: 1.14, cadence: true },
];

export const SHOWCASE_UNITS = UNITS;

/** Build the playable AFTERLIGHT melodic showcase difficulty + section window from a loaded track bundle. */
export function buildAfterlightShowcase(track) {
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
    section: { id: 'showcase', name: 'MELODIC 45–56', from: SHOWCASE_META.fromBar, to: SHOWCASE_META.toBar, start, end },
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
