// TRACK 05 — FALSE MEMORY : PULSE SYNC note selection (NORMAL Lv5 / HARD Lv9 / EXPERT Lv12).
//
// Which DETECTED notes become player actions (positions come later from the shared voicer). The
// line follows whatever carries the song in each section — never a beat-by-beat grid:
//
//   the voice (vocal stem, on-grid)  → SYNC NODE   REWIND 2–8 · ROOM · DÉJÀ VU 23–24 · LATENT ·
//                                                   FADE · FALSE MEMORY · STOP   (cue 'melody')
//   long sung / keys notes            → HOLD NODE   bar 17 (the held A♭ of DÉJÀ VU), bar 35 (the
//                                                   pre-drop breath), the piano's long notes in
//                                                   REWIND · FADE · STOP          (cue 'melody' / 'arp')
//   the keys (other stem, on-grid)    → SYNC NODE   where nobody sings: DÉJÀ VU 18–22, EXPOSURE (the
//                                                   instrumental drop), the climax's gaps (cue 'arp')
//   keys runs                         → SIGNAL CHAIN LATENT 33–34 (HARD+), EXPOSURE, FALSE MEMORY
//   hats                              → GHOST CHAIN EXPERT only: the drop's hat figures (cue 'hat')
//   PHASE BREAK beams                 → authored in charts.js on impacts and kicks
//   the last keys note (bar 79)       → the final SYNC NODE = clearAt
//
// Every position comes from TEMPO (AnchorTempoMap, E8) — never (bar − 1) × 16: bar 36 is 2/4.
import { buildScore, sectionAtBar, stepOf, barSteps, TEMPO } from './analysis.js';
import { clearAroundPhases } from '../../chart/rhythm-voicing.js';

export const CLEAR_POS = [79, 2]; // the last keys attack (beat 310.5)
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export const SETTINGS = {
  normal: {
    warn: 2.5, spacing: 6, keysSpacing: 8, grid: 2, approach: 1.5, maxHold: 2, holdMargin: 1,
    holds: [[3, 1, 'arp'], [17, 2, 'melody'], [35, 1, 'melody'], [53, 6, 'arp'], [77, 10, 'arp']],
    chainBars: [], chainSteps: [],
    hatBars: [],
  },
  hard: {
    warn: 2.0, spacing: 4, keysSpacing: 4, grid: 2, approach: 1.25, maxHold: 2.5, holdMargin: 0.75,
    holds: [[3, 1, 'arp'], [17, 2, 'melody'], [35, 1, 'melody'], [53, 6, 'arp'], [77, 10, 'arp']],
    chainBars: [34, 38, 46, 50, 66, 70], chainSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    hatBars: [],
    // the sung leap 1½ beats after the climax dash (72:0 → 72:6, landing low, note high) cannot
    // be walked on a tall tablet field (669×1180); the line resumes at 72:14
    skip: ['72:6'],
  },
  expert: {
    warn: 1.5, spacing: 2, keysSpacing: 3, grid: 1, approach: 1, maxHold: 2.5, holdMargin: 0.5,
    holds: [[17, 2, 'melody'], [35, 1, 'melody'], [53, 6, 'arp'], [77, 10, 'arp']],
    // every keys eighth of the bar: at 136 BPM a sixteenth link (0.11 s) is faster than any field
    // can be walked, and faster than TR01–04 ever ask (their EXPERT minimum gap is ≥ 0.167 s)
    chainBars: [33, 34, 38, 42, 46, 50, 66, 70, 74], chainSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    hatBars: [37, 41, 45, 49],
  },
};

// Where the keys carry the line (no voice on the grid there).
const KEYS_BARS = new Set([...range(18, 22), ...range(36, 52), 75]);
const fold = (midi, center = 70) => center - 12 + ((((midi - center + 12) % 24) + 24) % 24);

/** Choose the notes (time, pitch, role, hold length) for one difficulty. Positions come later. */
export function selectNotes(id, chart, tempo = TEMPO) {
  const config = SETTINGS[id], score = buildScore(), notes = [];
  const clearBeat = tempo.posToBeat(...CLEAR_POS);
  // spacing runs across bar lines (absolute grid steps): the last note of a bar and the first of
  // the next are never closer than the level allows
  let lastPos = -Infinity;
  // a wall (gate) that is still closing: no note lands on its line the instant it vanishes —
  // the next note waits ≥ 0.2 s (QA: EXPERT 66:4 sat on memory C's wall at its last frame)
  const walls = chart.filter(e => e.type === 'gate' && e.hazard);
  const afterWall = at => walls.some(w => at > w.tEnd - 0.05 && at < w.tEnd + 0.2);
  const push = (bar, step, type, cue, extra = {}) => {
    const beat = tempo.posToBeat(bar, step), at = tempo.beatToSec(beat);
    if (beat > clearBeat + 1e-6) return false;
    if (type !== 'phase' && afterWall(at)) return false;
    if (config.skip?.includes(`${bar}:${step}`)) return false;
    notes.push({ id: `${id}-${bar}-${step}`, type, cue, beat, at, warnAt: tempo.beatToSec(beat - config.warn), phrase: bar, ...extra });
    if (type !== 'phase') lastPos = Math.max(lastPos, Math.round(beat * 4) + (extra.len ? Math.round(extra.len * 4) : 0));
    return true;
  };
  const holdAt = new Map(config.holds.map(([bar, step, cue]) => [`${bar}:${step}`, cue]));

  for (let bar = 2; bar < CLEAR_POS[0]; bar++) {
    const section = sectionAtBar(bar).id, start = stepOf(bar), len = barSteps(bar);
    const inBar = list => list.filter(x => x.pos >= start && x.pos < start + len);
    const beam = chart.find(e => e.phase && e.at[0] === bar && e.type === 'laser' && !e.sweep && !e.slide);
    if (beam) push(bar, beam.at[1], 'phase', 'kick', { attackId: beam.id, angle: beam.angles[0], x: beam.x, y: beam.y });
    const nearBeam = step => beam && Math.abs(step - beam.at[1]) < 6;

    // EXPERT ghost chains on the drop's hats
    if (config.hatBars.includes(bar)) {
      for (const h of inBar(score.drums.hat)) {
        const step = h.pos - start;
        if (step % 2 || h.pos - lastPos < 2) continue; // hats on the eighths
        if (!nearBeam(step)) push(bar, step, 'chain', 'hat', { chain: bar, pitch: 78, center: 74 });
      }
      continue;
    }
    // SIGNAL CHAIN on a keys run, starting at the height the line left off
    if (config.chainBars.includes(bar)) {
      const links = inBar(score.arp).filter(a => (!config.chainSteps || config.chainSteps.includes(a.pos - start)) && !nearBeam(a.pos - start))
        .filter((a, i, all) => (i === 0 ? a.pos - lastPos >= 2 : a.pos - all[i - 1].pos >= 2));
      const last = [...notes].reverse().find(n => n.midi != null)?.midi ?? 70;
      const center = links.length ? fold(links[0].midi) - last + 70 : 70;
      for (const a of links) push(bar, a.pos - start, 'chain', 'arp', { midi: fold(a.midi), chain: bar, center });
      continue;
    }

    // HOLD on a long sung / keys note
    const held = [...holdAt].find(([k]) => +k.split(':')[0] === bar);
    if (held) {
      const [k, cue] = held, step = +k.split(':')[1];
      const src = (cue === 'melody' ? score.melody : score.arp).find(n => n.pos === start + step);
      if (src) {
        const beats = Math.floor(Math.min(config.maxHold, src.len / 4) * 4) / 4, beat = tempo.posToBeat(bar, step);
        if (beats >= 1) { push(bar, step, 'hold', cue, { midi: src.midi, len: beats, endAt: tempo.beatToSec(beat + beats) }); continue; }
      }
    }

    // the voice, or the keys where nobody sings
    const voice = inBar(score.melody);
    const keys = KEYS_BARS.has(bar) || !voice.length;
    const line = keys ? inBar(score.arp).filter((n, i, all) => !all.some(o => o.pos === n.pos && o.midi > n.midi)) : voice;
    const cue = keys ? 'arp' : 'melody';
    if (keys && (section === 'rewind' || section === 'fade' || section === 'stop') && id === 'normal') continue;
    for (const n of line) {
      const step = n.pos - start;
      if (nearBeam(step) || step % config.grid) continue;
      if (n.pos - lastPos < (keys ? config.keysSpacing : config.spacing)) continue;
      push(bar, step, 'node', cue, { midi: keys ? fold(n.midi) : n.midi });
    }
  }
  // the last keys note: the final node, exactly at the clear
  push(...CLEAR_POS, 'node', 'last-note', { midi: score.lastNote.midi });

  const ordered = clearAroundPhases(notes.sort((a, b) => a.at - b.at || a.beat - b.beat), chart, tempo);
  // NORMAL keeps a breath after every HOLD
  const final = [];
  for (const n of ordered) {
    const prev = final.at(-1);
    if (id === 'normal' && prev?.type === 'hold' && n.type !== 'phase' && n.beat < prev.beat + prev.len + config.holdMargin - 1e-6 && n.cue !== 'last-note') continue;
    if (prev && Math.abs(prev.beat - n.beat) < 1e-6) continue; // one action per instant
    final.push(n);
  }
  // every HOLD ends ≥ holdMargin beats before the next note (1.25 before a PHASE BREAK)
  for (let i = 0; i < final.length; i++) {
    const n = final[i];
    if (n.type !== 'hold') continue;
    const next = final[i + 1];
    let end = Math.min(n.beat + n.len, clearBeat - 0.75);
    if (next) end = Math.min(end, next.beat - (next.type === 'phase' ? Math.max(config.holdMargin, 1.25) : config.holdMargin));
    const len = Math.floor((end - n.beat) * 4) / 4;
    if (len < 1) { n.type = 'node'; delete n.len; delete n.endAt; }
    else { n.len = len; n.endAt = tempo.beatToSec(n.beat + len); }
  }
  return final;
}
