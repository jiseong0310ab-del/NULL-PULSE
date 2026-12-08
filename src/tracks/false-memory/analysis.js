// TRACK 05 — FALSE MEMORY : analysis adapter (E8 EXTERNAL AUDIO).
//
// This track has no score.js: nobody here composed it. Its musical facts were DETECTED from the
// recording (tools/audio-intel/analyze.py → analysis/*.json → analysis-data.js). This module turns
// them into the shapes the shared chart tools read — a tempo map and a `buildScore()` with the same
// field names the composed tracks use — without adding anything that was not detected:
//
//   tempo        AnchorTempoMap over the measured beat anchors (+ the 2/4 pickup bar 36, E1 meters)
//   drums        kick / snare / hat hits on the 16th grid (|error| ≤ 30 ms) — labels are estimates
//                with a confidence (analysis-confidence.json); clap / tom are empty (not detected)
//   melody       the vocal notes (Basic Pitch, vocal stem) that sit on the 16th grid; `vocal` keeps all
//                of them with their real onsets (singers are not quantised)
//   arp          the keys / lead top voice on the grid (Basic Pitch, "other" stem)
//   bass         bass-stem attacks on the grid
//   fx.impacts   each section's first downbeat kick within its first two bars
//   lastNote     the last keys attack before the closing vocal (bar 79, beat 310.5)
//
// cue names keep the engine's vocabulary (src/chart/schema.js): 'piano' = score.melody (here: the
// voice), 'arp' = score.arp (here: keys / lead), 'kick', 'snare', 'bass', 'impact', 'last-note'.
import { AnchorTempoMap } from '../../engine/anchor-tempo-map.js';
import { ANALYSIS } from './analysis-data.js';

export { ANALYSIS };
export const BPM = 136;                        // nominal (anchors: 135.998, constant within ±1 ms per drum region)
export const BARS = ANALYSIS.tempo.bars;       // 80
export const KEY = 'F minor';                  // essentia: F minor (edma, bgate) / A♭ major (krumhansl, temperley)
export const METERS = ANALYSIS.tempo.meters;   // bar 36 = 2 beats (pre-drop pickup), bar 37 → 4/4
export const TEMPO = new AnchorTempoMap({ anchors: ANALYSIS.tempo.anchors, meters: METERS });
export const BEATS = TEMPO.totalBeats(BARS);   // 318

export const stepOf = (bar, step = 0) => TEMPO.posToStep(bar, step);
export const barSteps = bar => TEMPO.stepsInBar(bar);
export const barOf = pos => TEMPO.beatToPos(pos / 4).bar;
export const SECTIONS = ANALYSIS.sections.map(s => ({ id: s.id, name: s.name, kind: s.kind, from: s.fromBar, to: s.toBar }));
export const sectionAtBar = bar => SECTIONS.find(s => bar >= s.from && bar <= s.to) || null;
export const sectionAtBeat = beat => sectionAtBar(TEMPO.beatToPos(beat).bar);

const onGrid = beat => Math.abs(beat * 4 - Math.round(beat * 4)) < 1e-6;
const posOf = beat => Math.round(beat * 4);

/** Per-bar facts: loudness (LUFS), stem levels (dB re each stem's loud level), vocal activity, chord. */
export const BAR_INFO = ANALYSIS.bars.map(([lufs, drums, bass, other, vocals, voice, chord], i) =>
  ({ bar: i + 1, lufs, stems: { drums, bass, other, vocals }, voice, chord }));
/** Vocal phrases (breath-split; long ones may still hold breaths — see vocal-map.json). */
export const PHRASES = ANALYSIS.phrases.map(([from, to, notes]) => ({ from, to, notes }));

let cache = null;
export function buildScore() {
  if (cache) return cache;
  const hits = list => list.filter(([beat, , grid]) => grid && onGrid(beat))
    .map(([beat, errMs, , confidence]) => ({ pos: posOf(beat), beat, errMs, confidence }));
  const vocal = ANALYSIS.vocal.map(([beat, gridBeat, endBeat, midi, confidence, confirmed]) =>
    ({ beat, gridBeat, endBeat, midi, confidence, confirmed, onGrid: Math.abs(TEMPO.beatToSec(beat) - TEMPO.beatToSec(gridBeat)) <= 0.03 && onGrid(gridBeat) }));
  const melody = vocal.filter(v => v.onGrid && v.confirmed >= 1)
    .map(v => ({ pos: posOf(v.gridBeat), len: Math.max(1, Math.round((v.endBeat - v.gridBeat) * 4)), midi: v.midi, beat: v.beat, confidence: v.confidence }));
  const lead = ANALYSIS.lead.map(([beat, gridBeat, endBeat, midi, amp]) => ({ beat, gridBeat, endBeat, midi, amp }));
  const arp = lead.filter(n => onGrid(n.gridBeat) && Math.abs(TEMPO.beatToSec(n.beat) - TEMPO.beatToSec(n.gridBeat)) <= 0.03)
    .map(n => ({ pos: posOf(n.gridBeat), midi: n.midi, len: Math.max(1, Math.round((n.endBeat - n.gridBeat) * 4)), amp: n.amp }));
  const drums = { kick: hits(ANALYSIS.kick), snare: hits(ANALYSIS.snare), hat: hits(ANALYSIS.hat), clap: [], tom: [] };
  const kickAt = new Set(drums.kick.map(h => h.pos));
  // a section's impact = its first downbeat kick inside its first two bars (EXPOSURE opens with the
  // 2-beat pickup bar 36, FALSE MEMORY with a fill bar, so their impact is the next downbeat)
  const impacts = SECTIONS.flatMap(s => {
    const bar = [s.from, s.from + 1].find(b => kickAt.has(stepOf(b)));
    return bar ? [{ pos: stepOf(bar), bar, section: s.id }] : [];
  });
  // the last keys attack before the closing vocal: bar 79, beat 310.5 (lead stream)
  const last = arp.filter(n => n.pos <= posOf(310.5)).at(-1);
  cache = {
    meta: { id: 'false-memory', title: 'FALSE MEMORY', source: 'external', bpm: BPM, key: KEY, bars: BARS, beats: BEATS, meters: METERS, audio: ANALYSIS.audio },
    tempo: TEMPO,
    sections: SECTIONS,
    drums,
    melody,
    vocal,
    lead,
    arp,
    bass: ANALYSIS.bass.filter(([beat, , grid]) => grid && onGrid(beat)).map(([beat, errMs, , strength]) => ({ pos: posOf(beat), beat, errMs, strength })),
    fx: { impacts, stutters: [] },
    lastNote: { pos: last.pos, midi: last.midi },
  };
  return cache;
}
