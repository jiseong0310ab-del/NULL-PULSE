// TRACK 05 — FALSE MEMORY : attack charts (NORMAL Lv5 · HARD Lv9 · EXPERT Lv12).
//
// Three charts authored independently. Every hazard names the DETECTED musical event it follows
// (`cue`, checked by checkSync against analysis.js — this recording has no score; the events are
// what tools/audio-intel found in it):
//   'arp'   = a keys / lead attack (the "other" stem)      'piano' = a sung note (vocal stem)
//   'kick' / 'snare' = drum-stem hits                      'impact' = a section's first downbeat kick
//
// THE GIMMICK — RECALL (E3 `recall`, author time; the engine never knows):
// The recording repeats itself, and the charts remember with it. Three memories, each one a real
// repetition found by the analysis (docs/tracks/05-false-memory.md §3):
//   A  REWIND 1–8, the room's piano  → returns in DÉJÀ VU 17–20 (+16 bars: the intro progression
//                                       comes back with the drums out) and in FADE 53–60 (+52: the
//                                       same piano under the voice; bar 53 = bar 1 note for note),
//                                       and in STOP 77–78 as an outline only
//   B  ROOM 13–16, the verse groove  → DÉJÀ VU 21–24 (+8: the drums come back)
//   C  EXPOSURE 39–50, the drop      → FALSE MEMORY 63–74 (+24: the drop's drum programme returns
//                                       note for note under the climax — now with the voice)
// A recalled attack keeps its geometry from the memory, then the MUSIC decides what survives: its
// cue must still sound at the new position (the recording changed — a snare missing, a keys note
// moved), otherwise it falls back to another detected event there or is LOST and only its outline
// returns. On top of that each level misremembers on purpose:
//   NORMAL  one memory in four comes back ≥ 0.28 of the arena away
//   HARD    two in four, ≥ 0.22 away
//   EXPERT  every one, mirrored left ↔ right and ≥ 0.14 away
// The climax is the reconstruction: memory C comes back exactly where it was — memory and reality
// agree for the first time.
//
// FAIRNESS (the rules that make RECALL a reading test, not a trap):
//   - The only thing that can hurt is a hazard drawn in the standard telegraph → lethal pattern,
//     telegraphed at least 0.95 / 0.7 / 0.55 s (checkTelegraphs). A memory outline is drawn by
//     presentation.js in the accent periwinkle, dotted, under the hazard layer — never the hazard
//     pattern, never judged, and it fades before the real attack lands.
//   - Lost memories are 'text' events with no text (the renderer does not draw them; presentation
//     draws their outline) — not hazards, not judged, not hidden information.
//   - Displacements are large enough to read on a phone (≥ 0.14 arena ≈ 45 px at 390 px width).
import { recall, mirror, reverse, plain } from '../../chart/macros.js';
import { checkSync } from '../../chart/validate.js';
import { buildScore, TEMPO } from './analysis.js';

const H = [0], V = [90], X = [45, -45];
const SCORE = buildScore();

/** True when the detected event `cue` sounds at [bar, step] (exactly the validator's rule). */
export function cueAt(cue, bar, step) {
  return checkSync([{ cue, pos: TEMPO.posToStep(bar, step), at: [bar, step] }], SCORE).length === 0;
}

// ------------------------------------------------------------------ memory
const GEOMETRY = ['type', 'x', 'y', 'angles', 'width', 'size', 'w', 'h', 'r0', 'gap', 'half', 'axis', 'open', 'radius', 'angle', 'turn', 'r1', 'dur', 'sweep', 'slide', 'move'];
const geometry = e => Object.fromEntries(GEOMETRY.filter(k => e[k] != null).map(k => [k, structuredClone(e[k])]));
const clampTo = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Move an attack `d` (arena units) toward the other side of the field: lasers across their line,
 * blocks / rings / orbs along x (or y when `alongY`), gates along their opening.
 */
export function displaced(e, d, alongY = false) {
  const away = v => (v > 0.5 ? -d : d);
  const c = structuredClone(e);
  if (e.type === 'gate') {
    const lo = e.open / 2, hi = 1 - e.open / 2;
    c.gap = +clampTo(e.gap + away(e.gap), lo, hi).toFixed(4);
    if (e.gapEnd != null) c.gapEnd = +clampTo(e.gapEnd + (c.gap - e.gap), lo, hi).toFixed(4);
    return c;
  }
  const horizontal = e.type === 'laser' && e.angles.every(a => Math.abs(Math.sin(a * Math.PI / 180)) < 0.2);
  if (horizontal || (e.type !== 'laser' && alongY)) c.y = +clampTo(e.y + away(e.y), 0.08, 0.92).toFixed(4);
  else c.x = +clampTo(e.x + away(e.x), 0.08, 0.92).toFixed(4);
  return c;
}

/**
 * RECALL one memory: copy `source` events in [from, to), move them `shift` = [bars, steps], let the
 * recording decide which survive (cue → `retarget` fallbacks → lost), then misremember per level.
 *   misremember(copy, k) → replacement or null (k = index among the surviving copies)
 *   lead: beats the outline is shown before the real telegraph begins (presentation)
 *   ghost: every copy is an outline only (the memory that cannot come back)
 */
export function remember(source, { name, from, to, shift, retarget = [], misremember = () => null, lead = 1, ghost = false }) {
  let k = 0;
  return recall(plain(source), {
    from, to, shift,
    transform: (c, e) => {
      const memory = { name, from: e.at, lead, ...geometry(e) };
      const cue = ghost ? null : [c.cue, ...retarget].find(q => q && cueAt(q, c.at[0], c.at[1]));
      if (!cue) return { at: c.at, type: 'text', text: '', cue: 'none', dur: e.dur ?? 1, memory: { ...memory, state: ghost ? 'outline' : 'lost' } };
      // only an attack has a place to misremember; a pulse or a caption comes back as it was
      const changed = HAZARD_TYPES.has(c.type) ? misremember(c, k) : null;
      k++;
      const out = changed ?? c;
      return { ...out, cue, memory: { ...memory, state: changed ? 'moved' : 'kept' } };
    },
  });
}

const HAZARD_TYPES = new Set(['laser', 'block', 'ring', 'gate', 'orb']);

/** Misremember one in `every` (index `which`) by `d`. */
const oneIn = (every, which, d) => (c, k) => (k % every === which ? displaced(c, d, k % 2 === 1) : null);
/** EXPERT: every memory comes back mirrored and moved. */
const mirrored = d => (c, k) => displaced(plain(mirror([c], { axis: 'x' }))[0], d, k % 2 === 1);

// ------------------------------------------------------------------ authoring kit
function author() {
  const ev = [];
  let gid = 0;
  const add = e => { ev.push(e); return e; };
  return {
    ev,
    /** window mullion / film edge */
    laser: (bar, step, x, y, angles, o = {}) => add({ type: 'laser', at: [bar, step], x, y, angles, warn: 2.5, dur: 0.5, width: 9, cue: 'arp', ...o }),
    /** a photograph */
    photo: (bar, step, x, y, size, o = {}) => add({ type: 'block', at: [bar, step], x, y, size, warn: 2.5, dur: 0.75, cue: 'kick', ...o }),
    /** the aperture closing on a point (ring contracting to its centre; `gap` = the way out) */
    iris: (bar, step, x, y, r0, gap, o = {}) => add({ type: 'ring', at: [bar, step], x, y, r0, gap, half: 32, warn: 2.5, dur: 1.5, width: 7, cue: 'arp', ...o }),
    /** a window to pass through: a horizontal (axis 'x') or vertical (axis 'y') wall with an opening */
    window: (bar, step, axis, at, gap, o = {}) => add({ type: 'gate', at: [bar, step], axis, x: axis === 'y' ? at : 0.5, y: axis === 'x' ? at : 0.5, gap, open: 0.34, width: 16, warn: 3, dur: 1, cue: 'kick', ...o }),
    /** a light leak drifting around a centre */
    leak: (bar, step, x, y, angle, turn, o = {}) => add({ type: 'orb', at: [bar, step], x, y, angle, turn, r0: 0.3, r1: 0.12, radius: 10, warn: 2.5, dur: 2, cue: 'piano', ...o }),
    /** PHASE BREAK beam: a static kick laser the player dashes across (rhythm.js finds it) */
    phase: (bar, step, y, o = {}) => add({ type: 'laser', at: [bar, step], x: 0.5, y, angles: H, warn: 3, dur: 0.5, width: 11, cue: 'kick', phase: true, ...o }),
    pulse: (bar, step, strength = 0.35) => add({ type: 'pulse', at: [bar, step], strength, cue: 'none' }),
    group: () => `g${++gid}`,
  };
}

// The levels' memory rules.
const RULES = {
  normal: { lead: 1, misremember: oneIn(4, 1, 0.28) },
  hard: { lead: 2, misremember: (c, k) => (k % 4 === 1 || k % 4 === 2 ? displaced(c, 0.22, k % 2 === 0) : null) },
  expert: { lead: 3, misremember: mirrored(0.14) },
};

/** The three memories of a chart, recalled with the level's rules. */
function memories(src, rule) {
  return [
    // A (bars 1–4) → DÉJÀ VU 17–20: drums out, only keys can carry the memory
    ...remember(src, { name: 'A', from: [1, 0], to: [5, 0], shift: [16, 0], retarget: ['arp', 'piano'], ...rule }),
    // B (ROOM 13–16) → DÉJÀ VU 21–24: the groove returns, a snare or two missing
    ...remember(src, { name: 'B', from: [13, 0], to: [17, 0], shift: [8, 0], retarget: ['kick', 'arp'], ...rule }),
    // A (bars 1–8) → FADE 53–60: the same piano, now under the voice
    ...remember(src, { name: 'A', from: [1, 0], to: [9, 0], shift: [52, 0], retarget: ['arp', 'piano'], ...rule }),
    // C (EXPOSURE 39–50) → FALSE MEMORY 63–74: reconstructed exactly (memory = reality)
    ...remember(src, { name: 'C', from: [39, 0], to: [51, 0], shift: [24, 0], retarget: ['impact', 'kick', 'snare', 'arp'], lead: rule.lead }),
    // A (bars 1–2) → STOP 77–78: the room's piano one last time, an outline that cannot hurt
    ...remember(src, { name: 'A', from: [1, 0], to: [3, 0], shift: [76, 0], ghost: true, lead: rule.lead }),
  ];
}

// ================================================================== NORMAL (Lv 5)
// One thing at a time, long telegraphs (≥ 2.5 beats ≈ 1.1 s), lasers on the field's thirds.
export function normalChart() {
  const k = author(), { ev, laser, photo, iris, window, leak, phase, pulse } = k;
  // REWIND 1–8 — memory A: four photographs of the room, on the piano
  pulse(1, 0, 0.25);
  iris(2, 4, 0.3, 0.36, 0.2, 90, { warn: 3 });
  laser(3, 12, 0.68, 0.5, V, { warn: 3 });
  iris(5, 8, 0.7, 0.64, 0.2, -90, { warn: 3 });
  laser(6, 8, 0.5, 0.3, H, { warn: 3 });

  // ROOM 9–16 — the verse groove: a window on the impact, one photo or line per bar
  window(9, 0, 'x', 0.5, 0.5, { cue: 'impact', warn: 4 });
  laser(10, 8, 0.32, 0.5, V, { cue: 'snare' });
  photo(11, 6, 0.72, 0.3, 0.2);
  laser(12, 8, 0.5, 0.68, H, { cue: 'snare' });
  // memory B
  photo(13, 0, 0.28, 0.32, 0.2, { warn: 3 });
  laser(14, 8, 0.68, 0.5, V, { cue: 'snare' });
  window(15, 0, 'y', 0.5, 0.66);
  photo(16, 6, 0.72, 0.7, 0.2);

  // LATENT IMAGE 25–35 — the image develops on the voice: a window opens, apertures close slowly
  window(25, 0, 'x', 0.42, 0.34, { cue: 'impact', warn: 4 });
  iris(26, 8, 0.66, 0.4, 0.22, 180, { cue: 'piano', warn: 3 });
  iris(28, 4, 0.34, 0.62, 0.22, 0, { cue: 'piano', warn: 3 });
  laser(29, 8, 0.5, 0.5, V, { cue: 'snare', warn: 3 });
  iris(30, 12, 0.62, 0.66, 0.22, -90, { cue: 'piano', warn: 3 });
  leak(32, 0, 0.5, 0.42, -90, 120, { warn: 3 });
  laser(34, 4, 0.5, 0.34, H, { cue: 'piano', warn: 3 });

  // EXPOSURE 36–52 — the instrumental drop: the film advances one frame per bar
  phase(37, 0, 0.5, { cue: 'impact' });
  laser(38, 8, 0.3, 0.5, V, { cue: 'snare' });
  // memory C (39–50)
  photo(39, 0, 0.72, 0.32, 0.22, { move: { dx: -0.06, dy: 0 } });
  laser(40, 12, 0.5, 0.7, H, { cue: 'snare' });
  phase(41, 0, 0.36);
  laser(42, 8, 0.7, 0.5, V, { cue: 'kick' });
  photo(43, 6, 0.28, 0.7, 0.22, { move: { dx: 0.06, dy: 0 } });
  laser(44, 12, 0.5, 0.3, H, { cue: 'snare' });
  phase(45, 0, 0.64);
  laser(46, 8, 0.3, 0.5, V, { cue: 'snare' });
  photo(47, 0, 0.7, 0.66, 0.22, { move: { dx: -0.06, dy: 0 } });
  laser(48, 12, 0.5, 0.34, H, { cue: 'snare' });
  phase(49, 0, 0.5);
  laser(50, 8, 0.66, 0.5, V, { cue: 'snare' });
  laser(51, 8, 0.34, 0.5, V, { cue: 'snare' });

  // FADE 53–61 — memory A again (recalled); one aperture for the voice
  iris(60, 8, 0.5, 0.5, 0.2, 90, { cue: 'piano', warn: 3 });

  // FALSE MEMORY 62–75 — memory C reconstructed + the voice the drop never had
  laser(62, 12, 0.5, 0.5, V, { cue: 'snare', warn: 3 });
  iris(66, 12, 0.3, 0.36, 0.2, 0, { cue: 'piano', warn: 3 });
  leak(70, 10, 0.5, 0.5, 90, 150, { warn: 3 });
  iris(73, 8, 0.5, 0.5, 0.26, -90, { cue: 'piano', warn: 4, dur: 2 });
  pulse(75, 0, 0.3);
  return [...ev, ...memories(ev, RULES.normal)];
}

// ================================================================== HARD (Lv 9)
// Kick AND snare, photos that slide, apertures with narrow exits, afterimages in the drop.
export function hardChart() {
  const { ev, laser, photo, iris, window, leak, phase, pulse } = author();
  // REWIND — memory A: the piano, eight snapshots
  pulse(1, 0, 0.3);
  iris(2, 4, 0.3, 0.34, 0.22, 90);
  laser(2, 12, 0.7, 0.5, V);
  laser(3, 12, 0.3, 0.5, V);
  photo(4, 6, 0.7, 0.66, 0.18, { cue: 'arp' });
  iris(5, 8, 0.7, 0.36, 0.22, 180);
  laser(5, 14, 0.5, 0.7, H);
  laser(6, 8, 0.5, 0.3, H);
  photo(7, 12, 0.3, 0.66, 0.18, { cue: 'arp' });
  iris(4, 12, 0.5, 0.5, 0.18, 0, { cue: 'piano' });
  iris(8, 3, 0.62, 0.5, 0.18, 180, { cue: 'piano' });

  // ROOM — the verse: kicks 0 · 6 · 14 move photos, the snare draws a line
  window(9, 0, 'x', 0.5, 0.36, { cue: 'impact', warn: 3.5 });
  laser(9, 8, 0.7, 0.5, V, { cue: 'snare' });
  photo(10, 6, 0.28, 0.3, 0.18, { move: { dx: 0.05, dy: 0 } });
  laser(10, 8, 0.5, 0.68, H, { cue: 'snare' });
  photo(11, 0, 0.72, 0.7, 0.18);
  laser(11, 8, 0.3, 0.5, V, { cue: 'snare' });
  photo(12, 3, 0.5, 0.28, 0.18);
  laser(12, 8, 0.7, 0.5, V, { cue: 'snare' });
  // memory B
  photo(13, 0, 0.28, 0.32, 0.18);
  laser(13, 8, 0.5, 0.68, H, { cue: 'snare' });
  photo(14, 6, 0.72, 0.68, 0.18, { move: { dx: -0.05, dy: 0 } });
  laser(14, 8, 0.32, 0.5, V, { cue: 'snare' });
  window(15, 0, 'y', 0.5, 0.3);
  laser(15, 8, 0.5, 0.3, H, { cue: 'snare' });
  photo(16, 3, 0.7, 0.32, 0.18);
  photo(16, 6, 0.3, 0.68, 0.18);

  // LATENT IMAGE — one exposure per bar on the voice, keys lines between
  window(25, 0, 'x', 0.5, 0.66, { cue: 'impact', warn: 3.5 });
  iris(25, 12, 0.32, 0.38, 0.2, 0, { cue: 'piano' });
  iris(26, 8, 0.68, 0.62, 0.2, 180, { cue: 'piano' });
  laser(27, 0, 0.3, 0.5, V);
  iris(27, 12, 0.66, 0.36, 0.2, 90, { cue: 'piano' });
  laser(28, 4, 0.5, 0.68, H, { cue: 'piano' });
  leak(28, 14, 0.5, 0.45, 0, 140);
  laser(29, 8, 0.5, 0.5, V, { cue: 'snare' });
  iris(30, 4, 0.32, 0.64, 0.2, -90, { cue: 'piano' });
  laser(30, 8, 0.7, 0.5, V, { cue: 'snare' });
  iris(31, 4, 0.66, 0.34, 0.2, 180, { cue: 'piano' });
  laser(31, 12, 0.5, 0.66, H, { cue: 'piano' });
  leak(32, 6, 0.5, 0.5, 180, -150, { cue: 'piano' });
  laser(33, 4, 0.3, 0.5, V, { cue: 'piano' });
  laser(34, 4, 0.7, 0.5, V, { cue: 'piano' });
  laser(34, 12, 0.5, 0.32, H, { cue: 'piano' });

  // EXPOSURE — film frames advance on the kick, afterimages repeat them
  phase(37, 0, 0.5, { cue: 'impact' });
  laser(37, 8, 0.3, 0.5, V, { cue: 'snare' });
  photo(38, 3, 0.72, 0.3, 0.18, { echo: { count: 1, beats: 0.75, dx: -0.16, dy: 0 } });
  laser(38, 8, 0.5, 0.7, H, { cue: 'snare' });
  // memory C (39–50)
  photo(39, 0, 0.3, 0.32, 0.2, { move: { dx: 0.06, dy: 0 } });
  laser(39, 8, 0.7, 0.5, V, { cue: 'snare' });
  phase(40, 0, 0.62);
  laser(40, 12, 0.3, 0.5, V, { cue: 'snare' });
  photo(41, 0, 0.7, 0.68, 0.2, { move: { dx: -0.06, dy: 0 } });
  laser(41, 8, 0.5, 0.3, H, { cue: 'snare' });
  window(42, 0, 'y', 0.5, 0.32);
  laser(42, 11, 0.7, 0.5, V, { cue: 'snare' });
  photo(43, 6, 0.3, 0.7, 0.2, { echo: { count: 1, beats: 0.5, dx: 0.18, dy: 0 } });
  phase(44, 0, 0.36);
  laser(44, 12, 0.5, 0.68, H, { cue: 'snare' });
  photo(45, 0, 0.72, 0.32, 0.2, { move: { dx: -0.06, dy: 0 } });
  laser(45, 8, 0.3, 0.5, V, { cue: 'snare' });
  window(46, 0, 'x', 0.5, 0.68);
  laser(46, 8, 0.7, 0.5, V, { cue: 'snare' });
  photo(47, 6, 0.3, 0.32, 0.2, { echo: { count: 1, beats: 0.5, dx: 0.18, dy: 0 } });
  phase(48, 0, 0.64);
  laser(48, 12, 0.5, 0.32, H, { cue: 'snare' });
  photo(49, 0, 0.7, 0.7, 0.2, { move: { dx: -0.06, dy: 0 } });
  laser(49, 8, 0.32, 0.5, V, { cue: 'snare' });
  laser(50, 8, 0.68, 0.5, V, { cue: 'snare' });
  laser(50, 14, 0.5, 0.5, H, { cue: 'snare' });
  laser(51, 4, 0.3, 0.5, V, { cue: 'snare' });
  laser(51, 8, 0.7, 0.5, V, { cue: 'snare' });

  // FADE — memory A again; the voice closes two apertures
  iris(54, 8, 0.66, 0.4, 0.2, 180, { cue: 'piano' });
  iris(58, 4, 0.34, 0.6, 0.2, 0, { cue: 'piano' });
  iris(60, 12, 0.5, 0.5, 0.22, -90, { cue: 'piano', warn: 3 });

  // FALSE MEMORY — memory C reconstructed, the voice on top
  laser(62, 12, 0.5, 0.5, V, { cue: 'snare', warn: 2.5 });
  leak(64, 2, 0.5, 0.5, -90, 140);
  iris(66, 6, 0.32, 0.36, 0.2, 0, { cue: 'piano' });
  iris(68, 10, 0.68, 0.64, 0.2, 180, { cue: 'piano' });
  leak(70, 10, 0.5, 0.5, 90, -150);
  // the iris opens toward where the voice goes next (up): from the PHASE landing the way out
  // and the way on are the same (QA: facing down it could not be left in time on a tall field)
  iris(72, 6, 0.5, 0.5, 0.2, -90, { cue: 'piano', warn: 3, dur: 1.75, half: 45 }); // the aperture opens wide
  laser(73, 8, 0.5, 0.5, X, { cue: 'piano', warn: 2.5 });
  laser(74, 14, 0.5, 0.5, H, { cue: 'piano', warn: 2.5 });
  pulse(75, 0, 0.3);
  return [...ev, ...memories(ev, RULES.hard)];
}

// ================================================================== EXPERT (Lv 12)
// Every kick and snare of the drop, the voice in the pre-chorus, memories mirrored and moved.
export function expertChart() {
  const { ev, laser, photo, iris, window, leak, phase, pulse } = author();
  // REWIND — memory A: the piano, every phrase
  pulse(1, 0, 0.3);
  iris(1, 10, 0.3, 0.34, 0.15, 90, { warn: 2 });
  iris(2, 4, 0.7, 0.66, 0.15, -90, { warn: 2 });
  laser(2, 12, 0.66, 0.5, V, { warn: 2 });
  laser(3, 0, 0.5, 0.34, H, { warn: 2 });
  laser(3, 12, 0.34, 0.5, V, { warn: 2 });
  photo(4, 3, 0.7, 0.3, 0.16, { cue: 'arp', warn: 2 });
  photo(4, 6, 0.3, 0.7, 0.16, { cue: 'arp', warn: 2 });
  iris(5, 8, 0.68, 0.38, 0.15, 180, { warn: 2 });
  laser(5, 14, 0.5, 0.68, H, { warn: 2 });
  laser(6, 0, 0.3, 0.5, V, { warn: 2 });
  laser(6, 8, 0.5, 0.32, H, { warn: 2 });
  photo(7, 1, 0.7, 0.66, 0.16, { cue: 'arp', warn: 2 });
  photo(7, 12, 0.3, 0.34, 0.16, { cue: 'arp', warn: 2 });
  laser(8, 8, 0.66, 0.5, V, { warn: 2 });
  laser(8, 12, 0.34, 0.5, V, { warn: 2 });

  // ROOM — every snare, kick photos sliding, the window on the impact
  window(9, 0, 'x', 0.5, 0.3, { cue: 'impact', warn: 3 });
  laser(9, 8, 0.7, 0.5, V, { cue: 'snare', warn: 2 });
  photo(9, 14, 0.3, 0.3, 0.16, { warn: 2 });
  photo(10, 2, 0.7, 0.7, 0.16, { warn: 2, move: { dx: -0.05, dy: 0 } });
  laser(10, 8, 0.5, 0.5, X, { cue: 'snare', warn: 2 });
  photo(11, 6, 0.3, 0.7, 0.16, { warn: 2 });
  laser(11, 8, 0.5, 0.32, H, { cue: 'snare', warn: 2 });
  photo(12, 3, 0.7, 0.3, 0.16, { warn: 2 });
  laser(12, 8, 0.32, 0.5, V, { cue: 'snare', warn: 2 });
  // memory B
  photo(13, 0, 0.3, 0.32, 0.16, { warn: 2 });
  laser(13, 8, 0.68, 0.5, V, { cue: 'snare', warn: 2 });
  photo(13, 14, 0.7, 0.68, 0.16, { warn: 2 });
  photo(14, 6, 0.3, 0.68, 0.16, { warn: 2, move: { dx: 0.05, dy: 0 } });
  laser(14, 8, 0.5, 0.32, H, { cue: 'snare', warn: 2 });
  window(15, 0, 'y', 0.5, 0.7, { warn: 2.5 });
  laser(15, 8, 0.5, 0.68, H, { cue: 'snare', warn: 2 });
  photo(16, 0, 0.7, 0.32, 0.16, { warn: 2 });
  photo(16, 3, 0.3, 0.32, 0.16, { warn: 2 });
  photo(16, 6, 0.5, 0.7, 0.16, { warn: 2 });

  // LATENT IMAGE — the voice: apertures and light leaks on the sung notes, keys lines between
  window(25, 0, 'x', 0.5, 0.3, { cue: 'impact', warn: 3 });
  iris(25, 8, 0.66, 0.62, 0.15, 180, { cue: 'piano', warn: 2 });
  iris(26, 2, 0.32, 0.36, 0.15, 0, { cue: 'piano', warn: 2 });
  laser(26, 8, 0.7, 0.5, V, { cue: 'piano', warn: 2 });
  laser(26, 14, 0.5, 0.66, H, { cue: 'piano', warn: 2 });
  iris(27, 9, 0.68, 0.34, 0.15, 180, { cue: 'piano', warn: 2 });
  laser(27, 14, 0.3, 0.5, V, { cue: 'piano', warn: 2 });
  leak(28, 4, 0.5, 0.5, 0, 160, { warn: 2 });
  laser(28, 14, 0.5, 0.34, H, { cue: 'piano', warn: 2 });
  laser(29, 8, 0.5, 0.5, X, { cue: 'snare', warn: 2 });
  iris(30, 0, 0.66, 0.64, 0.15, -90, { cue: 'piano', warn: 2 });
  laser(30, 8, 0.3, 0.5, V, { cue: 'snare', warn: 2 });
  iris(30, 14, 0.34, 0.36, 0.15, 90, { cue: 'piano', warn: 2 });
  laser(31, 4, 0.7, 0.5, V, { cue: 'piano', warn: 2 });
  laser(31, 12, 0.5, 0.68, H, { cue: 'piano', warn: 2 });
  leak(32, 3, 0.5, 0.5, 180, -160, { cue: 'piano', warn: 2 });
  laser(32, 14, 0.66, 0.5, V, { cue: 'piano', warn: 2 });
  laser(33, 4, 0.34, 0.5, V, { cue: 'piano', warn: 2 });
  laser(34, 4, 0.5, 0.3, H, { cue: 'piano', warn: 2 });
  laser(34, 8, 0.7, 0.5, V, { cue: 'piano', warn: 2 });
  laser(34, 12, 0.3, 0.5, V, { cue: 'piano', warn: 2 });

  // EXPOSURE — the drop: kicks 0 · 3 · 6 slide photos, every snare a line, afterimages
  laser(36, 3, 0.5, 0.5, X, { cue: 'snare', warn: 2 });
  phase(37, 0, 0.5, { cue: 'impact', warn: 2.5 });
  photo(37, 6, 0.3, 0.32, 0.16, { warn: 2 });
  laser(37, 8, 0.7, 0.5, V, { cue: 'snare', warn: 2 });
  photo(38, 0, 0.7, 0.7, 0.16, { warn: 2, echo: { count: 2, beats: 0.75, dx: -0.16, dy: 0 } });
  laser(38, 8, 0.3, 0.5, V, { cue: 'snare', warn: 2 });
  // memory C (39–50)
  photo(39, 0, 0.3, 0.3, 0.18, { warn: 2, move: { dx: 0.06, dy: 0 } });
  photo(39, 6, 0.7, 0.7, 0.18, { warn: 2 });
  laser(39, 8, 0.5, 0.5, X, { cue: 'snare', warn: 2 });
  phase(40, 0, 0.64, { warn: 2.5 });
  photo(40, 8, 0.3, 0.32, 0.16, { warn: 2 });
  laser(40, 12, 0.7, 0.5, V, { cue: 'snare', warn: 2 });
  photo(41, 0, 0.7, 0.3, 0.18, { warn: 2, move: { dx: -0.06, dy: 0 } });
  laser(41, 8, 0.3, 0.5, V, { cue: 'snare', warn: 2 });
  window(42, 0, 'y', 0.5, 0.7, { warn: 2.5 });
  laser(42, 11, 0.5, 0.32, H, { cue: 'snare', warn: 2 });
  laser(42, 14, 0.5, 0.68, H, { cue: 'snare', warn: 2 });
  photo(43, 0, 0.3, 0.7, 0.18, { warn: 2, echo: { count: 2, beats: 0.75, dx: 0.16, dy: 0 } });
  laser(43, 8, 0.7, 0.5, V, { cue: 'snare', warn: 2 });
  phase(44, 0, 0.36, { warn: 2.5 });
  laser(44, 4, 0.3, 0.5, V, { cue: 'snare', warn: 2 });
  laser(44, 12, 0.7, 0.5, V, { cue: 'snare', warn: 2 });
  photo(45, 0, 0.7, 0.32, 0.18, { warn: 2, move: { dx: -0.06, dy: 0 } });
  photo(45, 6, 0.3, 0.7, 0.18, { warn: 2 });
  laser(45, 8, 0.5, 0.5, X, { cue: 'snare', warn: 2 });
  window(46, 0, 'x', 0.5, 0.3, { warn: 2.5 });
  laser(46, 8, 0.3, 0.5, V, { cue: 'snare', warn: 2 });
  photo(47, 0, 0.7, 0.68, 0.18, { warn: 2, echo: { count: 2, beats: 0.75, dx: -0.16, dy: 0 } });
  laser(47, 8, 0.3, 0.5, V, { cue: 'snare', warn: 2 });
  phase(48, 0, 0.62, { warn: 2.5 });
  laser(48, 12, 0.5, 0.32, H, { cue: 'snare', warn: 2 });
  photo(49, 0, 0.3, 0.32, 0.18, { warn: 2, move: { dx: 0.06, dy: 0 } });
  laser(49, 8, 0.7, 0.5, V, { cue: 'snare', warn: 2 });
  photo(50, 3, 0.7, 0.68, 0.16, { warn: 2 });
  laser(50, 8, 0.3, 0.5, V, { cue: 'snare', warn: 2 });
  laser(50, 11, 0.5, 0.68, H, { cue: 'snare', warn: 2 });
  laser(50, 14, 0.5, 0.32, H, { cue: 'snare', warn: 2 });
  laser(51, 4, 0.7, 0.5, V, { cue: 'snare', warn: 2 });
  laser(51, 8, 0.3, 0.5, V, { cue: 'snare', warn: 2 });
  laser(51, 10, 0.5, 0.5, X, { cue: 'kick', warn: 2 });

  // FADE — memory A again; the film runs backwards: bars 5–8 of the piano in reverse (below)
  iris(54, 8, 0.66, 0.38, 0.15, 180, { cue: 'piano', warn: 2 });
  iris(57, 2, 0.34, 0.62, 0.15, 0, { cue: 'piano', warn: 2 });
  iris(58, 11, 0.66, 0.62, 0.15, 180, { cue: 'piano', warn: 2 });
  laser(60, 4, 0.5, 0.66, H, { cue: 'piano', warn: 2 });
  iris(60, 12, 0.5, 0.42, 0.22, -90, { cue: 'piano', warn: 2.5 });

  // FALSE MEMORY — memory C reconstructed, every sung peak answered
  laser(62, 12, 0.5, 0.5, X, { cue: 'snare', warn: 2 });
  leak(62, 6, 0.5, 0.5, -90, 160, { warn: 2 });
  iris(63, 14, 0.7, 0.36, 0.15, 180, { cue: 'piano', warn: 2 });
  leak(64, 2, 0.5, 0.5, 90, -160, { warn: 2 });
  iris(65, 9, 0.3, 0.64, 0.15, 0, { cue: 'piano', warn: 2 });
  iris(66, 6, 0.68, 0.34, 0.15, 180, { cue: 'piano', warn: 2 });
  iris(67, 1, 0.32, 0.36, 0.15, 0, { cue: 'piano', warn: 2 });
  iris(68, 10, 0.7, 0.66, 0.15, 180, { cue: 'piano', warn: 2 });
  laser(69, 12, 0.5, 0.5, X, { cue: 'piano', warn: 2 });
  leak(70, 10, 0.5, 0.5, 0, 170, { warn: 2 });
  iris(71, 10, 0.3, 0.64, 0.15, 0, { cue: 'piano', warn: 2 });
  iris(72, 6, 0.5, 0.5, 0.2, -90, { cue: 'piano', warn: 2.5, dur: 1.75 }); // opens up, as in HARD
  laser(73, 8, 0.5, 0.5, X, { cue: 'piano', warn: 2 });
  laser(74, 14, 0.5, 0.5, [0, 90], { cue: 'piano', warn: 2 });
  pulse(75, 0, 0.3);
  // the film runs backwards in FADE: memory A's bars 5–8 reversed in time (E3 reverse), then recalled
  const reversed = reverse(ev.filter(e => e.at[0] >= 5 && e.at[0] < 9 && e.type !== 'pulse'), { pivot: [7, 0], tempo: TEMPO });
  return [...ev, ...memories(ev.filter(e => !(e.at[0] >= 5 && e.at[0] < 9)), RULES.expert),
    ...remember(reversed, { name: 'A', from: [5, 0], to: [9, 0], shift: [52, 0], retarget: ['arp', 'piano'], ...RULES.expert })];
}

export const CHARTS = { normal: normalChart, hard: hardChart, expert: expertChart };
