// TRACK 02 — SYNAPTIC ERROR : composition score (single source of truth)
//
// Melodic Drum & Bass / Emotional Artcore · 155 BPM · 68 bars (105.29 s) · C# minor → D minor.
// Shared by tools/render-synaptic-error.mjs (synthesis), the charts and the tests, exactly like
// TRACK 01: every hazard cue and every PULSE SYNC note is checked against these notes.
//
// Units: 16th-note STEPS from song start (bar 1, beat 1 = step 0). 155 BPM → 1 step ≈ 96.8 ms.
//
// The motif. TRACK 01's signal S = F–A♭–C–(B♭), a minor triad climbing in 3+3+2 that never
// resolves. Here it is transposed to C#–E–G#–(F#) and *compressed*: in the hook it fires as a
// three-note 16th burst (diminution) that leaps an octave — the same signal, overloaded. In the
// BREAK it is stretched to half notes (augmentation). DROP B lifts everything a semitone
// (C#m → Dm) and adds a counter-melody against it. The outro restates S in D minor, unresolved,
// pointing at TRACK 03.

export const BPM = 155;
export const STEPS_PER_BAR = 16;
export const BEATS_PER_BAR = 4;
export const BARS = 68;
export const KEY = 'C# minor → D minor';
export const SEC_PER_STEP = 60 / BPM / 4;
export const MODULATION_BAR = 49;

export const SECTIONS = [
  { id: 'intro',  name: 'INTRO',   from: 1,  to: 8,  mood: 'piano states the compressed signal; filtered break wakes up' },
  { id: 'build',  name: 'BUILD',   from: 9,  to: 16, mood: 'reese bass, 16th arps, snare roll, pre-drop gap' },
  { id: 'drop-a', name: 'DROP A',  from: 17, to: 32, mood: 'two-step breakbeat, piano hook + supersaw, reese' },
  { id: 'switch', name: 'SWITCH',  from: 33, to: 40, mood: 'halftime: same tempo, drums at half speed, heavy reese' },
  { id: 'break',  name: 'BREAK',   from: 41, to: 48, mood: 'piano alone, motif stretched; pivot to D minor' },
  { id: 'drop-b', name: 'DROP B',  from: 49, to: 64, mood: '+1 semitone, counter-melody, highest density' },
  { id: 'outro',  name: 'OUTRO',   from: 65, to: 68, mood: 'overload, tape stop, the signal alone' },
];

export const stepOf = (bar, step = 0) => (bar - 1) * STEPS_PER_BAR + step;
export const sectionAtBar = bar => SECTIONS.find(s => bar >= s.from && bar <= s.to) || null;
const barOf = pos => Math.floor(pos / 16) + 1;

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteToMidi(name) {
  const m = /^([A-G])(b|#)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad note ${name}`);
  return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0);
}

// "C#5.0.3 E5.3.3.80" → [{pos,len,midi,vel}]
function phrase(bar, text, vel = 0.7) {
  return text.trim().split(/\s+/).map(tok => {
    const [n, s, l, v] = tok.split('.');
    return { pos: stepOf(bar, Number(s)), len: Number(l), midi: noteToMidi(n), vel: v ? Number(v) / 100 : vel };
  });
}
const shift = (notes, bars, semis = 0) => notes.map(n => ({ ...n, pos: n.pos + bars * 16, midi: n.midi + semis }));

// ---------------------------------------------------------------------------
// HARMONY
const N = noteToMidi;
const V = (...names) => names.map(N);
export const CHORD_SET = {
  // C# minor
  'C#m9':   { pad: V('C#3', 'E3', 'B3', 'D#4'),  sub: N('C#2'), arp: V('C#4', 'E4', 'G#4', 'B4', 'C#5', 'E5', 'G#5', 'B5') },
  'C#m':    { pad: V('C#3', 'G#3', 'C#4', 'E4'), sub: N('C#2'), arp: V('G#3', 'C#4', 'E4', 'G#4', 'C#5', 'E5', 'G#5', 'C#6') },
  'Amaj7':  { pad: V('A2', 'E3', 'G#3', 'C#4'),  sub: N('A1'),  arp: V('A3', 'C#4', 'E4', 'G#4', 'A4', 'C#5', 'E5', 'G#5') },
  'E':      { pad: V('E3', 'G#3', 'B3', 'E4'),   sub: N('E2'),  arp: V('B3', 'E4', 'G#4', 'B4', 'E5', 'G#5', 'B5', 'E6') },
  'E/G#':   { pad: V('G#2', 'E3', 'B3', 'E4'),   sub: N('G#1'), arp: V('B3', 'E4', 'G#4', 'B4', 'E5', 'G#5', 'B5', 'E6') },
  'Esus4':  { pad: V('E3', 'A3', 'B3', 'E4'),    sub: N('E2'),  arp: V('B3', 'E4', 'A4', 'B4', 'E5', 'A5', 'B5', 'E6') },
  'Bsus4':  { pad: V('B2', 'E3', 'F#3', 'B3'),   sub: N('B1'),  arp: V('B3', 'E4', 'F#4', 'B4', 'E5', 'F#5', 'B5', 'E6') },
  'B':      { pad: V('B2', 'D#3', 'F#3', 'B3'),  sub: N('B1'),  arp: V('B3', 'D#4', 'F#4', 'B4', 'D#5', 'F#5', 'B5', 'D#6') },
  'F#m7':   { pad: V('F#2', 'C#3', 'E3', 'A3'),  sub: N('F#1'), arp: V('C#4', 'E4', 'F#4', 'A4', 'C#5', 'E5', 'F#5', 'A5') },
  'G#sus4': { pad: V('G#2', 'C#3', 'D#3', 'G#3'), sub: N('G#1'), arp: V('G#3', 'C#4', 'D#4', 'G#4', 'C#5', 'D#5', 'G#5', 'C#6') },
  'G#7':    { pad: V('G#2', 'B#2', 'D#3', 'F#3'), sub: N('G#1'), arp: V('G#3', 'B#3', 'D#4', 'F#4', 'G#4', 'B#4', 'D#5', 'F#5') },
  'Asus4':  { pad: V('A2', 'D3', 'E3', 'A3'),    sub: N('A1'),  arp: V('A3', 'D4', 'E4', 'A4', 'D5', 'E5', 'A5', 'D6') },
  'A7':     { pad: V('A2', 'E3', 'G3', 'C#4'),   sub: N('A1'),  arp: V('A3', 'C#4', 'E4', 'G4', 'A4', 'C#5', 'E5', 'G5') },
  // D minor (DROP B, OUTRO)
  'Dm9':    { pad: V('D3', 'F3', 'C4', 'E4'),    sub: N('D2'),  arp: V('D4', 'F4', 'A4', 'C5', 'D5', 'F5', 'A5', 'C6') },
  'Bbmaj7': { pad: V('Bb2', 'F3', 'A3', 'D4'),   sub: N('Bb1'), arp: V('Bb3', 'D4', 'F4', 'A4', 'Bb4', 'D5', 'F5', 'A5') },
  'F':      { pad: V('F3', 'A3', 'C4', 'F4'),    sub: N('F1'),  arp: V('C4', 'F4', 'A4', 'C5', 'F5', 'A5', 'C6', 'F6') },
  'Csus4':  { pad: V('C3', 'F3', 'G3', 'C4'),    sub: N('C2'),  arp: V('C4', 'F4', 'G4', 'C5', 'F5', 'G5', 'C6', 'F6') },
  'C':      { pad: V('C3', 'E3', 'G3', 'C4'),    sub: N('C2'),  arp: V('C4', 'E4', 'G4', 'C5', 'E5', 'G5', 'C6', 'E6') },
  'Gm7':    { pad: V('G2', 'D3', 'F3', 'Bb3'),   sub: N('G1'),  arp: V('D4', 'F4', 'G4', 'Bb4', 'D5', 'F5', 'G5', 'Bb5') },
};

const LOOP = [[0, 'C#m9'], [1, 'Amaj7'], [2, 'E'], [3, ['Bsus4', 'B']], [4, 'C#m9'], [5, 'Amaj7'], [6, 'F#m7'], [7, ['G#sus4', 'G#7']]];
const LOOP_B = [[0, 'Dm9'], [1, 'Bbmaj7'], [2, 'F'], [3, ['Csus4', 'C']], [4, 'Dm9'], [5, 'Bbmaj7'], [6, 'Gm7'], [7, ['Asus4', 'A7']]];
const at = (start, loop) => loop.map(([i, c]) => [start + i, c]);
const PROGRESSION = [
  [1, 'C#m9'], [2, 'Amaj7'], [3, 'E/G#'], [4, ['Bsus4', 'B']], [5, 'C#m9'], [6, 'Amaj7'], [7, 'F#m7'], [8, ['G#sus4', 'G#7']],
  [9, 'C#m9'], [10, 'Amaj7'], [11, 'E'], [12, 'B'], [13, 'C#m9'], [14, 'Amaj7'], [15, 'F#m7'], [16, ['G#sus4', 'G#7']],
  ...at(17, LOOP), ...at(25, LOOP),
  [33, 'C#m'], [34, 'C#m'], [35, 'Amaj7'], [36, 'Amaj7'], [37, 'F#m7'], [38, 'F#m7'], [39, 'G#sus4'], [40, 'G#7'],
  // BREAK: A (VI of C#m) is re-heard as V of D minor — the pivot of the modulation
  [41, 'Amaj7'], [42, 'E/G#'], [43, 'F#m7'], [44, 'C#m9'], [45, 'Amaj7'], [46, 'F#m7'], [47, ['Esus4', 'E']], [48, ['Asus4', 'A7']],
  ...at(49, LOOP_B), ...at(57, LOOP_B),
  [65, 'Dm9'], [66, 'Bbmaj7'], [67, 'Dm9'], [68, 'Dm9'],
];

export const CHORDS = PROGRESSION.flatMap(([bar, c]) => Array.isArray(c)
  ? [{ pos: stepOf(bar, 0), len: 8, name: c[0] }, { pos: stepOf(bar, 8), len: 8, name: c[1] }]
  : [{ pos: stepOf(bar, 0), len: 16, name: c }]);
export const chordAt = pos => CHORDS.find(c => pos >= c.pos && pos < c.pos + c.len) || CHORDS[CHORDS.length - 1];

// ---------------------------------------------------------------------------
// MELODY (piano; the supersaw doubles it an octave below in the drops)

// INTRO 1–8: S at its TRACK 01 speed, then the first compressed bursts
const INTRO_MELODY = [
  phrase(1, 'C#5.0.3.50 E5.3.3.46 G#5.6.2.54 F#5.8.8.48'),
  phrase(2, 'E5.0.6.50 C#5.6.2.42 B4.8.8.46'),
  phrase(3, 'G#4.0.3.48 B4.3.3.48 E5.6.2.54 D#5.8.6.50 E5.14.2.42'),
  phrase(4, 'F#5.0.6.52 E5.6.2.44 D#5.8.8.48'),
  phrase(5, 'C#5.0.1.52 E5.1.1.50 G#5.2.2.58 F#5.4.4.52 E5.8.2.50 G#5.10.2.54 B5.12.4.58'),
  phrase(6, 'C#6.0.6.60 B5.6.2.52 G#5.8.4.56 E5.12.4.52'),
  phrase(7, 'A5.0.3.58 G#5.3.3.56 F#5.6.2.60 E5.8.4.56 C#5.12.4.54'),
  phrase(8, 'D#5.0.4.60 C#5.4.4.56 B#4.8.4.62 G#4.12.4.58'),
].flat();

// BUILD 9–16: S sequenced, then fired as 16th bursts; G#7 pickup into the drop
const BUILD_MELODY = [
  phrase(9, 'C#5.0.3.60 E5.3.3.58 G#5.6.10.64'),
  phrase(10, 'C#5.0.3.60 E5.3.3.58 A5.6.10.64'),
  phrase(11, 'B4.0.3.62 E5.3.3.60 G#5.6.2.66 B5.8.8.64'),
  phrase(12, 'D#5.0.3.64 F#5.3.3.62 B5.6.2.68 C#6.8.4.64 D#6.12.4.66'),
  phrase(13, 'C#5.0.1.66 E5.1.1.66 G#5.2.1.70 C#6.3.3.72 B5.6.2.66 G#5.8.4.68 E5.12.4.66'),
  phrase(14, 'C#5.0.1.68 E5.1.1.68 A5.2.1.72 C#6.3.3.74 E6.6.2.70 C#6.8.4.70 B5.12.4.68'),
  phrase(15, 'C#5.0.1.70 F#5.1.1.70 A5.2.1.74 C#6.3.3.76 E6.6.2.72 F#6.8.4.74 E6.12.4.72'),
  phrase(16, 'D#6.0.4.74 C#6.4.4.70 G#4.10.1.66 B#4.11.1.70 D#5.12.1.74 F#5.13.1.80'),
].flat();

// HOOK A (bars 17–24): the compressed signal (16th burst) leaps an octave and falls back
const HOOK_A = bar => [
  phrase(bar,     'C#5.0.1.84 E5.1.1.82 G#5.2.1.86 C#6.3.3.90 B5.6.2.82 G#5.8.3.84 E5.11.3.80 F#5.14.2.82'),
  phrase(bar + 1, 'G#5.0.6.86 A5.6.2.80 B5.8.3.84 C#6.11.3.82 E6.14.2.86'),
  phrase(bar + 2, 'D#6.0.3.88 E6.3.3.86 B5.6.2.82 G#5.8.6.84 F#5.14.2.80'),
  phrase(bar + 3, 'E5.0.6.84 F#5.6.2.78 D#5.8.8.82'),
  phrase(bar + 4, 'C#5.0.1.86 E5.1.1.84 G#5.2.1.88 C#6.3.3.92 D#6.6.2.86 E6.8.3.88 D#6.11.3.84 C#6.14.2.86'),
  phrase(bar + 5, 'B5.0.6.88 C#6.6.2.82 E6.8.6.88 G#6.14.2.90'),
  phrase(bar + 6, 'A6.0.3.92 G#6.3.3.88 F#6.6.2.86 E6.8.3.88 C#6.11.3.84 A5.14.2.82'),
  phrase(bar + 7, 'C#6.0.4.86 D#6.4.4.84 B#5.8.3.88 G#5.11.3.86 B#5.14.2.88'), // sus4 → 3rd on the chord change
].flat();

// HOOK A' (bars 25–32): same opening, reaches higher, cadence opens into the halftime
const HOOK_A2 = bar => [
  phrase(bar,     'C#5.0.1.86 E5.1.1.84 G#5.2.1.88 C#6.3.3.92 B5.6.2.84 G#5.8.3.86 E5.11.3.82 F#5.14.2.84'),
  phrase(bar + 1, 'G#5.0.6.88 A5.6.2.82 B5.8.3.86 C#6.11.3.84 E6.14.2.88'),
  phrase(bar + 2, 'G#6.0.3.92 E6.3.3.88 B5.6.2.84 E6.8.3.88 G#6.11.3.90 B6.14.2.94'),
  phrase(bar + 3, 'A6.0.6.94 G#6.6.2.88 F#6.8.8.90'),
  phrase(bar + 4, 'E6.0.3.90 D#6.3.3.86 C#6.6.2.88 G#5.8.8.86'),
  phrase(bar + 5, 'A5.0.3.86 B5.3.3.84 C#6.6.2.88 E6.8.8.90'),
  phrase(bar + 6, 'F#6.0.3.92 E6.3.3.88 C#6.6.2.86 A5.8.3.86 B5.11.3.84 C#6.14.2.88'),
  phrase(bar + 7, 'C#6.0.6.90 B#5.6.2.86 G#5.8.4.88'),
].flat();

// SWITCH 33–40: halftime call — S in long notes over the heavy half-speed groove
const SWITCH_MELODY = [
  phrase(33, 'G#5.0.3.82 C#6.3.3.84 E6.6.10.86'),
  phrase(34, 'D#6.0.3.82 C#6.3.3.80 B5.6.10.82'),
  phrase(35, 'C#6.0.3.84 E6.3.3.86 A6.6.10.88'),
  phrase(36, 'G#6.0.6.86 E6.6.2.82 C#6.8.8.84'),
  phrase(37, 'A5.0.3.84 C#6.3.3.86 F#6.6.10.88'),
  phrase(38, 'E6.0.3.84 C#6.3.3.82 A5.6.10.84'),
  phrase(39, 'G#5.0.3.86 C#6.3.3.88 D#6.6.10.90'),
  phrase(40, 'B#5.0.6.90 D#6.6.2.88 F#6.8.4.92'),
].flat();

// BREAK 41–48: S stretched to half notes (augmentation); bar 48 turns toward D minor
const BREAK_MELODY = [
  phrase(41, 'C#5.0.8.52 E5.8.8.50'),
  phrase(42, 'G#5.0.8.56 F#5.8.8.50'),
  phrase(43, 'A5.0.6.56 G#5.6.2.50 F#5.8.4.52 E5.12.4.50'),
  phrase(44, 'G#5.0.12.58 D#5.12.4.50'),
  phrase(45, 'C#6.0.8.60 E6.8.8.58'),
  phrase(46, 'G#6.0.6.62 F#6.6.2.56 E6.8.8.60'),
  phrase(47, 'A5.0.8.62 G#5.8.8.64'),
  phrase(48, 'D6.0.6.66 C#6.6.2.62 A5.8.2.66 C#6.10.2.70 E6.12.2.76'),
].flat();

// DROP B 49–64: the hook a semitone higher (C#m → Dm)
const DROP_B_MELODY = [...shift(HOOK_A(17), 32, 1), ...shift(HOOK_A2(25), 32, 1)];

// OUTRO 65–68: overload, tape stop (bar 66), then S alone in D minor, unresolved
const OUTRO_MELODY = [
  phrase(65, 'D5.0.3.80 F5.3.3.76 A5.6.2.82 G5.8.8.78'),
  phrase(67, 'A4.0.3.56 D5.3.3.54 F5.6.2.58 E5.8.8.54'),
  phrase(68, 'D5.0.16.60'),
].flat();

export const MELODY = [...INTRO_MELODY, ...BUILD_MELODY, ...HOOK_A(17), ...HOOK_A2(25), ...SWITCH_MELODY, ...BREAK_MELODY, ...DROP_B_MELODY, ...OUTRO_MELODY]
  .sort((a, b) => a.pos - b.pos);
export const LAST_NOTE = OUTRO_MELODY[OUTRO_MELODY.length - 1];

// The motif occurrences (for docs/tests): S as written and as transformed
export const MOTIF = {
  original: { bar: 1, notes: ['C#5', 'E5', 'G#5', 'F#5'], rhythm: '3+3+2' },
  compressed: { bars: [5, 13, 17, 21, 25, 49, 53, 57], rhythm: '16th burst + octave leap' }, // 14–15: the burst bent to Amaj7 / F#m7
  augmented: { bars: [41, 42], rhythm: 'half notes' },
  dMinor: { bars: [65, 67], notes: ['D5', 'F5', 'A5', 'G5'] },
};

// COUNTER-MELODY (DROP B): long tones moving against the hook (second supersaw, darker)
const COUNTER_LINE = [
  'A4.0.8 C5.8.8', 'D5.0.8 F5.8.8', 'C5.0.8 A4.8.8', 'F4.0.8 E4.8.8',
  'A4.0.8 E5.8.8', 'F5.0.8 D5.8.8', 'Bb4.0.8 D5.8.8', 'D5.0.8 C#5.8.8',
];
export const COUNTER = [
  ...COUNTER_LINE.flatMap((t, i) => phrase(49 + i, t, 0.62)),
  ...COUNTER_LINE.flatMap((t, i) => phrase(57 + i, t, 0.7)).map(n => ({ ...n, midi: n.midi + 12 })),
];

// ---------------------------------------------------------------------------
// INSTRUMENT PARTS
const inBars = (n, a, b) => n.pos >= stepOf(a) && n.pos < stepOf(b + 1);
const isDrop = bar => (bar >= 17 && bar <= 32) || (bar >= 49 && bar <= 64);

function pianoPart() {
  const out = MELODY.map(n => ({ ...n, len: n.len + 2, hand: 'R' }));
  for (const c of CHORDS) {
    const bar = barOf(c.pos), ch = CHORD_SET[c.name];
    const root = ch.sub + 12 + (ch.sub + 12 < 36 ? 12 : 0);
    if (bar === 66) continue; // tape stop
    if (bar <= 8 || (bar >= 41 && bar <= 48) || bar >= 67) {
      // open voicing, chord re-struck on beat 3 (intro / break / coda)
      out.push({ pos: c.pos, len: c.len, midi: root, vel: 0.34, hand: 'L' });
      out.push({ pos: c.pos, len: c.len, midi: root + 7, vel: 0.26, hand: 'L' });
      const upper = ch.pad.slice(1).map(m => m + (m < 55 ? 12 : 0));
      if (c.len === 16) upper.forEach((m, k) => out.push({ pos: c.pos + 8, len: 8, midi: m, vel: 0.22, hand: 'L', rollMs: k * 9 }));
      if (bar >= 45 && bar <= 48) for (let s = 0; s < c.len; s += 4) out.push({ pos: c.pos + s, len: 5, midi: upper[(s / 4) % upper.length], vel: 0.2, hand: 'L' });
    } else if (bar >= 9 && bar <= 16) {
      out.push({ pos: c.pos, len: c.len, midi: root, vel: 0.32, hand: 'L' });
      ch.pad.slice(1).forEach((m, k) => out.push({ pos: c.pos, len: 6, midi: m + 12, vel: 0.22, hand: 'L', rollMs: 5 + k * 6 }));
    } else if (isDrop(bar) || bar === 65) {
      // stabs on the two-step: chord on 1 and on the "and" of 3 (with the kick)
      for (const s of c.len === 16 ? [0, 10] : [0]) ch.pad.slice(1).forEach(m => out.push({ pos: c.pos + s, len: 3, midi: m + 12, vel: 0.2, hand: 'L' }));
    } else if (bar >= 33 && bar <= 40) {
      ch.pad.forEach(m => out.push({ pos: c.pos, len: c.len, midi: m + 12, vel: 0.16, hand: 'L' }));
    }
  }
  // final chord under the last note
  ['D2', 'A2', 'D3', 'F4', 'A4', 'E5'].forEach((nm, i) => out.push({ pos: stepOf(68), len: 20, midi: N(nm), vel: 0.5, hand: 'L', rollMs: i * 14 }));
  return out.sort((a, b) => a.pos - b.pos || a.midi - b.midi);
}

function leadPart() {
  const out = [];
  for (const n of MELODY) {
    const bar = barOf(n.pos);
    if (isDrop(bar) || (bar >= 33 && bar <= 40)) out.push({ pos: n.pos, len: n.len, midi: n.midi - 12, vel: n.vel * (bar >= 33 && bar <= 40 ? 0.8 : 1), voice: 'main' });
  }
  for (const n of COUNTER) out.push({ ...n, voice: 'counter' });
  return out;
}

function padPart() {
  return CHORDS.filter(c => barOf(c.pos) !== 66).map(c => ({ pos: c.pos, len: c.len, name: c.name, notes: CHORD_SET[c.name].pad }));
}

// Sub + reese follow the same note list; reese only where the groove is
function bassPart() {
  const out = [];
  const add = (pos, len, midi, vel = 0.9, reese = true) => out.push({ pos, len, midi, vel, reese });
  for (const c of CHORDS) {
    const bar = barOf(c.pos), r = CHORD_SET[c.name].sub;
    if (bar <= 4 || bar === 66 || bar >= 67) continue;
    if (bar <= 8) { add(c.pos, c.len, r, 0.6, false); continue; }
    if (bar <= 12) { add(c.pos, c.len, r, 0.7, bar >= 11); continue; }
    if (bar <= 15) { add(c.pos, 10, r, 0.82); add(c.pos + 10, 6, r, 0.8); continue; }
    if (bar === 16) { // octave pulses, then the gap
      for (let s = 0; s < 12; s += 2) if (s >= (c.pos % 16) && s < (c.pos % 16) + c.len) add(stepOf(16, s), 2, r + (s % 4 ? 12 : 0), 0.8);
      continue;
    }
    if (isDrop(bar)) {
      if (c.len === 8) { add(c.pos, 6, r, 0.9); add(c.pos + 6, 2, r + 12, 0.78); continue; }
      add(c.pos, 10, r, 0.92); add(c.pos + 10, 4, r, 0.86);
      add(c.pos + 14, 2, r + (bar % 2 ? 12 : 7), 0.8);
      continue;
    }
    if (bar >= 33 && bar <= 40) { add(c.pos, 11, r, 0.95); add(c.pos + 11, 5, r + (bar % 2 ? 0 : 12), 0.85); continue; }
    if (bar >= 41 && bar <= 44) continue;   // piano alone
    if (bar <= 46) { add(c.pos, c.len, r, 0.55, false); continue; }
    if (bar <= 48) { add(c.pos, c.len, r, 0.75, false); continue; }
    if (bar === 65) add(c.pos, 24, r, 1.0);
  }
  return out.sort((a, b) => a.pos - b.pos);
}

// Arpeggio (pluck) — the SIGNAL CHAIN source
const ARP_UPDOWN = [0, 2, 4, 6, 7, 6, 4, 2, 1, 3, 5, 7, 6, 4, 3, 1];
const ARP_THREES = [0, 2, 4, 1, 3, 5, 2, 4, 6, 3, 5, 7, 4, 6, 5, 3];
const ACCENT_332 = new Set([0, 3, 6, 8, 11, 14]);
export const ARP_BARS = [...range(9, 16), ...range(25, 32), ...range(45, 48), ...range(49, 64), 65];
function range(a, b) { return Array.from({ length: b - a + 1 }, (_, i) => a + i); }
function arpPart() {
  const out = [];
  for (const bar of ARP_BARS) {
    const dense = bar >= 49 && bar <= 64, soft = bar >= 45 && bar <= 48;
    for (let s = 0; s < 16; s++) {
      if (bar === 16 && s >= 14) continue;
      if (bar === 48 && s >= 12) continue;
      if (soft && s % 2) continue;
      if (bar === 65 && s % 2) continue;
      const pos = stepOf(bar, s), tones = CHORD_SET[chordAt(pos).name].arp;
      const pat = dense ? ARP_THREES : ARP_UPDOWN, accent = ACCENT_332.has(s);
      let vel = accent ? 0.78 : 0.5;
      if (bar <= 12) vel *= 0.5 + (bar - 9) * 0.1;
      if (soft) vel *= 0.55;
      if (bar === 65) vel *= 0.5;
      out.push({ pos, len: 1, midi: tones[pat[s]], vel, accent });
    }
  }
  return out;
}

// Drums — an original two-step break (no sampled breaks; every hit is synthesised)
function drumPart() {
  const kick = [], snare = [], clap = [], hat = [], open = [], crash = [], tom = [], rim = [], click = [], ride = [];
  const hit = (arr, bar, step, vel = 1, extra = {}) => arr.push({ pos: stepOf(bar, step), vel, ...extra });
  const twoStep = (bar, { dense = false, filtered = false } = {}) => {
    const g = filtered ? 0.8 : 1;
    hit(kick, bar, 0, 1 * g); hit(kick, bar, 10, 0.9 * g);
    if (dense && bar % 2 === 0) hit(kick, bar, 13, 0.7 * g);
    hit(snare, bar, 4, 0.95 * g); hit(snare, bar, 12, 0.98 * g);
    if (!filtered) { hit(clap, bar, 4, 0.55); hit(clap, bar, 12, 0.6); }
    for (const s of dense ? [7, 9, 15] : [7, 14]) hit(snare, bar, s, 0.24 * g, { ghost: true });
    for (let s = 0; s < 16; s++) {
      if (s === 2 || s === 10) { hit(open, bar, s, 0.38 * g); continue; }
      hit(hat, bar, s, (s % 4 === 0 ? 0.42 : s % 2 ? 0.2 : 0.3) * g);
    }
  };
  const fill = bar => { // toms + snare 16ths in the last beat; the groove's beat-4 hits make room
    for (const arr of [kick, snare, clap, hat, open]) {
      for (let i = arr.length - 1; i >= 0; i--) if (arr[i].pos >= stepOf(bar, 12) && arr[i].pos < stepOf(bar + 1)) arr.splice(i, 1);
    }
    for (const [s, t] of [[12, 0], [13, 1], [14, 2], [15, 3]]) hit(tom, bar, s, 0.8, { tone: t });
    for (const s of [12, 13, 14, 15]) hit(snare, bar, s, 0.5 + (s - 12) * 0.1, { roll: true });
  };

  // INTRO: neural clicks in the motif rhythm (1–4), filtered break (5–8)
  for (let bar = 1; bar <= 4; bar++) for (const s of [0, 3, 6]) hit(click, bar, s, 0.26 + bar * 0.03);
  for (let bar = 5; bar <= 8; bar++) twoStep(bar, { filtered: true });
  // BUILD
  for (let bar = 9; bar <= 14; bar++) twoStep(bar, { dense: bar >= 13 });
  for (let s = 0; s < 16; s += 2) hit(snare, 15, s, 0.34 + s * 0.022, { roll: true });
  for (const s of [0, 4, 8, 12]) hit(kick, 15, s, 0.9);
  for (let s = 0; s < 12; s++) hit(snare, 16, s, 0.55 + s * 0.03, { roll: true });
  for (const s of [12, 12.5, 13, 13.5]) hit(snare, 16, s, 0.95, { roll: true });
  for (const s of [0, 4, 8]) hit(kick, 16, s, 0.92);
  for (let bar = 15; bar <= 16; bar++) for (let s = 0; s < 16; s += 2) if (!(bar === 16 && s >= 14)) hit(hat, bar, s, 0.32);
  hit(crash, 9, 0, 0.5);
  // DROP A
  for (let bar = 17; bar <= 32; bar++) {
    twoStep(bar, { dense: bar >= 25 });
    if (bar % 2 === 1) for (const s of [0, 4, 8, 12]) hit(ride, bar, s, 0.26);
  }
  for (const b of [24, 32]) fill(b);
  for (const b of [17, 21, 25, 29]) hit(crash, b, 0, b === 17 ? 1 : 0.75);
  // SWITCH: halftime — kick on 1 (and the "a" of 3), snare + clap on 3
  for (let bar = 33; bar <= 40; bar++) {
    hit(kick, bar, 0, 1); hit(kick, bar, 11, 0.85);
    if (bar % 2 === 0) hit(kick, bar, 14, 0.7);
    hit(snare, bar, 8, 1); hit(clap, bar, 8, 0.8);
    hit(snare, bar, 15, 0.22, { ghost: true });
    for (let s = 0; s < 16; s += 2) (s === 6 || s === 14 ? open : hat).push({ pos: stepOf(bar, s), vel: s === 6 || s === 14 ? 0.36 : 0.3 });
  }
  hit(crash, 33, 0, 1); hit(crash, 37, 0, 0.7);
  // BREAK: almost nothing, then the build back
  for (const bar of [45, 46]) { hit(kick, bar, 0, 0.5); hit(rim, bar, 12, 0.3); }
  for (const s of [0, 4, 8, 12]) hit(kick, 47, s, 0.78);
  for (let s = 0; s < 16; s += 2) hit(snare, 47, s, 0.3 + s * 0.022, { roll: true });
  for (let s = 0; s < 12; s++) hit(snare, 48, s, 0.52 + s * 0.035, { roll: true });
  for (const s of [0, 4, 8]) hit(kick, 48, s, 0.88);
  for (let bar = 47; bar <= 48; bar++) for (let s = 0; s < 16; s += 2) if (!(bar === 48 && s >= 12)) hit(hat, bar, s, 0.3);
  hit(crash, 41, 0, 0.45);
  // DROP B
  for (let bar = 49; bar <= 64; bar++) {
    twoStep(bar, { dense: true });
    for (const s of [0, 4, 8, 12]) hit(ride, bar, s, 0.28);
  }
  for (const b of [56, 64]) fill(b);
  for (const b of [49, 53, 57, 61]) hit(crash, b, 0, b === 49 ? 1 : 0.75);
  // OUTRO
  hit(kick, 65, 0, 1); hit(crash, 65, 0, 1); hit(snare, 65, 4, 0.9); hit(kick, 65, 10, 0.85); hit(snare, 65, 12, 0.9);
  for (let s = 0; s < 16; s++) hit(hat, 65, s, s % 2 ? 0.2 : 0.34);
  for (const k of [kick, snare, clap, hat, open, crash, tom, rim, click, ride]) k.sort((a, b) => a.pos - b.pos);
  return { kick, snare, clap, hat, open, crash, tom, rim, click, ride };
}

function fxPart() {
  return {
    risers: [
      { from: stepOf(15), to: stepOf(16, 14), kind: 'noise+saw' },
      { from: stepOf(47), to: stepOf(48, 12), kind: 'noise+saw' },
      { from: stepOf(31), to: stepOf(33), kind: 'noise', amount: 0.5 },
      { from: stepOf(63), to: stepOf(65), kind: 'noise', amount: 0.6 },
    ],
    reverse: [{ to: stepOf(17), len: 2 }, { to: stepOf(33), len: 2 }, { to: stepOf(49), len: 3 }, { to: stepOf(65), len: 2 }, { to: stepOf(9), len: 8, soft: true }],
    impacts: [
      { pos: stepOf(17), size: 1.0 }, { pos: stepOf(33), size: 0.85 }, { pos: stepOf(41), size: 0.4 },
      { pos: stepOf(49), size: 1.1 }, { pos: stepOf(57), size: 0.6 }, { pos: stepOf(65), size: 1.15 },
    ],
    stutters: [
      { from: stepOf(24, 12), to: stepOf(25), slices: [1, 1, 0.5, 0.5, 0.5, 0.5] },
      { from: stepOf(32, 12), to: stepOf(33), slices: [1, 0.5, 0.5, 0.5, 0.5, 0.25, 0.25, 0.25, 0.25], crush: true },
      { from: stepOf(40, 12), to: stepOf(41), slices: [1, 1, 0.5, 0.5, 0.25, 0.25, 0.25, 0.25], pitchDrop: true },
      { from: stepOf(56, 12), to: stepOf(57), slices: [1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5] },
    ],
    // the overload: the whole mix slows to a stop across bar 66, then silence until the coda
    tapeStop: { from: stepOf(66), to: stepOf(66, 12), silentUntil: stepOf(67) },
    // synapse blips (deterministic positions)
    blips: [
      [18, 7], [18, 15], [20, 11], [22, 5], [22, 15], [26, 9], [27, 13], [30, 7], [31, 11],
      [50, 7], [50, 15], [52, 11], [54, 5], [55, 13], [58, 9], [59, 15], [62, 7], [63, 11],
    ].map(([b, s], i) => ({ pos: stepOf(b, s), midi: [N('C#7'), N('G#7'), N('E7'), N('B6'), N('F#7')][i % 5] + (b >= 49 ? 1 : 0), vel: 0.12 })),
    glitchHits: [stepOf(20, 12), stepOf(28, 12), stepOf(36, 8), stepOf(38, 8), stepOf(52, 12), stepOf(60, 12)],
    static: [
      [0, 0.0], [stepOf(1, 2), 0.016], [stepOf(4), 0.012], [stepOf(6), 0.004], [stepOf(8), 0.0],
      [stepOf(41), 0.0], [stepOf(41, 4), 0.01], [stepOf(46), 0.008], [stepOf(48), 0.0],
      [stepOf(66, 10), 0.0], [stepOf(66, 12), 0.03], [stepOf(67), 0.0],
    ],
    finalClick: stepOf(69, 0),
  };
}

export const AUTOMATION = {
  padCutoff: [[0, 700], [stepOf(8), 1600], [stepOf(9), 1100], [stepOf(16, 14), 3800], [stepOf(17), 4200], [stepOf(32, 16), 4400],
    [stepOf(33), 2400], [stepOf(41), 1500], [stepOf(48, 12), 4600], [stepOf(49), 5200], [stepOf(65), 5200], [stepOf(68), 900], [stepOf(70), 500]],
  padLevel: [[0, 0.55], [stepOf(8), 0.75], [stepOf(16), 0.85], [stepOf(17), 1.0], [stepOf(32, 15), 1.0], [stepOf(33), 0.8], [stepOf(41), 0.6],
    [stepOf(48, 15), 0.85], [stepOf(49), 1.0], [stepOf(65), 1.0], [stepOf(68), 0.6], [stepOf(70), 0.0]],
  arpCutoff: [[stepOf(9), 650], [stepOf(16, 14), 5200], [stepOf(25), 3600], [stepOf(32, 16), 4800], [stepOf(45), 1800], [stepOf(49), 4200], [stepOf(64, 16), 6200], [stepOf(66), 1200]],
  // the drums are heard through a closing/opening lowpass in the intro (filtered break)
  drumLowpass: [[stepOf(5), 420], [stepOf(8), 1400], [stepOf(8, 15), 2600], [stepOf(9), 18000]],
  // the reese filter "breathes": slow in the drops, a wobble in the halftime switch
  reeseCutoff: { drop: [380, 1500], switch: [240, 1800], wobbleSteps: 6 },
};

/** Kick positions used for sidechain ducking (where the groove is present). */
export function sidechainKicks(drums) {
  return drums.kick.filter(k => k.pos >= stepOf(9) && k.pos < stepOf(66)).map(k => k.pos);
}

let cache = null;
export function buildScore() {
  if (cache) return cache;
  const drums = drumPart();
  cache = {
    meta: { id: 'synaptic-error', title: 'SYNAPTIC ERROR', bpm: BPM, key: KEY, bars: BARS, stepsPerBar: STEPS_PER_BAR, secPerStep: SEC_PER_STEP, modulationBar: MODULATION_BAR },
    sections: SECTIONS,
    chords: CHORDS,
    melody: MELODY,
    counter: COUNTER,
    lastNote: LAST_NOTE,
    piano: pianoPart(),
    lead: leadPart(),
    pad: padPart(),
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
