// TRACK 04 — ZERO DIVISION : composition score (single source of truth)
//
// Glitch Hardcore / Artcore · 180 BPM · 96 bars = 368 beats (122.667 s) · D minor → D Dorian → D minor.
// Shared by tools/render-zero-division.mjs (synthesis), the charts, the presentation and the tests.
//
// TIME: one TEMPO map (E1 METER MAP). Bars 1–48 and 65–96 are 4/4 (16 steps). DIVISION, bars 49–64,
// alternates 7/8 (14 steps, grouped 3+2+2 eighths) and 5/8 (10 steps, 3+2). Every `pos` below is an
// absolute 16th-note step from the song start (bar 1, beat 1 = 0): pos = TEMPO.posToStep(bar, step),
// so a 7/8 bar is 14 steps long and bar 65 starts at step 960, not 1024. 1 step = 1/12 s.
//
// MOTIF S = D–F–A–G, divided. Its four notes live in four registers and on four beats —
// D4 (beat 1) · F5 (beat 2.5) · A3 (beat 3.25) · G6 (beat 4) — the "split S" the glitch piano plays
// from bar 3 (arriving half at a time, then rotated, reversed and inverted through QUOTIENT — see
// splitPlan). Its 3+3+2 rhythm (D . . F . . A . G) becomes the lead's main hook in DIVIDE, where S
// is sung whole; DIVISION cuts the hook into 3+2+2 and 3+2; NULL erodes the split S to its
// remainder, D. REASSEMBLY (climax, bars 85–88): the lead gathers S one note per bar while the
// piano's split S closes its registers (half → near → one) and loses its bit-crush; at bar 88 the
// piano, lead and bells play S in unison — one octave, one rhythm (REASSEMBLED_S) — the only bar
// where the piano's S is not divided.
//
// HARMONY: the "division error" is the half-step i–♭II (Dm against E♭ over a D pedal).
//   QUOTIENT  Dm | E♭/D clash, then B♭ – C       DIVIDE (drop A)  Dm – B♭ – C – Am
//   DIVISION  one chord per 7/8+5/8 pair            ZERO (drop B)    Dm – E♭/D – Dm(add9) – B♭maj7♯11
//   CLIMAX    D Dorian: Dm9 – G/D – Em7 – G (the natural B)   RETURN  B♭maj7 – C – Dm
//   OUTRO     a single D — FALSE MEMORY hears it as the 6th of F major.
// THE LINK: AFTERLIGHT ended on E♭5 with a D6 ringing in its bell echo. ZERO DIVISION starts on
// that D6 (it becomes the tonic) with the E♭5 fading under it (it becomes the ♭II clash).
import { TempoMap } from '../../engine/tempo-map.js';

export const BPM = 180;
export const BARS = 96;
export const KEY = 'D minor';
export const SEC_PER_STEP = 60 / BPM / 4;

/** DIVISION: 7/8 on odd bars 49–63, 5/8 on even bars 50–64, 4/4 again from bar 65. */
export const METERS = [...Array.from({ length: 16 }, (_, i) => ({ bar: 49 + i, beats: i % 2 ? 2.5 : 3.5 })), { bar: 65, beats: 4 }];
export const TEMPO = new TempoMap({ bpm: BPM, meters: METERS });
export const BEATS = TEMPO.totalBeats(BARS);            // 368
export const STEPS = BEATS * 4;                         // 1472

export const stepOf = (bar, step = 0) => TEMPO.posToStep(bar, step);
export const barSteps = bar => TEMPO.stepsInBar(bar);
export const barOf = pos => TEMPO.beatToPos(pos / 4).bar;
export const inBar = pos => pos - stepOf(barOf(pos));

export const SECTIONS = [
  { id: 'init',      name: 'INIT',      from: 1,  to: 8,  mood: 'AFTERLIGHT’s D6 alone, then the split piano S over a half-time pulse' },
  { id: 'quotient',  name: 'QUOTIENT',  from: 9,  to: 24, mood: 'the hardcore kick enters; Dm against E♭/D; the hook is cut in half' },
  { id: 'remainder', name: 'REMAINDER', from: 25, to: 32, mood: 'build: rising remainder line, glass arpeggio, roll and recursive stutter' },
  { id: 'divide',    name: 'DIVIDE',    from: 33, to: 48, mood: 'drop A: the full hook, offbeat bass, four-on-the-floor and breaks' },
  { id: 'division',  name: 'DIVISION',  from: 49, to: 64, mood: '7/8 + 5/8: the hook re-cut into 3+2+2 and 3+2, ratchets, collapse' },
  { id: 'null',      name: 'NULL',      from: 65, to: 72, mood: 'everything collapses into one sample; the split S in an empty room' },
  { id: 'zero',      name: 'ZERO',      from: 73, to: 92, mood: 'drop B, then D Dorian: S gathers into one octave and the world reassembles' },
  { id: 'outro',     name: 'OUTRO',     from: 93, to: 96, mood: 'one D' },
];
export const sectionAtBar = bar => SECTIONS.find(s => bar >= s.from && bar <= s.to) || null;
export const sectionAtPos = pos => sectionAtBar(barOf(pos));

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteToMidi(name) {
  const m = /^([A-G])(b|#)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad note ${name}`);
  return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0);
}
const N = noteToMidi;
const V = (...names) => names.map(N);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** "D5.0.3 F5.3.3.80" → [{pos, len, midi, vel}] — steps inside `bar` (checked against its meter). */
export function phrase(bar, text, vel = 0.78) {
  return text.trim().split(/\s+/).map(tok => {
    const [n, s, l, v] = tok.split('.');
    const step = Number(s);
    if (!(step >= 0 && step < barSteps(bar))) throw new Error(`bar ${bar}: step ${s} outside a ${barSteps(bar)}-step bar`);
    return { pos: stepOf(bar, step), len: Number(l), midi: N(n), vel: v ? Number(v) / 100 : vel };
  });
}

// ---------------------------------------------------------------------------------- HARMONY
export const CHORD_SET = {
  'Dm':        { pad: V('D3', 'A3', 'C4', 'F4'),        stab: V('D4', 'F4', 'A4', 'D5'),        root: N('D2'),  arp: V('D4', 'F4', 'A4', 'C5', 'D5', 'F5', 'A5', 'C6') },
  'Dm(add9)':  { pad: V('D3', 'A3', 'E4', 'F4'),        stab: V('D4', 'E4', 'F4', 'A4'),        root: N('D2'),  arp: V('D4', 'E4', 'F4', 'A4', 'D5', 'E5', 'F5', 'A5') },
  'Dm9':       { pad: V('D3', 'C4', 'E4', 'F4', 'A4'),  stab: V('C4', 'E4', 'F4', 'A4'),        root: N('D2'),  arp: V('D4', 'F4', 'A4', 'C5', 'E5', 'F5', 'A5', 'C6') },
  'Eb/D':      { pad: V('D3', 'Bb3', 'Eb4', 'G4'),      stab: V('Eb4', 'G4', 'Bb4', 'D5'),      root: N('D2'),  arp: V('D4', 'Eb4', 'G4', 'Bb4', 'D5', 'Eb5', 'G5', 'Bb5') },
  'Eb':        { pad: V('Eb3', 'Bb3', 'D4', 'G4'),      stab: V('Eb4', 'G4', 'Bb4', 'Eb5'),     root: N('Eb2'), arp: V('Eb4', 'G4', 'Bb4', 'D5', 'Eb5', 'G5', 'Bb5', 'D6') },
  'Bb':        { pad: V('Bb2', 'F3', 'A3', 'D4'),       stab: V('D4', 'F4', 'Bb4', 'D5'),       root: N('Bb1'), arp: V('Bb3', 'D4', 'F4', 'A4', 'Bb4', 'D5', 'F5', 'A5') },
  'Bbmaj7#11': { pad: V('Bb2', 'F3', 'A3', 'D4', 'E4'), stab: V('D4', 'E4', 'F4', 'A4'),        root: N('Bb1'), arp: V('Bb3', 'D4', 'E4', 'F4', 'A4', 'D5', 'E5', 'A5') },
  'Bbmaj7':    { pad: V('Bb2', 'F3', 'A3', 'D4'),       stab: V('D4', 'F4', 'A4', 'Bb4'),       root: N('Bb1'), arp: V('Bb3', 'D4', 'F4', 'A4', 'Bb4', 'D5', 'F5', 'A5') },
  'C':         { pad: V('C3', 'G3', 'C4', 'E4'),        stab: V('E4', 'G4', 'C5', 'E5'),        root: N('C2'),  arp: V('C4', 'E4', 'G4', 'C5', 'E5', 'G5', 'C6', 'E6') },
  'Am':        { pad: V('A2', 'E3', 'C4', 'E4'),        stab: V('C4', 'E4', 'A4', 'C5'),        root: N('A1'),  arp: V('A3', 'C4', 'E4', 'A4', 'C5', 'E5', 'A5', 'C6') },
  'G/D':       { pad: V('D3', 'B3', 'D4', 'G4'),        stab: V('D4', 'G4', 'B4', 'D5'),        root: N('D2'),  arp: V('D4', 'G4', 'B4', 'D5', 'G5', 'B5', 'D6', 'G6') },
  'Em7':       { pad: V('E3', 'B3', 'D4', 'G4'),        stab: V('D4', 'E4', 'G4', 'B4'),        root: N('E2'),  arp: V('E4', 'G4', 'B4', 'D5', 'E5', 'G5', 'B5', 'D6') },
  'G':         { pad: V('G2', 'D3', 'B3', 'D4', 'G4'),  stab: V('D4', 'G4', 'B4', 'D5'),        root: N('G1'),  arp: V('G3', 'B3', 'D4', 'G4', 'B4', 'D5', 'G5', 'B5') },
};
export const BORROWED = new Set(['Eb/D', 'Eb']);     // the ♭II "division error"
export const DORIAN = new Set(['G/D', 'Em7', 'G']);  // the natural B: the only bright moment

// [bar, chord] — a chord lasts until the next entry. 'N' = no harmony (INIT opening, NULL edges, OUTRO).
const PROGRESSION = [
  [1, 'N'], [5, 'Dm'], [7, 'Eb/D'],
  [9, 'Dm'], [11, 'Eb/D'], [13, 'Dm'], [15, 'Eb/D'], [17, 'Bb'], [19, 'C'], [21, 'Dm'], [23, 'Eb/D'],
  [25, 'Bb'], [27, 'C'], [29, 'Dm'], [31, 'Eb/D'], [32, 'Eb'],
  ...range(0, 3).flatMap(k => [[33 + 4 * k, 'Dm'], [34 + 4 * k, 'Bb'], [35 + 4 * k, 'C'], [36 + 4 * k, 'Am']]),
  [49, 'Dm'], [51, 'Eb/D'], [53, 'Bb'], [55, 'C'], [57, 'Dm'], [59, 'Eb/D'], [61, 'Bbmaj7#11'], [63, 'Eb'],
  [65, 'Dm(add9)'], [67, 'Bbmaj7#11'], [69, 'Dm(add9)'], [71, 'Eb/D'],
  ...range(0, 2).flatMap(k => [[73 + 4 * k, 'Dm'], [74 + 4 * k, 'Eb/D'], [75 + 4 * k, 'Dm(add9)'], [76 + 4 * k, 'Bbmaj7#11']]),
  [84, 'Eb'],
  [85, 'Dm9'], [86, 'G/D'], [87, 'Em7'], [88, 'G'],
  [89, 'Bbmaj7'], [90, 'C'], [91, 'Dm'],
  [93, 'N'],
];
export const CHORDS = PROGRESSION.map(([bar, name], i) => {
  const pos = stepOf(bar), end = i + 1 < PROGRESSION.length ? stepOf(PROGRESSION[i + 1][0]) : STEPS;
  return { pos, len: end - pos, name, bar };
});
export const chordAt = pos => CHORDS.find(c => pos >= c.pos && pos < c.pos + c.len) ?? CHORDS.at(-1);

// ---------------------------------------------------------------------------------- MOTIF
/** The split S in one 4/4 bar: register and beat both divided (spec §2). */
export const SPLIT_S = [
  { step: 0, note: 'D4' }, { step: 6, note: 'F5' }, { step: 9, note: 'A3' }, { step: 12, note: 'G6' },
];
export const MOTIF = {
  S: V('D4', 'F4', 'A4', 'G4'),
  split: SPLIT_S.map(s => ({ step: s.step, midi: N(s.note) })),
  rhythm: [3, 3, 2],          // D . . F . . A . (G) — the hook's head
  odd: { '7/8': [6, 4, 4], '5/8': [6, 4] },
  reassembly: [85, 86, 87, 88], // one note of S gathers per bar; bar 88 = S whole, in one octave
};

// ---------------------------------------------------------------------------------- LEAD (division synth)
// duty: 0.5 in QUOTIENT, 0.25 in DIVIDE/DIVISION, 0.125 in ZERO — the timbre itself is divided.
const HOOK_A = [ // drop A, Dm – B♭ – C – Am
  'D5.0.3 F5.3.3 A5.6.2 G5.8.4 F5.12.2 E5.14.2',
  'D5.0.3 F5.3.3 Bb5.6.2 A5.8.6 F5.14.2',
  'E5.0.3 G5.3.3 C6.6.2 Bb5.8.4 A5.12.2 G5.14.2',
  'A5.0.6 E5.6.2 G5.8.3 F5.11.3 E5.14.2',
];
const HOOK_A2 = [ // the answer phrase: wider, then the leading tone into D
  'D5.0.3 F5.3.3 A5.6.2 D6.8.4 C6.12.2 A5.14.2',
  'Bb5.0.3 A5.3.3 F5.6.2 G5.8.6 F5.14.2',
  'E5.0.3 G5.3.3 C6.6.2 E6.8.4 D6.12.2 C6.14.2',
  'A5.0.8 G5.8.2 F5.10.2 E5.12.2 C#5.14.2',
];
const HOOK_B = [ // drop B, Dm – E♭/D – Dm(add9) – B♭maj7♯11 (♯11 = E, the cold Lydian light)
  'D5.0.3 F5.3.3 A5.6.2 G5.8.4 F5.12.2 E5.14.2',
  'Eb5.0.3 G5.3.3 Bb5.6.2 A5.8.6 G5.14.2',
  'E5.0.3 F5.3.3 A5.6.2 E6.8.4 D6.12.2 C6.14.2',
  'D6.0.6 E6.6.2 F6.8.4 E6.12.2 A5.14.2',
];
const HOOK_B2 = [
  'D6.0.3 F6.3.3 A6.6.2 G6.8.4 F6.12.2 E6.14.2',
  'Eb6.0.3 D6.3.3 Bb5.6.2 A5.8.6 G5.14.2',
  'A5.0.3 E6.3.3 F6.6.2 E6.8.4 D6.12.2 A5.14.2',
  'E6.0.6 D6.6.2 A5.8.4 E5.12.2 F5.14.2',
];
const QUOTIENT_LEAD = [ // the hook cut in half — the other half is the remainder (silence)
  [17, 'D5.0.3 F5.3.3 Bb5.6.2 A5.8.8'],
  [19, 'E5.0.3 G5.3.3 C6.6.2 Bb5.8.8'],
  [21, 'D5.0.3 F5.3.3 A5.6.2 G5.8.8'],
  [23, 'Eb5.0.3 G5.3.3 Bb5.6.2 A5.8.4 G5.12.4'],
  [24, 'F5.0.6 E5.6.2 D5.8.8'],
];
const REMAINDER_LEAD = [ // one long note per bar rising through the build: the remainder that is left
  [25, 'D5.0.16.62'], [26, 'F5.0.16.64'], [27, 'E5.0.16.66'], [28, 'G5.0.16.68'],
  [29, 'A5.0.16.70'], [30, 'C6.0.16.72'], [31, 'Bb5.0.8.74 A5.8.8.74'],
  [32, 'Eb5.0.2.76 Eb5.2.2.76 Eb5.4.2.78 Eb5.6.1.78 Eb5.7.1.80 Eb5.8.1.80 Eb5.9.1.82 Eb5.10.1.82 Eb5.11.1.84'],
];
const DIVISION_LEAD = [ // the hook re-cut: 7/8 = 3+3+2 + 2+2+2 (14), 5/8 = 3+3 + 4 (10)
  [49, 'D5.0.3 F5.3.3 A5.6.2 G5.8.2 F5.10.2 E5.12.2'], [50, 'D5.0.3 F5.3.3 A5.6.4'],
  [51, 'Eb5.0.3 G5.3.3 Bb5.6.2 A5.8.2 G5.10.2 F5.12.2'], [52, 'Eb5.0.3 G5.3.3 D6.6.4'],
  [53, 'D5.0.3 F5.3.3 Bb5.6.2 A5.8.2 F5.10.2 D5.12.2'], [54, 'F5.0.3 A5.3.3 Bb5.6.4'],
  [55, 'E5.0.3 G5.3.3 C6.6.2 Bb5.8.2 A5.10.2 G5.12.2'], [56, 'E5.0.3 G5.3.3 C6.6.4'],
  [57, 'D6.0.3 A5.3.3 F5.6.2 G5.8.2 A5.10.2 C6.12.2'], [58, 'D6.0.3 C6.3.3 A5.6.4'],
  [59, 'Eb6.0.3 Bb5.3.3 G5.6.2 A5.8.2 Bb5.10.2 D6.12.2'], [60, 'Eb6.0.3 D6.3.3 Bb5.6.4'],
  [61, 'D6.0.3 E6.3.3 F6.6.2 E6.8.2 D6.10.2 A5.12.2'], [62, 'F5.0.3 E5.3.3 D5.6.4'],
  // ratchet: the note is divided 1 → 2 → 4 → 8
  [63, 'Eb5.0.4 Eb5.4.2 Eb5.6.2 Eb5.8.1 Eb5.9.1 Eb5.10.1 Eb5.11.1 Eb5.12.1 Eb5.13.1'],
  [64, 'D5.0.2 Eb5.2.2 D5.4.1 Eb5.5.1 D5.6.1 Eb5.7.1'],
];
const CLIMAX_LEAD = [ // S gathers: one more note of S per bar, all in ONE octave (D5–A5)
  [85, 'D5.0.16.84'],
  [86, 'D5.0.3.84 F5.3.13.86'],
  [87, 'D5.0.3.86 F5.3.3.86 A5.6.10.88'],
  [88, 'D5.0.3.88 F5.3.3.88 A5.6.2.90 G5.8.8.92'],
];
/** Bar 88: S whole — the lead's line, which the piano and the bells join in unison (reassembly). */
export const REASSEMBLED_S = phrase(88, 'D5.0.3 F5.3.3 A5.6.2 G5.8.8');
const RETURN_LEAD = [ // back to D minor: the hook's last word
  [89, 'Bb5.0.3 A5.3.3 F5.6.2 G5.8.6 F5.14.2'],
  [90, 'E5.0.3 G5.3.3 C6.6.2 E6.8.4 D6.12.2 C6.14.2'],
  [91, 'D6.0.6 A5.6.2 F5.8.4 E5.12.4'],
  [92, 'D5.0.12.82 E5.12.2.70 C#5.14.2.70'],
];
const bars4 = (bar, lines) => lines.flatMap((t, i) => phrase(bar + i, t));
const at = list => list.flatMap(([bar, t]) => phrase(bar, t));

export const MELODY = [
  ...at(QUOTIENT_LEAD).map(n => ({ ...n, duty: 0.5 })),
  ...at(REMAINDER_LEAD).map(n => ({ ...n, duty: 0.5 })),
  ...[33, 41].flatMap(b => [...bars4(b, HOOK_A), ...bars4(b + 4, HOOK_A2)]).map(n => ({ ...n, duty: 0.25 })),
  ...at(DIVISION_LEAD).map(n => ({ ...n, duty: 0.25 })),
  ...[73, 77].flatMap(b => bars4(b, b === 73 ? HOOK_B : HOOK_B2)).map(n => ({ ...n, duty: 0.125 })),
  ...bars4(81, HOOK_B).map(n => ({ ...n, duty: 0.125, octave: true })),
  ...at(CLIMAX_LEAD).map(n => ({ ...n, duty: 0.125, octave: true })),
  ...at(RETURN_LEAD).map(n => ({ ...n, duty: 0.125 })),
].sort((a, b) => a.pos - b.pos);

/** The single D that ends the album side: FALSE MEMORY takes it as the 6th of F major. */
export const LAST_NOTE = { pos: stepOf(93), len: 64, midi: N('D5'), vel: 0.7 };

// ---------------------------------------------------------------------------------- COUNTER-MELODY
// A low "cello" line under drop A's repeat and a high Lydian/Dorian descant in drop B.
const COUNTER_LINES = [
  [41, 'F4.0.16'], [42, 'F4.0.8 D4.8.8'], [43, 'E4.0.8 G4.8.8'], [44, 'E4.0.8 C4.8.8'],
  [45, 'A3.0.8 D4.8.8'], [46, 'D4.0.16'], [47, 'C4.0.8 E4.8.8'], [48, 'E4.0.8 C#4.8.8'],
  [77, 'A5.0.16.62'], [78, 'Bb5.0.8.62 G5.8.8.62'], [79, 'A5.0.8.64 E6.8.8.64'], [80, 'D6.0.16.66'],
  [81, 'F6.0.16.66'], [82, 'G6.0.8.66 Eb6.8.8.66'], [83, 'E6.0.16.68'], [84, 'G6.0.8.68 Bb6.8.8.70'],
  [86, 'B5.0.16.70'], [87, 'B5.0.8.70 D6.8.8.72'], [88, 'D6.0.8.72 B5.8.8.72'],
  [89, 'A5.0.16.70'], [90, 'G5.0.16.68'], [91, 'F5.0.16.66'],
];
export const COUNTER = at(COUNTER_LINES);

// ---------------------------------------------------------------------------------- PIANO (glitch piano)
// The split S is never the same figure twice in a row: what changes bar by bar is WHICH notes
// sound, in WHICH registers, in WHICH order, and how the harmony bends it.
//   form     orig D–F–A–G · retro G–A–F–D · inv D–B♭–G–A (diatonic inversion) · retroInv A–G–B♭–D
//   keep     which of the four slots sound (INIT accumulates 2 → 3 → 4; NULL erodes 4 → 1)
//   spread   octave offsets of the four slots against S gathered in one octave (D5 F5 A5 G5):
//            split = D4 F5 A3 G6 (the motif as written), rot = the registers rotated one slot,
//            then ZERO narrows them (half → near) until the climax gathers S whole.
//   ♭II      over E♭ harmony the A bends to B♭ — the division error bends the motif too.
const S_FORMS = {
  orig: V('D5', 'F5', 'A5', 'G5'), retro: V('G5', 'A5', 'F5', 'D5'),
  inv: V('D5', 'Bb4', 'G5', 'A4'), retroInv: V('A4', 'G4', 'Bb5', 'D5'), // the third note an octave up keeps the piano above G3
};
const S_SPREAD = { split: [-12, 0, -24, 12], rot: [12, -12, 0, -12], half: [-12, 0, -12, 12], near: [-12, 0, -12, 0], one: [0, 0, -12, 0] };
const S_STEPS = SPLIT_S.map(s => s.step);                      // 0 · 6 · 9 · 12 (3+3+2 and the 4th beat)
/** [bar, form, spread, keep(slots), extra] for every 4/4 bar the split S plays in. */
function splitPlan() {
  const plan = [];
  const add = (bars, form, spread, keep = [0, 1, 2, 3], extra = {}) => bars.forEach(bar => plan.push({ bar, form, spread, keep, ...extra }));
  add([3, 4], 'orig', 'split', [0, 1]);                         // INIT: S arrives half at a time
  add([5, 6], 'orig', 'split', [0, 1, 2]);
  add([7, 8], 'orig', 'split');
  for (const k of [0, 4]) {                                     // QUOTIENT: 4-bar phrases
    add([9 + k, 10 + k], 'orig', k ? 'rot' : 'split');
    add([11 + k], 'orig', 'split', undefined, { ratchet: true }); // the last slot re-struck: a remainder
    add([12 + k], 'retro', 'split');
  }
  add([17, 18], 'inv', 'split'); add([19], 'inv', 'rot', undefined, { ratchet: true }); add([20], 'retroInv', 'split');
  add([21, 22], 'orig', 'rot'); add([23], 'orig', 'split', undefined, { ratchet: true }); add([24], 'retro', 'split');
  add([65, 66], 'orig', 'split');                               // NULL: S erodes to its remainder, D
  add([67, 68], 'orig', 'split', [0, 1, 3]);
  add([69, 70], 'orig', 'split', [0, 3]);
  add([71, 72], 'orig', 'split', [0]);
  add([73, 74, 75, 76], 'orig', 'split');                       // ZERO: drop B, still divided
  add([77, 78], 'orig', 'rot'); add([79], 'inv', 'split'); add([80], 'orig', 'split', undefined, { ratchet: true });
  add([81, 82, 83], 'orig', 'half'); add([84], 'retro', 'half', undefined, { ratchet: true });
  add([85], 'orig', 'half'); add([86], 'orig', 'near'); add([87], 'orig', 'one'); // CLIMAX: the registers close in
  return plan;
}

function pianoPart() {
  const out = [];
  // crush = bits removed (0 = clean, 4 = 8→4 bit); hold = sample-hold factor (1 = none).
  for (const { bar, form, spread, keep, ratchet } of splitPlan()) {
    const sec = sectionAtBar(bar).id;
    // the crush (the "error") clears as S reassembles: 0 from the climax on
    const crush = sec === 'init' ? (bar < 5 ? 0 : 1) : sec === 'null' ? 2 + (bar >= 69) : sec === 'zero' ? (bar < 81 ? 3 : bar < 85 ? 2 : 0) : 1 + (bar % 2);
    const vel = sec === 'null' ? 0.62 : sec === 'init' ? 0.58 + 0.02 * (bar - 3) : 0.66;
    const bend = BORROWED.has(chordAt(stepOf(bar)).name);
    const contour = [1, 0.9, 0.84, 0.8];
    keep.forEach(slot => {
      let midi = S_FORMS[form][slot] + S_SPREAD[spread][slot];
      if (bend && midi % 12 === 9) midi += 1;                    // A → B♭ under E♭
      const step = S_STEPS[slot];
      out.push({ pos: stepOf(bar, step), len: step === 12 ? 4 : 6, midi, vel: vel * contour[slot], crush, hold: crush > 1 ? 2 : 1, split: true, slot });
      if (ratchet && slot === 3) out.push({ pos: stepOf(bar, 14), len: 2, midi, vel: vel * 0.55, crush: crush + 1, hold: 2, split: true, slot, ratchet: true });
    });
  }
  // REMAINDER 25–32 and DIVIDE 33–48: chord answers on the 3+3+2 grid (beats 1, 1.75, 2.5) and beat 4
  for (const c of CHORDS) {
    if (!['remainder', 'divide'].includes(sectionAtBar(c.bar).id)) continue;
    for (let bar = c.bar; stepOf(bar) < c.pos + c.len; bar++) {
      const v = CHORD_SET[c.name].stab;
      for (const [step, len, vel] of [[0, 3, 0.6], [3, 3, 0.52], [6, 2, 0.56], [12, 4, 0.5]]) {
        v.forEach((m, i) => out.push({ pos: stepOf(bar, step), len, midi: m + 12 * (i > 1 ? 0 : 0), vel: vel - i * 0.03, crush: 2, hold: 1, chord: true }));
      }
    }
  }
  // DIVISION: the piano answers on each group start, a register higher every pair
  for (let bar = 49; bar <= 64; bar++) {
    const c = chordAt(stepOf(bar)), v = CHORD_SET[c.name].stab, starts = barSteps(bar) === 14 ? [0, 6, 10] : [0, 6];
    for (const step of starts) v.slice(0, 3).forEach((m, i) => out.push({ pos: stepOf(bar, step), len: 2, midi: m + 12, vel: 0.5 - i * 0.04, crush: 3, hold: 2, chord: true }));
  }
  // REASSEMBLY, bar 88: the piano's S leaves its four registers and four beats and plays in unison
  // with the lead and the bells — one octave (D5–A5), one rhythm (the hook's 3+3+2).
  for (const n of REASSEMBLED_S) out.push({ ...n, vel: 0.74, crush: 0, hold: 1, reassembled: true });
  // RETURN: wide chords on beats 1 and 3
  for (const bar of range(89, 92)) {
    const v = CHORD_SET[chordAt(stepOf(bar)).name].stab;
    for (const step of [0, 8]) v.forEach((m, i) => out.push({ pos: stepOf(bar, step), len: 8, midi: m, vel: 0.58 - i * 0.03, crush: 0, hold: 1, chord: true }));
  }
  return out.sort((a, b) => a.pos - b.pos || a.midi - b.midi);
}

// ---------------------------------------------------------------------------------- BELL (the light)
function bellPart() {
  return [
    { pos: 0, len: 32, midi: N('D6'), vel: 0.8, light: true },            // AFTERLIGHT's last light
    { pos: 0, len: 12, midi: N('Eb5'), vel: 0.26, ghost: true },          // its unresolved E♭5, fading
    { pos: stepOf(65), len: 48, midi: N('D6'), vel: 0.5, light: true },   // NULL: the same light, alone
    ...[85, 86, 87].map((bar, i) => ({ pos: stepOf(bar), len: 16, midi: N(['D6', 'F6', 'A6'][i]), vel: 0.56 })), // S gathering
    ...REASSEMBLED_S.map(n => ({ ...n, midi: n.midi + 12, vel: 0.6, reassembled: true })),                         // bar 88: S whole
    { pos: stepOf(93), len: 48, midi: N('D6'), vel: 0.42, light: true },  // the light that remains
  ];
}

// ---------------------------------------------------------------------------------- PADS & STABS
function padPart() {
  return CHORDS.filter(c => c.name !== 'N').map(c => ({ pos: c.pos, len: c.len, name: c.name, notes: CHORD_SET[c.name].pad, section: sectionAtBar(c.bar).id }));
}
/** Hardcore stabs on the 3+3+2 grid in the drops, on group starts in DIVISION. */
function stabPart() {
  const out = [];
  const add = (bar, step, len, vel) => { const c = chordAt(stepOf(bar, step)); if (c.name !== 'N') out.push({ pos: stepOf(bar, step), len, notes: CHORD_SET[c.name].stab, vel, name: c.name }); };
  for (const bar of [...range(33, 48), ...range(73, 84), ...range(89, 91)]) {
    for (const [step, vel] of [[0, 0.82], [3, 0.7], [6, 0.76], [10, 0.62], [14, 0.66]]) add(bar, step, 2, vel);
  }
  for (const bar of range(49, 62)) for (const step of (barSteps(bar) === 14 ? [0, 6, 10] : [0, 6])) add(bar, step, 2, step ? 0.64 : 0.78);
  return out;
}

// ---------------------------------------------------------------------------------- BASS
function bassPart() {
  const out = [];
  const root = pos => CHORD_SET[chordAt(pos).name]?.root;
  const push = (pos, len, vel, extra = {}) => { const m = root(pos); if (m != null) out.push({ pos, len, midi: m, vel, ...extra }); };
  for (let bar = 5; bar <= 8; bar++) push(stepOf(bar), 16, 0.5, { sub: true });                       // INIT drone
  for (let bar = 9; bar <= 24; bar++) {
    if (bar < 13) { push(stepOf(bar), 8, 0.7, { sub: true }); push(stepOf(bar, 10), 4, 0.6, { sub: true }); continue; }
    for (const s of [2, 6, 10, 14]) push(stepOf(bar, s), 2, s === 14 ? 0.62 : 0.74, { offbeat: true }); // offbeat roll
  }
  for (let bar = 25; bar <= 31; bar++) for (const s of [0, 8]) push(stepOf(bar, s), 8, 0.62, { sub: true });
  for (const s of [0, 2, 4, 6, 8, 9, 10, 11]) push(stepOf(32, s), 1, 0.5 + s * 0.02);
  for (const bar of [...range(33, 48), ...range(73, 84), ...range(89, 91)]) {
    for (const s of [2, 6, 10, 14]) push(stepOf(bar, s), 2, 0.78, { offbeat: true });
    if (bar % 4 === 0) push(stepOf(bar, 15), 1, 0.66, { offbeat: true, octave: true });
  }
  for (let bar = 49; bar <= 62; bar++) {
    const groups = barSteps(bar) === 14 ? [[0, 4], [6, 2], [8, 2], [10, 2], [12, 2]] : [[0, 4], [6, 2], [8, 2]];
    for (const [s, l] of groups) push(stepOf(bar, s), l, s ? 0.72 : 0.84, { offbeat: s > 0 });
  }
  for (const s of [0, 4, 6, 8, 9, 10, 11, 12, 13]) push(stepOf(63, s), s < 8 ? 2 : 1, 0.7);
  push(stepOf(64), 6, 0.72);
  push(stepOf(65), 32, 0.36, { sub: true }); push(stepOf(69), 32, 0.36, { sub: true });             // NULL: a breath of sub
  for (let bar = 85; bar <= 88; bar++) for (const s of [2, 6, 10, 14]) push(stepOf(bar, s), 2, 0.8, { offbeat: true });
  push(stepOf(92), 12, 0.7, { sub: true });
  return out.sort((a, b) => a.pos - b.pos);
}

// ---------------------------------------------------------------------------------- ARPEGGIO (glass)
function arpPart() {
  const out = [];
  const bars = [...range(25, 32), ...range(41, 48), ...range(77, 84), ...range(85, 88)];
  for (const bar of bars) {
    const c = chordAt(stepOf(bar)); if (c.name === 'N') continue;
    const notes = CHORD_SET[c.name].arp, len = barSteps(bar);
    // up–down through the chord; in REMAINDER the pattern divides: 8ths → 16ths over the build
    const every = bar < 29 ? 2 : 1;
    for (let s = 0; s < len; s += every) {
      if (bar === 32 && s >= 12) break;
      const k = Math.floor(s / every), idx = k % 14 < 8 ? k % 14 : 14 - (k % 14);
      out.push({ pos: stepOf(bar, s), midi: notes[Math.min(7, idx)], vel: s % 4 === 0 ? 0.74 : 0.56, accent: s % 4 === 0 });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------- DRUMS
function drumPart() {
  const kick = [], snare = [], clap = [], hat = [], open = [], ride = [], crash = [], tom = [], glitch = [];
  const K = (bar, s, vel = 1, extra = {}) => kick.push({ pos: stepOf(bar, s), vel, ...extra });
  const S = (bar, s, vel = 0.9, extra = {}) => snare.push({ pos: stepOf(bar, s), vel, ...extra });
  const C = (bar, s, vel = 0.8) => clap.push({ pos: stepOf(bar, s), vel });
  const H = (bar, s, vel = 0.5) => hat.push({ pos: stepOf(bar, s), vel });
  const O = (bar, s, vel = 0.6) => open.push({ pos: stepOf(bar, s), vel });
  const fourFloor = bar => {
    for (const s of [0, 4, 8, 12]) K(bar, s, s ? 0.95 : 1);
    for (const s of [4, 12]) { S(bar, s, 0.9); C(bar, s, 0.8); }
    for (const s of [2, 6, 10, 14]) O(bar, s, 0.55);
    for (let s = 1; s < 16; s += 2) H(bar, s, 0.34);
  };
  const breakbeat = (bar, variant = 0) => {
    // a hardcore break: kick 0 / 10, snare 4 / 12, ghost notes on the "e" and "a" — two variants
    K(bar, 0, 1); K(bar, 10, 0.92); if (variant) K(bar, 2, 0.8); else K(bar, 7, 0.78);
    S(bar, 4, 0.95); S(bar, 12, 0.95);
    for (const g of (variant ? [7, 9, 14] : [6, 9, 15])) S(bar, g, 0.32, { ghost: true });
    for (let s = 0; s < 16; s += 2) H(bar, s, s % 4 ? 0.4 : 0.5);
    for (const s of [3, 11]) H(bar, s, 0.26);
  };
  // INIT: half-time pulse from bar 5 (kick on 1, snare on 3), a clock of hats
  for (let bar = 5; bar <= 8; bar++) {
    K(bar, 0, 0.7, { soft: true }); S(bar, 8, 0.55, { soft: true });
    for (let s = 0; s < 16; s += 4) H(bar, s + 2, 0.22);
  }
  for (const s of [8, 10, 12, 13, 14, 15]) S(8, s, 0.3 + s * 0.02, { roll: true });
  // QUOTIENT: kick alone (9–12), four-on-the-floor (13–16), then floor / break alternating (17–24)
  for (let bar = 9; bar <= 12; bar++) { for (const s of [0, 4, 8, 12]) K(bar, s, 0.95); for (const s of [2, 6, 10, 14]) H(bar, s, 0.4); }
  for (let bar = 13; bar <= 16; bar++) fourFloor(bar);
  for (let bar = 17; bar <= 24; bar++) (bar % 2 ? fourFloor : b => breakbeat(b, (b >> 1) % 2))(bar);
  // REMAINDER: half-time 25–28, then the roll divides 8ths → 16ths → 32nds (29–32)
  for (let bar = 25; bar <= 28; bar++) { K(bar, 0, 0.9); K(bar, 10, 0.75); S(bar, 8, 0.85); for (let s = 0; s < 16; s += 2) H(bar, s, 0.32); }
  for (let bar = 29; bar <= 30; bar++) { K(bar, 0, 0.9); for (let s = 0; s < 16; s += 2) S(bar, s, 0.45 + s * 0.012, { roll: true }); }
  for (let s = 0; s < 16; s++) S(31, s, 0.55 + s * 0.012, { roll: true });
  for (let s = 0; s < 12; s += 0.5) S(32, s, 0.68 + s * 0.015, { roll: true });
  // DIVIDE: floor 33–36 · break 37–40 · floor 41–44 · break 45–48 (fill in 48)
  for (let bar = 33; bar <= 48; bar++) {
    if (bar === 48) { breakbeat(bar, 1); for (const s of [12, 13, 14, 15]) tom.push({ pos: stepOf(bar, s), vel: 0.7 + (s - 12) * 0.08, tone: s - 12 }); continue; }
    ((bar - 33) % 8 < 4 ? fourFloor : b => breakbeat(b, b % 2))(bar);
  }
  // DIVISION: 7/8 = kick 0 & 10, snare 6, ghost 13 · 5/8 = kick 0, snare 6, ghost 9; ride on every eighth
  for (let bar = 49; bar <= 64; bar++) {
    const seven = barSteps(bar) === 14;
    if (bar <= 62) {
      K(bar, 0, 1); S(bar, 6, 0.95);
      if (seven) { K(bar, 10, 0.92); S(bar, 13, 0.34, { ghost: true }); } else S(bar, 9, 0.34, { ghost: true });
      if (bar >= 57) C(bar, 6, 0.7);
      for (let s = 0; s < barSteps(bar); s += 2) ride.push({ pos: stepOf(bar, s), vel: [0, 6, 10].includes(s) ? 0.55 : 0.36 });
    } else if (bar === 63) {
      // ratchet: kicks divide 1 → 2 → 4 → 8
      for (const s of [0, 4, 6, 8, 9, 10, 11, 12, 13]) K(bar, s, 0.8 + (s > 8 ? 0.1 : 0));
    } else for (const s of [0, 2, 4, 5, 6, 7]) S(bar, s, 0.6 + s * 0.04, { roll: true }); // bar 64: collapse
  }
  // NULL: no drums but one glitch tick per bar on the "and" of 4 (NULL is quiet; nothing to dodge)
  for (let bar = 66; bar <= 71; bar++) glitch.push({ pos: stepOf(bar, 14), vel: 0.4 });
  for (let s = 0; s < 16; s += s < 8 ? 2 : 1) S(72, s, 0.35 + s * 0.03, { roll: true });
  // ZERO: floor (73–76) · break (77–80) · floor+break alternating (81–84) · CLIMAX floor (85–88) · RETURN (89–91)
  for (let bar = 73; bar <= 91; bar++) {
    if (bar === 84) { breakbeat(bar, 0); for (let s = 8; s < 16; s++) S(bar, s, 0.6 + (s - 8) * 0.04, { roll: true }); continue; }
    if (bar >= 77 && bar <= 80) breakbeat(bar, bar % 2); else if (bar >= 81 && bar <= 83) (bar % 2 ? fourFloor : b => breakbeat(b, 1))(bar); else fourFloor(bar);
  }
  K(92, 0, 1); crash.push({ pos: stepOf(92), vel: 0.8 });
  for (const bar of [9, 13, 17, 21, 33, 37, 41, 45, 49, 57, 73, 77, 81, 85, 89]) crash.push({ pos: stepOf(bar), vel: bar === 85 || bar === 33 || bar === 73 ? 1 : 0.75 });
  const byPos = (a, b) => a.pos - b.pos;
  return { kick: kick.sort(byPos), snare: snare.sort(byPos), clap: clap.sort(byPos), hat: hat.sort(byPos), open: open.sort(byPos), ride: ride.sort(byPos), crash: crash.sort(byPos), tom: tom.sort(byPos), glitch: glitch.sort(byPos) };
}

// ---------------------------------------------------------------------------------- FX
function fxPart() {
  return {
    // recursive stutters: a slice of the music repeated 2×, 4×, 8× — division you can hear
    stutters: [
      { from: stepOf(2, 8), to: stepOf(3), depth: 3, target: 'bell' },
      { from: stepOf(24, 12), to: stepOf(25), depth: 3 },
      { from: stepOf(31, 12), to: stepOf(32), depth: 2 },
      { from: stepOf(32, 12), to: stepOf(33), depth: 4 },
      { from: stepOf(40, 12), to: stepOf(41), depth: 3 },
      { from: stepOf(48, 8), to: stepOf(49), depth: 4 },
      { from: stepOf(56, 6), to: stepOf(57), depth: 2 },
      { from: stepOf(80, 12), to: stepOf(81), depth: 3 },
      { from: stepOf(84, 12), to: stepOf(85), depth: 4 },
      { from: stepOf(92, 12), to: stepOf(93), depth: 3 },
    ],
    // tape stop + bit collapse: everything falls into a single sample at bar 65
    collapse: { from: stepOf(64, 6), to: stepOf(65) },
    gaps: [{ from: stepOf(32, 12), to: stepOf(33) }],       // the remainder before drop A is silence
    impacts: [9, 33, 41, 49, 73, 81, 85, 89].map(bar => ({ pos: stepOf(bar), size: bar === 85 || bar === 33 || bar === 73 ? 1.25 : 0.9 })),
    risers: [
      { from: stepOf(7), to: stepOf(9), amount: 0.6 },
      { from: stepOf(29), to: stepOf(32, 12), amount: 1 },
      { from: stepOf(45), to: stepOf(49), amount: 0.7 },
      { from: stepOf(71), to: stepOf(73), amount: 0.8 },
      { from: stepOf(83), to: stepOf(85), amount: 1.1 },
    ],
    reverse: [{ to: stepOf(33), len: 16 }, { to: stepOf(73), len: 16 }, { to: stepOf(85), len: 12 }],
    noise: [ // short band-limited noise bursts: the "remainder" glitches between phrases
      ...[18, 20, 22].map(bar => ({ pos: stepOf(bar, 14), len: 2 })),
      ...range(49, 62).map(bar => ({ pos: stepOf(bar, barSteps(bar) - 1), len: 1 })),
      ...[74, 76, 78, 80].map(bar => ({ pos: stepOf(bar, 15), len: 1 })),
    ],
    freeze: [{ from: stepOf(1, 8), to: stepOf(3), slice: 1 }],   // the D6 frozen into 1/8-length grains
  };
}

// ---------------------------------------------------------------------------------- AUTOMATION
export const AUTOMATION = {
  // master low-pass: INIT opens slowly, REMAINDER sweeps up, DIVISION shuts on the collapse
  masterLowpass: [[0, 1800], [stepOf(5), 2600], [stepOf(8, 8), 5200], [stepOf(9), 19000],
    [stepOf(25), 6000], [stepOf(32, 8), 18000], [stepOf(33), 19000], [stepOf(64), 19000], [stepOf(64, 6), 9000], [stepOf(65), 1200],
    [stepOf(66), 3800], [stepOf(71), 5000], [stepOf(72, 12), 16000], [stepOf(73), 19000], [STEPS, 19000]],
  leadCutoff: [[stepOf(17), 2200], [stepOf(25), 1800], [stepOf(32), 5200], [stepOf(33), 4200], [stepOf(49), 3600], [stepOf(73), 5200], [stepOf(85), 6400], [stepOf(93), 4000]],
  padLevel: [[0, 0], [stepOf(5), 0.6], [stepOf(9), 0.75], [stepOf(25), 0.9], [stepOf(33), 1], [stepOf(65), 0.55], [stepOf(73), 1], [stepOf(85), 1.15], [stepOf(93), 0.6], [STEPS, 0.3]],
  crush: [[0, 0], [stepOf(49), 0.15], [stepOf(63), 0.4], [stepOf(64, 6), 1], [stepOf(65), 0]],
};

export function sidechainKicks(drums) {
  return drums.kick.filter(h => !h.soft).map(h => h.pos);
}

let cache = null;
export function buildScore() {
  if (cache) return cache;
  const drums = drumPart();
  cache = {
    meta: { id: 'zero-division', title: 'ZERO DIVISION', bpm: BPM, key: KEY, bars: BARS, beats: BEATS, steps: STEPS, secPerStep: SEC_PER_STEP, meters: METERS },
    tempo: TEMPO,
    sections: SECTIONS,
    chords: CHORDS,
    melody: MELODY,
    counter: COUNTER,
    lastNote: LAST_NOTE,
    piano: pianoPart(),
    bell: bellPart(),
    pad: padPart(),
    stab: stabPart(),
    bass: bassPart(),
    arp: arpPart(),
    drums,
    fx: fxPart(),
    automation: AUTOMATION,
    sidechain: sidechainKicks(drums),
    motif: MOTIF,
  };
  return cache;
}
