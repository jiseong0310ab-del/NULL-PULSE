// TRACK 01 — LOST SIGNAL : PULSE SYNC charts (NORMAL / HARD / EXPERT).
//
// Which notes become actions is decided here, from the score; where they sit is decided by the
// shared voicing (src/chart/rhythm-voicing.js): the piano melody's pitch is the node's height,
// each bar travels sideways, the arpeggio bars become SIGNAL CHAINS and the strongest kick or
// snare beams become PHASE BREAKS.
//
//   NORMAL  on-beat melody notes only (≥ 1 beat apart), two-link chains, 4 breaks, 2.5-beat warning
//   HARD    the 3+3+2 syncopation of motif S (≥ 3 steps apart), three-link chains, 6 breaks, 2 beats
//   EXPERT  every melody note ≥ 2 steps apart, six-link chains, 8 breaks, 1.75 beats
import { buildScore, sectionAtBar } from './score.js';
import { voiceRhythm, clearAroundPhases } from '../../chart/rhythm-voicing.js';

export const SETTINGS = {
  normal: { spacing: 4, onBeat: true, chainSteps: [0, 8], phaseBars: [11, 19, 23, 38], warn: 2.5 },
  hard: { spacing: 3, chainSteps: [0, 6, 11], phaseBars: [13, 18, 21, 23, 38, 41], warn: 2 },
  expert: { spacing: 2, chainSteps: [0, 3, 6, 8, 11, 14], phaseBars: [13, 18, 21, 23, 38, 40, 41, 44], warn: 1.75 },
};
const ARP_BARS = [9, 10, 25, 26, 27];

/** Choose the notes (time, pitch, role) for one difficulty. Positions come later. */
export function selectNotes(id, chart, tempo) {
  const config = SETTINGS[id], score = buildScore(), notes = [];
  const accents = chart.filter(e => e.hazard && (e.cue === 'impact' || e.group === 'peak'));
  for (let bar = 1; bar <= 48; bar++) {
    const section = sectionAtBar(bar).id, start = (bar - 1) * 16;
    const arp = ARP_BARS.includes(bar);
    const source = arp ? score.arp : score.melody;
    const inBar = source.filter(n => n.pos >= start && n.pos < start + 16 && (!arp || !n.layer));
    const phaseBar = config.phaseBars.includes(bar);
    const beam = bar === 22 ? chart.find(e => e.id === 'backbeat-22')
      : phaseBar && chart.find(e => e.at[0] === bar && e.type === 'laser' && !e.sweep && ['kick', 'snare'].includes(e.cue));
    const steps = [...new Set([...inBar.map(n => n.pos - start), ...(beam ? [beam.at[1]] : [])])].sort((a, b) => a - b);
    const quiet = section === 'breakdown' || section === 'outro';
    let prior = -16;
    for (const step of steps) {
      const phase = beam && step === beam.at[1];
      if (!phase) {
        if (beam && Math.abs(step - beam.at[1]) < 6) continue;      // room to line up the break
        if (bar === 1 && step < 8) continue;                         // first notes are for listening
        if (arp ? !config.chainSteps.includes(step) : step - prior < (quiet ? Math.max(6, config.spacing * 2) : config.spacing)) continue;
        if (!arp && config.onBeat && step % 4) continue;
      }
      const beat = tempo.posToBeat(bar, step), at = tempo.beatToSec(beat);
      // Give the signature impact to the backing track; the player reads the attack here.
      if (id === 'normal' && bar >= 41 && bar <= 44 && !phase && at - (notes.at(-1)?.at ?? -Infinity) < tempo.spb(beat)*1.5) continue;
      if (id === 'normal' && !phase && accents.some(e => at >= e.tHit - .18 && at < e.tEnd + .18)) continue;
      const src = inBar.find(n => n.pos - start === step);
      const n = { id: `${id}-${bar}-${step}`, type: phase ? 'phase' : arp ? 'chain' : 'node',
        cue: phase ? beam.cue : arp ? 'arp' : 'melody', beat, at, warnAt: tempo.beatToSec(beat - config.warn),
        midi: src?.midi, phrase: bar, chain: arp ? bar : undefined, center: arp ? 79 : undefined };
      if (phase) Object.assign(n, { attackId: beam.id, angle: beam.angles[0], x: beam.x, y: beam.y });
      notes.push(n);
      prior = step;
    }
  }
  return clearAroundPhases(notes, chart, tempo);
}

/** Notes, positions and the rested chart for one difficulty. */
export function lostSignalRhythm(id, chart, tempo) {
  const notes = selectNotes(id, chart, tempo);
  // A PHASE BREAK beam is a single line so "across it" has one meaning.
  const phase = new Set(notes.filter(n => n.type === 'phase').map(n => n.attackId));
  const shaped = chart.map(e => phase.has(e.id) ? { ...e, angles: [e.angles[0]], sweep: 0 } : e);
  return voiceRhythm({ notes, chart: shaped, tempo, center: 84 });
}
