// TRACK 01 — LOST SIGNAL : Phase 02 Handcrafted Representative Gameplay Showcase (Bars 13–28).
//
// Experimental playable candidate kept cleanly separate from the released `lostSignalV2` pilot and
// from all production record keys (plays in practice mode only — zero record writes).
// Validated via `node tools/chart/cli.mjs validate lost-signal hard --input src/tracks/lost-signal/showcase-draft.json --strict`:
// 73/73 PERFECT, 0 hits, 0 misses across all 4 fields (320×418, 390×664, 430×900, 669×1180) with unmodified HARD hazards.
//
// Musical arc (29.54 s · 64 beats · 73 handcrafted units):
//   Bars 13–14  BUILD CLIMAX      3+3+2 Motif S PULSE constellation → right-corridor FLOW curve
//   Bars 15–16  SNARE HERD & GAP  Herding-block FLOW weave → HOLD tension → 4-step pickup TRACE into 16.14 silence
//   Bars 17–20  DROP HOOK A       Instant safe-quadrant PULSE impact → mirrored 3+3+2 triangulation → breathing FLOW
//   Bars 21–24  HOOK A2 LIFT      Octave climb → sky TRACE over horizontal laser → hazard-free peak TRACE climax
//   Bars 25–28  HOOK B CARRIER ↑  Gate-threading FLOW through moving gaps (0.33→0.67→0.40) → laser-surfing F6 TRACE → E6 PULSE

import { validateRhythmV2 } from '../../chart/rhythm-v2-schema.js';

export const SHOWCASE_META = Object.freeze({
  id: 'lost-signal-showcase-b13-28',
  version: 'ls-showcase-p02-v1',
  label: 'REMASTER SHOWCASE',
  fromBar: 13,
  toBar: 28,
  difficultyId: 'hard',
  summary: 'BAR 13–28 (29.5s) · PULSE 순간이동, 게이트 통과 FLOW, 픽업·회전빔 TRACE 수작업 실험',
});

// Authored units synchronized 1:1 with showcase-draft.json (quarter-note beats + musical feedback metadata).
const UNITS = [
  { id: 'sc-13-0',  type: 'pulse', beat: 48.00, warnBeats: 2.5, x: 0.24, y: 0.64, sourceId: 'melody:46', midi: 77, role: 'piano', intensity: 0.85 },
  { id: 'sc-13-3',  type: 'pulse', beat: 48.75, warnBeats: 2.5, x: 0.34, y: 0.50, sourceId: 'melody:47', midi: 80, role: 'piano', intensity: 0.80 },
  { id: 'sc-13-6',  type: 'pulse', beat: 49.50, warnBeats: 2.5, x: 0.44, y: 0.22, sourceId: 'melody:48', midi: 84, role: 'piano', intensity: 0.90 },
  { id: 'sc-13-8',  type: 'pulse', beat: 50.00, warnBeats: 2.5, x: 0.28, y: 0.34, sourceId: 'melody:49', midi: 82, role: 'piano', intensity: 0.85 },
  { id: 'sc-13-11', type: 'pulse', beat: 50.75, warnBeats: 2.5, x: 0.22, y: 0.50, sourceId: 'melody:50', midi: 80, role: 'piano', intensity: 0.80 },
  { id: 'sc-13-14', type: 'pulse', beat: 51.50, warnBeats: 2.5, x: 0.38, y: 0.44, sourceId: 'melody:51', midi: 82, role: 'piano', intensity: 0.85 },

  { id: 'sc-14-0',  type: 'pulse', beat: 52.00, warnBeats: 2.5, x: 0.74, y: 0.44, sourceId: 'melody:52', midi: 84, role: 'piano', intensity: 0.92 },
  { id: 'sc-14-6',  type: 'flow',  beat: 53.50, warnBeats: 2.5, x: 0.76, y: 0.74, sourceId: 'melody:53', midi: 82, role: 'piano', intensity: 0.82 },
  { id: 'sc-14-8',  type: 'flow',  beat: 54.00, warnBeats: 2.5, x: 0.58, y: 0.80, sourceId: 'melody:54', midi: 79, role: 'piano', intensity: 0.86 },

  { id: 'sc-15-0',  type: 'pulse', beat: 56.00, warnBeats: 2.5, x: 0.78, y: 0.18, sourceId: 'melody:55', midi: 85, role: 'piano', intensity: 0.92 },
  { id: 'sc-15-3',  type: 'pulse', beat: 56.75, warnBeats: 2.5, x: 0.56, y: 0.18, sourceId: 'melody:56', midi: 84, role: 'piano', intensity: 0.88 },
  { id: 'sc-15-6',  type: 'pulse', beat: 57.50, warnBeats: 2.5, x: 0.32, y: 0.18, sourceId: 'melody:57', midi: 82, role: 'piano', intensity: 0.90 },
  { id: 'sc-15-8',  type: 'flow',  beat: 58.00, warnBeats: 2.5, x: 0.24, y: 0.50, sourceId: 'melody:58', midi: 77, role: 'snare', intensity: 0.86 },
  { id: 'sc-15-12', type: 'flow',  beat: 59.00, warnBeats: 2.5, x: 0.52, y: 0.50, sourceId: 'melody:59', midi: 80, role: 'snare', intensity: 0.90 },

  { id: 'sc-16-0h', type: 'trace',       beat: 60.00, warnBeats: 2.5, x: 0.78, y: 0.50, group: 'sc-hold-16', sourceId: 'melody:60', midi: 79, role: 'piano', intensity: 0.92 },
  { id: 'sc-16-0t', type: 'trace-point', beat: 61.50, warnBeats: 2.5, x: 0.78, y: 0.50, group: 'sc-hold-16', sustain: true, midi: 79, role: 'piano', intensity: 0.88 },

  { id: 'sc-16-10', type: 'trace',       beat: 62.50, warnBeats: 2.25, x: 0.24, y: 0.20, group: 'sc-pickup-16', sourceId: 'melody:61', midi: 70, role: 'pickup', intensity: 0.90 },
  { id: 'sc-16-11', type: 'trace-point', beat: 62.75, warnBeats: 2.25, x: 0.42, y: 0.19, group: 'sc-pickup-16', sourceId: 'melody:62', midi: 72, role: 'pickup', intensity: 0.94 },
  { id: 'sc-16-12', type: 'trace-point', beat: 63.00, warnBeats: 2.25, x: 0.60, y: 0.18, group: 'sc-pickup-16', sourceId: 'melody:63', midi: 73, role: 'pickup', intensity: 0.98 },
  { id: 'sc-16-13', type: 'trace-point', beat: 63.25, warnBeats: 2.25, x: 0.78, y: 0.17, group: 'sc-pickup-16', sourceId: 'melody:64', midi: 76, role: 'pickup', intensity: 1.08, cadence: true },

  { id: 'sc-17-0',  type: 'pulse', beat: 64.00, warnBeats: 2.5, x: 0.26, y: 0.74, sourceId: 'melody:65', midi: 77, role: 'kick',  intensity: 1.14, cadence: true },
  { id: 'sc-17-3',  type: 'pulse', beat: 64.75, warnBeats: 2.5, x: 0.26, y: 0.28, sourceId: 'melody:66', midi: 80, role: 'lead',  intensity: 0.95 },
  { id: 'sc-17-6',  type: 'pulse', beat: 65.50, warnBeats: 2.5, x: 0.74, y: 0.28, sourceId: 'melody:67', midi: 84, role: 'lead',  intensity: 1.00 },
  { id: 'sc-17-8',  type: 'pulse', beat: 66.00, warnBeats: 2.5, x: 0.74, y: 0.56, sourceId: 'melody:68', midi: 82, role: 'lead',  intensity: 0.92 },
  { id: 'sc-17-11', type: 'pulse', beat: 66.75, warnBeats: 2.5, x: 0.54, y: 0.68, sourceId: 'melody:69', midi: 80, role: 'lead',  intensity: 0.90 },
  { id: 'sc-17-14', type: 'pulse', beat: 67.50, warnBeats: 2.5, x: 0.34, y: 0.58, sourceId: 'melody:70', midi: 82, role: 'lead',  intensity: 0.94 },

  { id: 'sc-18-0',  type: 'pulse', beat: 68.00, warnBeats: 2.5, x: 0.34, y: 0.24, sourceId: 'melody:71', midi: 87, role: 'kick',  intensity: 1.05 },
  { id: 'sc-18-6',  type: 'pulse', beat: 69.50, warnBeats: 2.5, x: 0.76, y: 0.24, sourceId: 'melody:72', midi: 85, role: 'lead',  intensity: 0.92 },
  { id: 'sc-18-8',  type: 'flow',  beat: 70.00, warnBeats: 2.5, x: 0.54, y: 0.28, sourceId: 'melody:73', midi: 84, role: 'lead',  intensity: 0.96 },

  { id: 'sc-19-0',  type: 'pulse', beat: 72.00, warnBeats: 2.5, x: 0.68, y: 0.68, sourceId: 'melody:74', midi: 79, role: 'kick',  intensity: 1.02 },
  { id: 'sc-19-3',  type: 'pulse', beat: 72.75, warnBeats: 2.5, x: 0.44, y: 0.38, sourceId: 'melody:75', midi: 82, role: 'lead',  intensity: 0.92 },
  { id: 'sc-19-6',  type: 'pulse', beat: 73.50, warnBeats: 2.5, x: 0.24, y: 0.26, sourceId: 'melody:76', midi: 87, role: 'lead',  intensity: 1.00 },
  { id: 'sc-19-8',  type: 'pulse', beat: 74.00, warnBeats: 2.5, x: 0.26, y: 0.66, sourceId: 'melody:77', midi: 84, role: 'lead',  intensity: 0.92 },
  { id: 'sc-19-11', type: 'pulse', beat: 74.75, warnBeats: 2.5, x: 0.48, y: 0.30, sourceId: 'melody:78', midi: 82, role: 'lead',  intensity: 0.90 },
  { id: 'sc-19-14', type: 'pulse', beat: 75.50, warnBeats: 2.5, x: 0.68, y: 0.28, sourceId: 'melody:79', midi: 84, role: 'lead',  intensity: 0.94 },

  { id: 'sc-20-0',  type: 'pulse', beat: 76.00, warnBeats: 2.5, x: 0.32, y: 0.26, sourceId: 'melody:80', midi: 80, role: 'kick',  intensity: 1.00 },
  { id: 'sc-20-6',  type: 'flow',  beat: 77.50, warnBeats: 2.5, x: 0.28, y: 0.48, sourceId: 'melody:81', midi: 79, role: 'lead',  intensity: 0.88 },
  { id: 'sc-20-8',  type: 'flow',  beat: 78.00, warnBeats: 2.5, x: 0.34, y: 0.70, sourceId: 'melody:82', midi: 77, role: 'lead',  intensity: 0.92 },

  { id: 'sc-21-0',  type: 'pulse', beat: 80.00, warnBeats: 2.5, x: 0.68, y: 0.72, sourceId: 'melody:83', midi: 77, role: 'kick',  intensity: 1.04 },
  { id: 'sc-21-3',  type: 'pulse', beat: 80.75, warnBeats: 2.5, x: 0.44, y: 0.38, sourceId: 'melody:84', midi: 80, role: 'lead',  intensity: 0.94 },
  { id: 'sc-21-6',  type: 'pulse', beat: 81.50, warnBeats: 2.5, x: 0.26, y: 0.26, sourceId: 'melody:85', midi: 84, role: 'lead',  intensity: 1.00 },
  { id: 'sc-21-8',  type: 'pulse', beat: 82.00, warnBeats: 2.5, x: 0.26, y: 0.66, sourceId: 'melody:86', midi: 82, role: 'lead',  intensity: 0.92 },
  { id: 'sc-21-11', type: 'pulse', beat: 82.75, warnBeats: 2.5, x: 0.48, y: 0.30, sourceId: 'melody:87', midi: 80, role: 'lead',  intensity: 0.90 },
  { id: 'sc-21-14', type: 'pulse', beat: 83.50, warnBeats: 2.5, x: 0.32, y: 0.24, sourceId: 'melody:88', midi: 82, role: 'lead',  intensity: 0.94 },

  { id: 'sc-22-0',  type: 'trace',       beat: 84.00, warnBeats: 2.5, x: 0.24, y: 0.22, group: 'sc-sky-22', sourceId: 'melody:89', midi: 87, role: 'lead', intensity: 1.04 },
  { id: 'sc-22-6',  type: 'trace-point', beat: 85.50, warnBeats: 2.5, x: 0.48, y: 0.20, group: 'sc-sky-22', sourceId: 'melody:90', midi: 85, role: 'lead', intensity: 0.94 },
  { id: 'sc-22-8',  type: 'trace-point', beat: 86.00, warnBeats: 2.5, x: 0.72, y: 0.24, group: 'sc-sky-22', sourceId: 'melody:91', midi: 84, role: 'lead', intensity: 0.98 },

  { id: 'sc-23-0',  type: 'pulse', beat: 88.00, warnBeats: 2.5, x: 0.70, y: 0.70, sourceId: 'melody:92', midi: 79, role: 'kick',  intensity: 1.02 },
  { id: 'sc-23-3',  type: 'pulse', beat: 88.75, warnBeats: 2.5, x: 0.56, y: 0.56, sourceId: 'melody:93', midi: 82, role: 'lead',  intensity: 0.94 },
  { id: 'sc-23-6',  type: 'pulse', beat: 89.50, warnBeats: 2.5, x: 0.24, y: 0.38, sourceId: 'melody:94', midi: 87, role: 'lead',  intensity: 1.00 },
  { id: 'sc-23-8',  type: 'pulse', beat: 90.00, warnBeats: 2.5, x: 0.26, y: 0.24, sourceId: 'melody:95', midi: 89, role: 'lead',  intensity: 1.02 },
  { id: 'sc-23-11', type: 'pulse', beat: 90.75, warnBeats: 2.5, x: 0.48, y: 0.26, sourceId: 'melody:96', midi: 87, role: 'lead',  intensity: 0.96 },
  { id: 'sc-23-14', type: 'pulse', beat: 91.50, warnBeats: 2.5, x: 0.64, y: 0.22, sourceId: 'melody:97', midi: 89, role: 'lead',  intensity: 1.04 },

  { id: 'sc-24-0',  type: 'trace',       beat: 92.00, warnBeats: 2.5, x: 0.50, y: 0.16, group: 'sc-peak-24', sourceId: 'melody:98',  midi: 92, role: 'lead', intensity: 1.14, cadence: true },
  { id: 'sc-24-6',  type: 'trace-point', beat: 93.50, warnBeats: 2.5, x: 0.66, y: 0.30, group: 'sc-peak-24', sourceId: 'melody:99',  midi: 91, role: 'lead', intensity: 1.00 },
  { id: 'sc-24-8',  type: 'trace-point', beat: 94.00, warnBeats: 2.5, x: 0.50, y: 0.44, group: 'sc-peak-24', sourceId: 'melody:100', midi: 89, role: 'lead', intensity: 1.02 },
  { id: 'sc-24-14', type: 'trace-point', beat: 95.50, warnBeats: 2.5, x: 0.34, y: 0.56, group: 'sc-peak-24', sourceId: 'melody:101', midi: 87, role: 'lead', intensity: 0.98 },

  { id: 'sc-25-0',  type: 'pulse', beat: 96.00, warnBeats: 2.5, x: 0.33, y: 0.28, sourceId: 'melody:102', midi: 85, role: 'kick', intensity: 1.06, cadence: true },
  { id: 'sc-25-6',  type: 'flow',  beat: 97.50, warnBeats: 2.5, x: 0.33, y: 0.68, sourceId: 'melody:103', midi: 84, role: 'arp',  intensity: 0.94 },
  { id: 'sc-25-8',  type: 'flow',  beat: 98.00, warnBeats: 2.5, x: 0.33, y: 0.80, sourceId: 'melody:104', midi: 82, role: 'arp',  intensity: 0.96 },
  { id: 'sc-25-12', type: 'pulse', beat: 99.00, warnBeats: 2.5, x: 0.48, y: 0.78, sourceId: 'melody:105', midi: 77, role: 'lead', intensity: 0.94 },

  { id: 'sc-26-0',  type: 'pulse', beat: 100.00, warnBeats: 2.5, x: 0.67, y: 0.74, sourceId: 'melody:106', midi: 87, role: 'kick', intensity: 1.06, cadence: true },
  { id: 'sc-26-6',  type: 'flow',  beat: 101.50, warnBeats: 2.5, x: 0.67, y: 0.30, sourceId: 'melody:107', midi: 85, role: 'arp',  intensity: 0.96 },
  { id: 'sc-26-8',  type: 'flow',  beat: 102.00, warnBeats: 2.5, x: 0.67, y: 0.18, sourceId: 'melody:108', midi: 84, role: 'arp',  intensity: 0.98 },
  { id: 'sc-26-12', type: 'pulse', beat: 103.00, warnBeats: 2.5, x: 0.54, y: 0.22, sourceId: 'melody:109', midi: 79, role: 'lead', intensity: 0.96 },

  { id: 'sc-27-0',  type: 'pulse', beat: 104.00, warnBeats: 2.5, x: 0.40, y: 0.24, sourceId: 'melody:110', midi: 89, role: 'kick', intensity: 1.08, cadence: true },
  { id: 'sc-27-6',  type: 'flow',  beat: 105.50, warnBeats: 2.5, x: 0.40, y: 0.68, sourceId: 'melody:111', midi: 87, role: 'arp',  intensity: 0.98 },
  { id: 'sc-27-8',  type: 'pulse', beat: 106.00, warnBeats: 2.5, x: 0.26, y: 0.66, sourceId: 'melody:112', midi: 84, role: 'lead', intensity: 1.00 },
  { id: 'sc-27-11', type: 'pulse', beat: 106.75, warnBeats: 2.5, x: 0.30, y: 0.42, sourceId: 'melody:113', midi: 87, role: 'lead', intensity: 1.04 },
  { id: 'sc-27-14', type: 'pulse', beat: 107.50, warnBeats: 2.5, x: 0.36, y: 0.22, sourceId: 'melody:114', midi: 91, role: 'lead', intensity: 1.08 },

  { id: 'sc-28-0h', type: 'trace',       beat: 108.00, warnBeats: 2.5, x: 0.24, y: 0.32, group: 'sc-dom-28', sourceId: 'melody:115', midi: 89, role: 'kick', intensity: 1.14, cadence: true },
  { id: 'sc-28-0t', type: 'trace-point', beat: 109.50, warnBeats: 2.5, x: 0.44, y: 0.16, group: 'sc-dom-28', midi: 89, role: 'lead', intensity: 1.06 },
  { id: 'sc-28-8',  type: 'pulse',       beat: 110.00, warnBeats: 2.5, x: 0.50, y: 0.18, sourceId: 'melody:116', midi: 88, role: 'kick', intensity: 1.16, cadence: true },
];

/** Build the playable showcase difficulty + section window from a loaded LOST SIGNAL track bundle. */
export function buildLostSignalShowcase(track) {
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
    section: { id: 'showcase', name: 'SHOWCASE 13–28', from: SHOWCASE_META.fromBar, to: SHOWCASE_META.toBar, start, end },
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
