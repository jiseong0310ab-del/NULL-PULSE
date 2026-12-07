// TRACK 02 — SYNAPTIC ERROR : PULSE SYNC charts (NORMAL Lv5 / HARD Lv8 / EXPERT Lv11).
//
// Which notes become actions is decided here, from the score; where they sit is decided by the
// shared voicing (src/chart/rhythm-voicing.js).
//
//   piano melody  → SYNC NODE        (pitch → height; the hook's 16th bursts thin out by level)
//   kick          → PHASE BREAK      (the syncopated two-step kick on step 10, dashed across)
//   arpeggio      → SIGNAL CHAIN     (3+3+2 accents of the arp)
//   breakbeat     → BREAK CHAIN      (SWITCH halftime: kick 1 → snare 3 → kick "a" of 3 as one chain)
//
//   NORMAL  on-beat melody (≥ 1 beat apart), 2-link arp chains, 5 breaks, 2.5-beat warning
//   HARD    3+3+2 syncopation (≥ 3 steps), 3-link chains + break chains, 7 breaks, 2 beats
//   EXPERT  every melody note ≥ 2 steps, 6-link chains + 4-link break chains, 9 breaks, 1.75 beats
//
// No note sits under a drop impact (from half a beat before it until it ends).
import { buildScore, sectionAtBar, BARS } from './score.js';
import { clearAroundPhases } from '../../chart/rhythm-voicing.js';

export const SETTINGS = {
  normal: {
    spacing: 4, onBeat: true, warn: 2.5,
    chainBars: [9, 10, 13, 14, 27, 31, 51, 55, 59, 63], chainSteps: [0, 8],
    breakBars: [],
    phases: [[20, 10], [23, 10], [30, 10], [52, 10], [60, 10]],
  },
  hard: {
    spacing: 3, warn: 2,
    chainBars: [9, 10, 13, 14, 27, 31, 45, 46, 51, 55, 59, 63], chainSteps: [0, 6, 11],
    breakBars: [34, 36, 38, 40], breakSteps: [0, 8, 11],
    phases: [[19, 10], [22, 10], [26, 10], [29, 10], [52, 10], [58, 10], [62, 10]],
  },
  expert: {
    spacing: 2, warn: 1.75,
    chainBars: [9, 10, 13, 14, 26, 27, 30, 31, 45, 46, 50, 51, 54, 55, 59, 63], chainSteps: [0, 3, 6, 8, 11, 14],
    breakBars: [34, 36, 38, 40], breakSteps: [0, 8, 11, 14],
    phases: [[25, 10], [28, 10], [29, 10], [50, 10], [52, 10], [53, 10], [58, 10], [60, 10], [62, 10]],
  },
};
// voicing-only heights for drum links: the kick sits low, the snare high
const DRUM_PITCH = { kick: 66, snare: 82 };

/** Choose the notes (time, pitch, role) for one difficulty. Positions come later. */
export function selectNotes(id, chart, tempo) {
  const config = SETTINGS[id], score = buildScore(), notes = [];
  // the drop / switch impacts are for surviving: no note from half a beat before until they end
  const impacts = chart.filter(e => e.hazard && e.cue === 'impact');
  const underImpact = at => impacts.some(e => at > e.tHit - tempo.spb(0) * 0.5 && at < e.tEnd + 0.1);
  const drumAt = (pos) => score.drums.kick.some(h => h.pos === pos) ? 'kick' : score.drums.snare.some(h => h.pos === pos && !h.ghost) ? 'snare' : null;
  for (let bar = 1; bar <= BARS; bar++) {
    const section = sectionAtBar(bar).id, start = (bar - 1) * 16;
    const arp = config.chainBars.includes(bar), brk = config.breakBars.includes(bar);
    const [phaseBar, phaseStep] = config.phases.find(([b]) => b === bar) ?? [];
    const beam = phaseBar && chart.find(e => e.at[0] === bar && e.at[1] === phaseStep && e.type === 'laser' && !e.sweep && e.cue === 'kick');
    if (phaseBar && !beam) throw new Error(`${id}: no kick beam for the PHASE BREAK at ${bar}:${phaseStep}`);
    const push = (step, type, cue, extra = {}) => {
      const beat = tempo.posToBeat(bar, step), at = tempo.beatToSec(beat);
      if (type !== 'phase' && underImpact(at)) return false;
      notes.push({ id: `${id}-${bar}-${step}`, type, cue, beat, at, warnAt: tempo.beatToSec(beat - config.warn), phrase: bar, ...extra });
      return true;
    };
    if (beam) push(beam.at[1], 'phase', 'kick', { attackId: beam.id, angle: beam.angles[0], x: beam.x, y: beam.y });
    if (brk) {
      for (const step of config.breakSteps) {
        const cue = drumAt(start + step);
        if (cue) push(step, 'chain', cue, { chain: bar, pitch: DRUM_PITCH[cue], center: 74 });
      }
      continue;
    }
    if (arp) {
      for (const step of config.chainSteps) {
        const n = score.arp.find(a => a.pos === start + step);
        if (n && !(beam && Math.abs(step - beam.at[1]) < 6)) push(step, 'chain', 'arp', { midi: n.midi, chain: bar, center: 74 });
      }
      continue;
    }
    const quiet = section === 'break' || section === 'outro' || section === 'intro';
    let prior = -16;
    for (const n of score.melody.filter(m => m.pos >= start && m.pos < start + 16)) {
      const step = n.pos - start;
      if (beam && Math.abs(step - beam.at[1]) < 6) continue;            // room to line up the break
      if (bar === 1 && step < 8) continue;                               // first notes are for listening
      if (step - prior < (quiet ? Math.max(6, config.spacing * 2) : config.spacing)) continue;
      if (config.onBeat && step % 4) continue;
      if (push(step, 'node', 'melody', { midi: n.midi })) prior = step;
    }
  }
  return clearAroundPhases(notes.sort((a, b) => a.at - b.at), chart, tempo);
}
