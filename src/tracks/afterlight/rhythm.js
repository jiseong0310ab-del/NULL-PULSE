// TRACK 03 — AFTERLIGHT : PULSE SYNC charts (NORMAL Lv5 / HARD Lv8 / EXPERT Lv11).
//
// Which notes become player actions is decided here from the score; spatial voicing is shared
// across all tracks in src/chart/rhythm-voicing.js.
//
//   piano melody (short) → SYNC NODE     (pitch → height, phrase → sideways drift)
//   piano melody (long)  → HOLD NODE     (enter on onset, dwell inside the fading arc)
//   glass bell canon     → ECHO LINK     (HARD/EXPERT delayed-echo chains 3 steps behind melody)
//   synth arpeggio       → SIGNAL CHAIN  (shimmering arp flights in GLOW / LIGHT / ASCENT)
//   breakbeat ghosts     → GHOST CHAIN   (EXPERT-only snare + ghost-note micro-chains)
//   kick                 → PHASE BREAK   (NORMAL 4 / HARD 6 / EXPERT 8 beams dashed across)
//
// Bar 48 beat 4 (48.12–49.0) is completely empty (suspended breath). Bar 64 beat 1 (unresolved E♭5)
// is the final SYNC NODE; nothing follows clearAt.
import { buildScore, sectionAtBar, BARS } from './score.js';
import { clearAroundPhases } from '../../chart/rhythm-voicing.js';

export const SETTINGS = {
  normal: {
    spacing: 4, onBeat: true, warn: 2.5,
    maxHold: 2.0, holdMargin: 1.0,
    holdBars: [4, 6, 8, 10, 12, 14, 18, 20, 23, 28, 32, 34, 36, 38, 40, 42, 44, 46, 52, 55, 59, 62, 63],
    echoBars: [],
    chainBars: [13, 15, 26, 30, 41, 43, 45, 47, 50, 54],
    chainSteps8: [0, 8],
    chainSteps16: [0, 8],
    ghostBars: [],
    phases: [[21, 0], [29, 0], [53, 0], [58, 0]],
  },
  hard: {
    spacing: 3, onBeat: false, warn: 2.0,
    maxHold: 2.5, holdMargin: 0.75,
    holdBars: [4, 5, 8, 10, 14, 18, 28, 31, 34, 36, 38, 40, 42, 44, 46, 52, 55, 62, 63],
    echoBars: [12, 20, 22, 24, 35, 37, 39, 50, 54, 56],
    echoMax: 4, echoGap: 2,
    chainBars: [13, 15, 25, 26, 30, 41, 43, 45, 47, 58, 60],
    chainSteps8: [0, 6, 12],
    chainSteps16: [0, 5, 10, 14],
    ghostBars: [],
    phases: [[19, 0], [23, 0], [27, 0], [51, 0], [55, 0], [59, 0]],
  },
  expert: {
    spacing: 2, onBeat: false, warn: 1.5,
    maxHold: 2.5, holdMargin: 0.5,
    holdBars: [4, 6, 8, 11, 20, 28, 32, 34, 36, 38, 40, 42, 44, 46, 55, 61, 63],
    echoBars: [10, 12, 19, 21, 23, 25, 33, 35, 37, 39, 51, 53, 58],
    echoMax: 5, echoGap: 2,
    chainBars: [13, 15, 27, 29, 31, 41, 43, 45, 47, 60],
    chainSteps8: [0, 4, 8, 12],
    chainSteps16: [0, 3, 6, 8, 11, 14],
    ghostBars: [14, 24, 54],
    ghostSteps: [4, 7, 9, 12],
    phases: [[18, 0], [22, 0], [26, 0], [30, 0], [50, 0], [52, 0], [56, 0], [59, 0]],
  },
};

// Voicing heights for EXPERT snare/ghost micro-chains: accents sit higher than soft ghost taps.
const GHOST_PITCH = { main: 82, ghost: 72 };

/** Choose the notes (time, pitch, role, hold duration) for one difficulty. Positions come later. */
export function selectNotes(id, chart, tempo) {
  const config = SETTINGS[id], score = buildScore(), notes = [];
  const impacts = chart.filter(e => e.hazard && e.cue === 'impact');
  const underImpact = at => impacts.some(e => at > e.tHit - tempo.spb(0) * 0.5 && at < e.tEnd + 0.1);
  const silenceStart = tempo.posToBeat(48, 12);
  const silenceEnd = tempo.posToBeat(49, 0);
  const clearBeat = tempo.posToBeat(64, 0);

  for (let bar = 1; bar <= BARS; bar++) {
    const section = sectionAtBar(bar).id, start = (bar - 1) * 16;
    const isArp = config.chainBars.includes(bar);
    const isEcho = config.echoBars.includes(bar);
    const isGhost = config.ghostBars.includes(bar);
    const isHoldBar = config.holdBars.includes(bar);
    const [phaseBar, phaseStep] = config.phases.find(([b]) => b === bar) ?? [];
    const beam = phaseBar && chart.find(
      e => e.at[0] === bar && e.at[1] === phaseStep && e.type === 'laser' && !e.sweep && !e.slide && e.cue === 'kick',
    );
    if (phaseBar && !beam) throw new Error(`${id}: no kick beam for the PHASE BREAK at ${bar}:${phaseStep}`);

    const push = (step, type, cue, extra = {}) => {
      const beat = tempo.posToBeat(bar, step), at = tempo.beatToSec(beat);
      if (beat > clearBeat + 1e-6) return false;
      if (beat >= silenceStart - 1e-6 && beat < silenceEnd - 1e-6) return false;
      if (type !== 'phase' && underImpact(at)) return false;
      notes.push({
        id: `${id}-${bar}-${step}`,
        type,
        cue,
        beat,
        at,
        warnAt: tempo.beatToSec(beat - config.warn),
        phrase: bar,
        ...extra,
      });
      return true;
    };

    if (beam) push(beam.at[1], 'phase', 'kick', { attackId: beam.id, angle: beam.angles[0], x: beam.x, y: beam.y });

    if (isGhost) {
      for (const step of config.ghostSteps) {
        const hit = score.drums.snare.find(h => h.pos === start + step);
        if (hit && !(beam && Math.abs(step - beam.at[1]) < 6)) {
          push(step, 'chain', 'snare', { chain: bar, pitch: hit.ghost ? GHOST_PITCH.ghost : GHOST_PITCH.main, center: 76 });
        }
      }
      continue;
    }

    if (isEcho) {
      let prior = -16, taken = 0;
      for (const b of score.bell.filter(x => x.pos >= start && x.pos < start + 16)) {
        const step = b.pos - start;
        if (step > 13) continue; // preserve >= 2 steps before next bar downbeat (no 320px overlap)
        if (beam && Math.abs(step - beam.at[1]) < 6) continue;
        if (step - prior < config.echoGap) continue;
        // Shift bell pitch down an octave for voicing so ECHO LINKs sit cleanly inside the arena center
        if (push(step, 'chain', 'bell', { midi: b.midi, chain: bar, echo: true, center: 88 })) {
          prior = step;
          if (++taken >= config.echoMax) break;
        }
      }
      continue;
    }

    if (isArp) {
      const steps = bar <= 16 ? config.chainSteps8 : config.chainSteps16;
      for (const step of steps) {
        const a = score.arp.find(x => x.pos === start + step);
        if (a && !(beam && Math.abs(step - beam.at[1]) < 6)) {
          push(step, 'chain', 'arp', { midi: a.midi, chain: bar, center: 74 });
        }
      }
      continue;
    }

    const quiet = section === 'dawn' || section === 'afterimage' || section === 'fade';
    const minSpacing = quiet ? Math.max(4, config.spacing * 2) : config.spacing;
    const barMel = score.melody.filter(x => x.pos >= start && x.pos < start + 16);
    let prior = -16;
    let holdPicked = false;
    for (let k = 0; k < barMel.length; k++) {
      const m = barMel[k], nextM = barMel[k + 1];
      const step = m.pos - start;
      if (bar === 1 && (id !== 'expert' || step < 12)) continue; // bar 1 opening D5 is pure listening
      if (beam && Math.abs(step - beam.at[1]) < 6) continue;
      if (step - prior < minSpacing) continue;
      if (config.onBeat && step % 4) continue;
      // On a hold bar, yield a tiny grace pickup (len < 8) right before a singing hold arrival (len >= 8)
      if (isHoldBar && !holdPicked && m.len < 8 && nextM?.len >= 8 && nextM.pos - m.pos < minSpacing) continue;

      const wantHold = isHoldBar && !holdPicked && bar < 64 && bar !== 48 && m.len >= 8;
      if (wantHold) {
        const rawBeats = Math.min(config.maxHold, m.len / 4);
        const len = Math.floor(rawBeats * 4) / 4;
        const beat = tempo.posToBeat(bar, step);
        const crossesSilence = beat < silenceStart && beat + len >= silenceStart - 0.5;
        if (!crossesSilence && beat + len < clearBeat - 0.5) {
          if (push(step, 'hold', 'melody', { midi: m.midi, len, endAt: tempo.beatToSec(beat + len) })) {
            prior = step;
            holdPicked = true;
            continue;
          }
        }
      }
      if (push(step, 'node', 'melody', { midi: m.midi })) prior = step;
    }
  }

  // Sort, clear around PHASE BREAKs, and guarantee clean travel margin after every HOLD NODE.
  const ordered = clearAroundPhases(notes.sort((a, b) => a.at - b.at), chart, tempo);
  const final = [];
  for (let i = 0; i < ordered.length; i++) {
    const n = ordered[i];
    // On NORMAL, skip any non-phase note that arrives inside a preceding hold's breathing margin
    const prev = final.at(-1);
    if (prev?.type === 'hold' && n.type !== 'phase' && n.beat < prev.beat + prev.len + config.holdMargin - 1e-6) {
      if (id === 'normal' && n.beat < clearBeat - 1e-6) continue;
    }
    final.push(n);
  }

  // Final pass: clamp every HOLD NODE's duration against the next note (and silence / impact)
  // so the player always has >= holdMargin beats to depart the hold circle and walk cleanly.
  for (let i = 0; i < final.length; i++) {
    const n = final[i];
    if (n.type !== 'hold') continue;
    const next = final[i + 1];
    let maxEndBeat = Math.min(n.beat + n.len, clearBeat - 0.75);
    if (n.beat < silenceStart) maxEndBeat = Math.min(maxEndBeat, silenceStart - 0.5);
    if (next) {
      const margin = next.type === 'phase' ? Math.max(config.holdMargin, 1.25) : config.holdMargin;
      maxEndBeat = Math.min(maxEndBeat, next.beat - margin);
    }
    // Also never hold into an impact window
    for (const imp of impacts) {
      const impBeat = tempo.secToBeat(imp.tHit) - 0.5;
      if (impBeat > n.beat) maxEndBeat = Math.min(maxEndBeat, impBeat);
    }
    const clampedLen = Math.floor((maxEndBeat - n.beat) * 4) / 4;
    if (clampedLen < 1.0) {
      // Not enough breathing room for a satisfying hold: gracefully become a SYNC NODE.
      n.type = 'node';
      delete n.len;
      delete n.endAt;
    } else {
      n.len = clampedLen;
      n.endAt = tempo.beatToSec(n.beat + clampedLen);
    }
  }

  return final;
}
