// Spatial voicings for the call, answer, arpeggio and inverted motif.
// Select onsets from the recorded arrangement; each pair is a field position.
import { buildScore, sectionAtBar } from './score.js';

const call = [[.34,.44],[.45,.38],[.57,.42],[.66,.52],[.55,.59],[.42,.55]];
const answer = call.map(([x,y]) => [1-x,1-y]);
const settings = {
  normal: { spacing: 7, chainSteps: [0,8], phaseBars: [11,19,23,38], warn: 2.5 },
  hard: { spacing: 4, chainSteps: [0,6,11], phaseBars: [13,18,21,23,38,41], warn: 2 },
  expert: { spacing: 2, chainSteps: [0,3,6,8,11,14], phaseBars: [13,18,21,23,38,40,41,44], warn: 1.75 },
};

export function lostSignalRhythm(id, chart, tempo) {
  const config = settings[id], score = buildScore(), notes = [];
  for (let bar = 1; bar <= 48; bar++) {
    const section = sectionAtBar(bar).id, start = (bar-1)*16;
    const path = bar % 2 ? call : answer;
    const arp = [9,10,25,26,27].includes(bar);
    const source = arp ? score.arp : score.melody;
    const steps = [...new Set(source.filter(n => n.pos >= start && n.pos < start+16).map(n => n.pos-start))].sort((a,b) => a-b);
    const phaseBar = config.phaseBars.includes(bar);
    const beam = bar === 22 ? chart.find(e => e.id === 'backbeat-22') : phaseBar && chart.find(e => e.at[0] === bar && e.type === 'laser' && !e.sweep && ['kick','snare'].includes(e.cue));
    let priorStep = -16, previous;
    for (const step of [...new Set([...steps, ...(beam ? [beam.at[1]] : [])])].sort((a,b)=>a-b)) {
      const phase = beam && step === beam.at[1];
      if (!phase && (beam && Math.abs(step-beam.at[1]) < 6 || bar === 1 && step < 8)) continue;
      if (!phase && (arp ? !config.chainSteps.includes(step) : step-priorStep < (section === 'breakdown' || section === 'outro' ? Math.max(6, config.spacing) : config.spacing))) continue;
      const beat = tempo.posToBeat(bar,step), at = tempo.beatToSec(beat);
      const [x,y] = phase ? [beam.x, beam.y] : path[steps.indexOf(step) % path.length];
      const n = { id: id+'-'+bar+'-'+step, type: phase ? 'phase' : arp ? 'chain' : 'node',
        cue: phase ? beam.cue : arp ? 'arp' : 'melody', beat, at, x, y, warnAt: tempo.beatToSec(beat-config.warn) };
      if (phase) { n.attackId = beam.id; n.angle = beam.angles[0]; }
      if (arp && previous) { n.previous = previous.id; previous.next = n.id; }
      notes.push(n);
      previous = n;
      priorStep = step;
    }
  }
  return notes;
}
