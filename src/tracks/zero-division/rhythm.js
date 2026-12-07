// TRACK 04 — ZERO DIVISION : PULSE SYNC note selection (NORMAL Lv7 / HARD Lv10 / EXPERT Lv12).
//
// Which score notes become player actions. Positions are chosen later by the shared voicer
// (src/chart/rhythm-voicing.js); the DIVISION ZONES are protected there (VOICING.keep), so a note
// that would sit in a lethal cell yields instead of the division being rested.
//
//   glitch piano (split S)  → SYNC NODE   INIT · QUOTIENT 9–16 · NULL (the piano is the voice there)
//                                         and QUOTIENT 18 · 20 · 22, where it answers the lead's call
//   division lead           → SYNC NODE   QUOTIENT 17– · DIVIDE · DIVISION · ZERO
//   long lead / piano notes → HOLD NODE   REMAINDER's rising line, NULL's two D's, the climax D5
//   glass arpeggio          → SIGNAL CHAIN REMAINDER · DIVIDE 41–48 · ZERO 77–88
//   ghost snares            → GHOST CHAIN EXPERT only: the ghost notes of DIVIDE 38 · 40
//   kick beams              → PHASE BREAK NORMAL 4 / HARD 6 / EXPERT 8 (authored in charts.js)
//   the last D (bar 93)     → the final SYNC NODE = clearAt
//
// Odd meters (DIVISION 49–64): NORMAL takes the quarter beats (7/8: 0 · 8, 5/8: 0), HARD the
// eighth-note group starts and their second eighths (7/8: 0 · 6 · 8 · 10 · 12, 5/8: 0 · 3 · 6),
// EXPERT every lead note (down to 2 steps apart). Most downbeats are a division's hit, so the line
// lives in the groups after it.
// Every position comes from TEMPO.posToBeat — never (bar − 1) × 16.
import { buildScore, sectionAtBar, stepOf, barSteps, BARS, TEMPO } from './score.js';
import { clearAroundPhases } from '../../chart/rhythm-voicing.js';
import { isZone } from '../../chart/geometry.js';

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export const SETTINGS = {
  normal: {
    warn: 2.5, spacing: 4, dropSpacing: 4, approach: 1.5, onBeat: true, maxHold: 2, holdMargin: 1,
    holdBars: [25, 27, 29, 31, 65, 69, 85],
    chainBars: [42, 46, 78, 82], chainSteps: [0, 8],
    division: { 14: [0, 8], 10: [0] },
    ghostBars: [],
  },
  hard: {
    warn: 2.0, spacing: 3, dropSpacing: 3, approach: 1.5, onBeat: false, maxHold: 2.5, holdMargin: 0.75,
    holdBars: [25, 27, 31, 65, 69, 85],
    chainBars: [26, 28, 42, 44, 46, 48, 78, 80, 82, 84, 88], chainSteps: [0, 4, 8, 12],
    division: { 14: [0, 6, 8, 10, 12], 10: [0, 3, 6] },
    ghostBars: [],
  },
  expert: {
    warn: 1.5, spacing: 3, dropSpacing: 2, approach: 1, onBeat: false, maxHold: 2.5, holdMargin: 0.5,
    holdBars: [25, 29, 65, 69, 85],
    chainBars: [27, 31, 42, 44, 46, 48, 78, 80, 82, 84, 88], chainSteps: [0, 3, 6, 8, 11, 14],
    division: null, // every lead note
    ghostBars: [38, 40],
  },
};

// Voicing heights for the drum chains (no pitch of their own): accents sit higher.
const GHOST_PITCH = { main: 84, ghost: 74 };
const PIANO_BARS = new Set([...range(3, 16), ...range(65, 72)]);
// the two drops: the lead is densest there, and so is the line
const DROPS = new Set(['divide', 'zero']);

/** Choose the notes (time, pitch, role, hold length) for one difficulty. Positions come later. */
export function selectNotes(id, chart, tempo = TEMPO) {
  const config = SETTINGS[id], score = buildScore(), notes = [];
  const clearBeat = tempo.posToBeat(93, 0), spb = tempo.spb(0);
  // A division's hit is its own action — reach the open cell. No note asks to be elsewhere from
  // `approach` beats before the cells fill (the walk to the open cell) until they have emptied and the
  // player is out again: half a beat after a half, a beat after quarters and eighths (75 % lethal).
  const divisions = new Map();
  const clip = v => Math.max(0, Math.min(1, v));
  for (const e of chart.filter(isZone)) {
    const w = divisions.get(e.group) ?? { from: Infinity, to: -Infinity, area: 0 };
    w.from = Math.min(w.from, e.tHit); w.to = Math.max(w.to, e.tEnd);
    w.area += (clip(e.x + e.w / 2) - clip(e.x - e.w / 2)) * (clip(e.y + e.h / 2) - clip(e.y - e.h / 2));
    divisions.set(e.group, w);
  }
  // (a SIGNAL CHAIN is drawn as one gesture, so it ends at least 1.5 beats before the cells fill)
  const windows = [...divisions.values()].map(w => [w.from, w.to + (w.area > 0.55 ? 1 : 0.5) * spb]);
  const inDivision = (at, approach) => windows.some(([a, b]) => at > a - approach * spb && at < b);

  const push = (bar, step, type, cue, extra = {}) => {
    const beat = tempo.posToBeat(bar, step), at = tempo.beatToSec(beat);
    if (beat > clearBeat + 1e-6) return false;
    const approach = type === 'chain' ? Math.max(config.approach, 1.5) : config.approach;
    if (type !== 'phase' && inDivision(at, approach)) return false;
    if (type === 'hold' && inDivision(tempo.beatToSec(beat + extra.len), approach)) return false;
    notes.push({ id: `${id}-${bar}-${step}`, type, cue, beat, at, warnAt: tempo.beatToSec(beat - config.warn), phrase: bar, ...extra });
    return true;
  };

  for (let bar = 1; bar < 93; bar++) {
    const section = sectionAtBar(bar).id, start = stepOf(bar), len = barSteps(bar);
    const inBar = list => list.filter(x => x.pos >= start && x.pos < start + len);
    const beam = chart.find(e => e.phase && e.at[0] === bar && e.type === 'laser' && !e.sweep && !e.slide);
    if (beam) push(bar, beam.at[1], 'phase', 'kick', { attackId: beam.id, angle: beam.angles[0], x: beam.x, y: beam.y });
    const nearBeam = step => beam && Math.abs(step - beam.at[1]) < 6;

    // EXPERT ghost chains: the snare and its ghost notes
    if (config.ghostBars.includes(bar)) {
      for (const h of inBar(score.drums.snare)) {
        const step = h.pos - start;
        if (!Number.isInteger(step) || h.roll || nearBeam(step)) continue;
        push(bar, step, 'chain', 'snare', { chain: bar, pitch: h.ghost ? GHOST_PITCH.ghost : GHOST_PITCH.main, center: 78 });
      }
      continue;
    }
    // SIGNAL CHAIN on the glass arpeggio. The chain keeps the arpeggio's contour but starts at the
    // height the line left off (its first link is voiced at the last note's pitch), so the hand
    // never has to leap an octave and a half to reach it.
    if (config.chainBars.includes(bar)) {
      const links = inBar(score.arp).filter(a => config.chainSteps.includes(a.pos - start) && !nearBeam(a.pos - start));
      const last = [...notes].reverse().find(n => n.midi != null)?.midi ?? 74;
      const center = links.length ? links[0].midi - last + 74 : 74;
      for (const a of links) push(bar, a.pos - start, 'chain', 'arp', { midi: a.midi, chain: bar, center });
      continue;
    }

    const isHold = config.holdBars.includes(bar);
    // NULL and the opening: the glitch piano's split S is the line; in QUOTIENT 17–24 the lead
    // calls on the odd bars and the piano answers on the even ones (the lead rests there)
    if (PIANO_BARS.has(bar) || !inBar(score.melody).length) {
      const line = inBar(score.piano.filter(n => n.split && !n.ratchet));
      if (isHold) {
        const d = line[0]; // the D on the downbeat, ringing in the empty room
        push(bar, 0, 'hold', 'piano', { midi: d.midi + 12, len: 2, endAt: tempo.beatToSec(tempo.posToBeat(bar, 0) + 2) });
        continue;
      }
      let prior = -16;
      const quiet = section === 'init' || section === 'null';
      for (const n of line) {
        const step = n.pos - start;
        if (bar < 3 || nearBeam(step)) continue;
        if (step - prior < (quiet ? Math.max(6, config.spacing * 2) : config.spacing)) continue;
        if (config.onBeat && step % 4) continue;
        // the split S spans four octaves; for voicing, fold it into two around D5
        const midi = 62 + (((n.midi - 62) % 24) + 24) % 24;
        if (push(bar, step, 'node', 'piano', { midi })) prior = step;
      }
      continue;
    }

    // the lead
    const line = inBar(score.melody);
    let prior = -16, holdPicked = false;
    for (const m of line) {
      const step = m.pos - start;
      if (nearBeam(step)) continue;
      if (section === 'division' && config.division && !config.division[len].includes(step)) continue;
      if (section !== 'division' && step - prior < (DROPS.has(section) ? config.dropSpacing : config.spacing)) continue;
      if (section !== 'division' && config.onBeat && step % 4) continue;
      if (section === 'division' && step - prior < 2) continue;
      if (isHold && !holdPicked && m.len >= 8) {
        const beats = Math.floor(Math.min(config.maxHold, m.len / 4) * 4) / 4, beat = tempo.posToBeat(bar, step);
        if (push(bar, step, 'hold', 'melody', { midi: m.midi, len: beats, endAt: tempo.beatToSec(beat + beats) })) { prior = step; holdPicked = true; continue; }
      }
      if (push(bar, step, 'node', 'melody', { midi: m.midi })) prior = step;
    }
  }
  // the last D: the final node, exactly at the clear
  push(93, 0, 'node', 'last-note', { midi: score.lastNote.midi });

  const ordered = clearAroundPhases(notes.sort((a, b) => a.at - b.at), chart, tempo);
  // NORMAL keeps a breath after every HOLD: notes inside it are dropped
  const final = [];
  for (const n of ordered) {
    const prev = final.at(-1);
    if (id === 'normal' && prev?.type === 'hold' && n.type !== 'phase' && n.beat < prev.beat + prev.len + config.holdMargin - 1e-6 && n.cue !== 'last-note') continue;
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

export { BARS };
