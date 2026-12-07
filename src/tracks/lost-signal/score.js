// TRACK 01 — LOST SIGNAL : composition score (single source of truth)
//
// This module is shared by
//   - tools/render-track.mjs   (offline synthesis → assets/audio/lost-signal.mp3)
//   - src/tracks/lost-signal/chart.js + tests (chart cues are checked against these notes)
//   - preview.html (section display, note density lanes)
//
// Units: every position is in 16th-note STEPS from song start (bar 1, beat 1 = step 0).
// A bar has 16 steps. 130 BPM → 1 step = 60/130/4 s ≈ 0.11538 s.
// Notes are authored as  "NOTE.step.len[.vel]"  tokens per bar, e.g. "Ab5.3.3".

export const BPM = 130;
export const STEPS_PER_BAR = 16;
export const BEATS_PER_BAR = 4;
export const BARS = 48;
export const KEY = 'F minor';
export const SEC_PER_STEP = 60 / BPM / 4;

export const SECTIONS = [
  { id: 'intro',     name: 'INTRO',       from: 1,  to: 8,  mood: 'piano + ambient, signal searching' },
  { id: 'build',     name: 'BUILD',       from: 9,  to: 16, mood: 'arpeggio and drums enter' },
  { id: 'drop',      name: 'DROP',        from: 17, to: 28, mood: 'main hook, sub bass, breakbeat' },
  { id: 'breakdown', name: 'BREAKDOWN',   from: 29, to: 36, mood: 'piano variation, density drop' },
  { id: 'final',     name: 'FINAL DROP',  from: 37, to: 44, mood: 'climax, harmonised lead, polyrhythm' },
  { id: 'outro',     name: 'OUTRO',       from: 45, to: 48, mood: 'motif loses notes, signal fades' },
];

export const stepOf = (bar, step = 0) => (bar - 1) * STEPS_PER_BAR + step;
export const sectionAtBar = bar => SECTIONS.find(s => bar >= s.from && bar <= s.to) || null;

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteToMidi(name) {
  const m = /^([A-G])(b|#)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad note ${name}`);
  return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0);
}

// "F5.0.3 Ab5.3.3 C6.6.2" → [{pos,len,midi,vel}]
function phrase(bar, text, vel = 0.7) {
  return text.trim().split(/\s+/).map(tok => {
    const [n, s, l, v] = tok.split('.');
    return { pos: stepOf(bar, Number(s)), len: Number(l), midi: noteToMidi(n), vel: v ? Number(v) / 100 : vel };
  });
}

// ---------------------------------------------------------------------------
// HARMONY — one entry per chord span. pad = voicing (MIDI), sub = sub-bass root,
// arp = ascending chord tones used by the arpeggiator (8 tones, ~2 octaves).
const N = noteToMidi;
const V = (...names) => names.map(N);
export const CHORD_SET = {
  'Fm9':     { pad: V('F3', 'Ab3', 'C4', 'G4'),        sub: N('F1'),  arp: V('F4', 'G4', 'Ab4', 'C5', 'F5', 'G5', 'Ab5', 'C6') },
  'Fm':      { pad: V('F3', 'Ab3', 'C4', 'F4'),        sub: N('F1'),  arp: V('C4', 'F4', 'Ab4', 'C5', 'F5', 'Ab5', 'C6', 'F6') },
  'Dbmaj7':  { pad: V('Db3', 'Ab3', 'C4', 'F4'),       sub: N('Db2'), arp: V('Db4', 'F4', 'Ab4', 'C5', 'Db5', 'F5', 'Ab5', 'C6') },
  'Ab/C':    { pad: V('Eb3', 'Ab3', 'C4', 'Eb4'),      sub: N('C2'),  arp: V('C4', 'Eb4', 'Ab4', 'C5', 'Eb5', 'Ab5', 'C6', 'Eb6') },
  'Ebsus4':  { pad: V('Eb3', 'Ab3', 'Bb3', 'Eb4'),     sub: N('Eb2'), arp: V('Eb4', 'Ab4', 'Bb4', 'Eb5', 'Ab5', 'Bb5', 'Eb6', 'Ab6') },
  'Eb':      { pad: V('Eb3', 'Bb3', 'F4', 'G4'),       sub: N('Eb2'), arp: V('Eb4', 'G4', 'Bb4', 'Eb5', 'F5', 'G5', 'Bb5', 'Eb6') },
  'Bbm7':    { pad: V('Bb2', 'F3', 'Ab3', 'Db4'),      sub: N('Bb1'), arp: V('Db4', 'F4', 'Ab4', 'Bb4', 'Db5', 'F5', 'Ab5', 'Bb5') },
  'Csus4':   { pad: V('C3', 'F3', 'G3', 'C4'),         sub: N('C2'),  arp: V('C4', 'F4', 'G4', 'C5', 'F5', 'G5', 'C6', 'F6') },
  'C':       { pad: V('C3', 'G3', 'C4', 'E4'),         sub: N('C2'),  arp: V('C4', 'E4', 'G4', 'C5', 'E5', 'G5', 'C6', 'E6') },
  'C7':      { pad: V('C3', 'G3', 'Bb3', 'E4'),        sub: N('C2'),  arp: V('C4', 'E4', 'G4', 'Bb4', 'C5', 'E5', 'G5', 'Bb5') },
  'Cm7':     { pad: V('C3', 'G3', 'Bb3', 'Eb4'),       sub: N('C2'),  arp: V('C4', 'Eb4', 'G4', 'Bb4', 'C5', 'Eb5', 'G5', 'Bb5') },
  'Abmaj7':  { pad: V('Ab2', 'Eb3', 'G3', 'C4'),       sub: N('Ab1'), arp: V('Ab4', 'C5', 'Eb5', 'G5', 'Ab5', 'C6', 'Eb6', 'G6') },
  'C/E':     { pad: V('E3', 'G3', 'C4', 'E4'),         sub: N('E1'),  arp: V('E4', 'G4', 'C5', 'E5', 'G5', 'C6', 'E6', 'G6') },
};

// [bar, chord] or [bar, [chordA, chordB]] (two halves of the bar)
const PROGRESSION = [
  // INTRO
  [1, 'Fm9'], [2, 'Dbmaj7'], [3, 'Ab/C'], [4, ['Ebsus4', 'Eb']],
  [5, 'Fm9'], [6, 'Dbmaj7'], [7, 'Bbm7'], [8, ['Csus4', 'C']],
  // BUILD
  [9, 'Dbmaj7'], [10, 'Eb'], [11, 'Cm7'], [12, 'Fm'],
  [13, 'Dbmaj7'], [14, 'Eb'], [15, 'Bbm7'], [16, ['Csus4', 'C7']],
  // DROP
  [17, 'Dbmaj7'], [18, 'Eb'], [19, 'Cm7'], [20, 'Fm'],
  [21, 'Dbmaj7'], [22, 'Eb'], [23, 'Cm7'], [24, 'Fm'],
  [25, 'Bbm7'], [26, 'Eb'], [27, 'Abmaj7'], [28, ['Csus4', 'C']],
  // BREAKDOWN
  [29, 'Dbmaj7'], [30, 'C/E'], [31, 'Fm'], [32, 'Eb'],
  [33, 'Dbmaj7'], [34, 'Ab/C'], [35, 'Bbm7'], [36, ['Csus4', 'C7']],
  // FINAL DROP
  [37, 'Dbmaj7'], [38, 'Eb'], [39, 'Cm7'], [40, 'Fm'],
  [41, 'Bbm7'], [42, 'C/E'], [43, 'Dbmaj7'], [44, 'Eb'],
  // OUTRO
  [45, 'Fm9'], [46, 'Dbmaj7'], [47, 'Fm9'], [48, 'Fm9'],
];

export const CHORDS = PROGRESSION.flatMap(([bar, c]) => Array.isArray(c)
  ? [{ pos: stepOf(bar, 0), len: 8, name: c[0] }, { pos: stepOf(bar, 8), len: 8, name: c[1] }]
  : [{ pos: stepOf(bar, 0), len: 16, name: c }]);
export const chordAt = pos => CHORDS.find(c => pos >= c.pos && pos < c.pos + c.len) || CHORDS[CHORDS.length - 1];

// ---------------------------------------------------------------------------
// MELODY
// Motif S ("the signal"): F–Ab–C (–Bb) in a 3+3+2 rhythm. The whole song is built from it:
//   intro states it, build sequences it, the drop hook starts with it, the breakdown inverts it,
//   the final drop lifts it an octave at the climax, and the outro loses it one note at a time.

// INTRO (bars 1–8): call (S) / answer pairs over the main progression
const INTRO_MELODY = [
  phrase(1, 'F5.0.3.52 Ab5.3.3.48 C6.6.2.56 Bb5.8.8.50'),
  phrase(2, 'Ab5.0.6.50 G5.6.2.42 F5.8.8.46'),
  phrase(3, 'Eb5.0.3.48 Ab5.3.3.50 C6.6.2.56 Db6.8.6.54 C6.14.2.40'),
  phrase(4, 'C6.0.6.52 Bb5.6.2.44 G5.8.8.48'),
  phrase(5, 'F5.0.3.56 Ab5.3.3.52 C6.6.2.60 Bb5.8.4.54 C6.12.4.52'),
  phrase(6, 'Db6.0.6.60 C6.6.2.50 Ab5.8.4.54 G5.12.4.50'),
  phrase(7, 'F5.0.3.58 Ab5.3.3.56 Db6.6.2.64 C6.8.8.60'),
  phrase(8, 'Bb5.0.4.62 Ab5.4.4.58 G5.8.4.62 E5.12.4.66'),
].flat();

// BUILD (bars 9–16): S sequenced over the chords; the fragment grows bar by bar
const BUILD_MELODY = [
  phrase(9, 'F5.0.3.58 Ab5.3.3.56 C6.6.10.62'),
  phrase(10, 'G5.0.3.58 Bb5.3.3.56 Eb6.6.10.62'),
  phrase(11, 'Eb5.0.3.60 G5.3.3.58 C6.6.10.64'),
  phrase(12, 'F5.0.3.62 Ab5.3.3.60 C6.6.2.66 Bb5.8.4.62 Ab5.12.4.60'),
  phrase(13, 'F5.0.3.66 Ab5.3.3.64 C6.6.2.70 Bb5.8.3.66 Ab5.11.3.64 Bb5.14.2.66'),
  phrase(14, 'C6.0.6.70 Bb5.6.2.62 G5.8.8.66'),
  phrase(15, 'Db6.0.3.70 C6.3.3.68 Bb5.6.2.70 F5.8.4.66 Ab5.12.4.70'),
  // pickup run Bb4–C5–Db5–E5 resolves into the F5 that opens the drop; steps 14–15 are the pre-drop gap
  phrase(16, 'G5.0.4.70 Bb4.10.1.62 C5.11.1.66 Db5.12.1.70 E5.13.1.76'),
].flat();

// HOOK — antecedent (ends on C, open) + consequent (ends on F, closed)
const HOOK_A = bar => [
  phrase(bar,     'F5.0.3.84 Ab5.3.3.80 C6.6.2.86 Bb5.8.3.80 Ab5.11.3.76 Bb5.14.2.80'),
  phrase(bar + 1, 'Eb6.0.6.88 Db6.6.2.78 C6.8.8.82'),
  phrase(bar + 2, 'G5.0.3.82 Bb5.3.3.80 Eb6.6.2.86 C6.8.3.80 Bb5.11.3.76 C6.14.2.80'),
  phrase(bar + 3, 'Ab5.0.6.86 G5.6.2.76 F5.8.8.80'),
].flat();

// A' — same opening, climbs and ends an octave higher
const HOOK_A2 = bar => [
  phrase(bar,     'F5.0.3.86 Ab5.3.3.82 C6.6.2.88 Bb5.8.3.82 Ab5.11.3.78 Bb5.14.2.82'),
  phrase(bar + 1, 'Eb6.0.6.90 Db6.6.2.80 C6.8.8.84'),
  phrase(bar + 2, 'G5.0.3.84 Bb5.3.3.82 Eb6.6.2.88 F6.8.3.86 Eb6.11.3.82 F6.14.2.86'),
  phrase(bar + 3, 'Ab6.0.6.92 G6.6.2.82 F6.8.6.86 Eb6.14.2.80'),
].flat();

// B — rising sequence D♭→E♭→F, peaks on the sus4→major-third of the dominant
const HOOK_B = [
  phrase(25, 'Db6.0.6.86 C6.6.2.78 Bb5.8.4.80 F5.12.4.76'),
  phrase(26, 'Eb6.0.6.88 Db6.6.2.80 C6.8.4.82 G5.12.4.78'),
  phrase(27, 'F6.0.6.92 Eb6.6.2.84 C6.8.3.86 Eb6.11.3.86 G6.14.2.90'),
  phrase(28, 'F6.0.8.94 E6.8.8.96'),
].flat();

// BREAKDOWN (bars 29–36): S inverted (C–Ab–F), then the hook returns as a memory
const BREAK_MELODY = [
  phrase(29, 'C6.0.3.60 Ab5.3.3.54 F5.6.2.52 G5.8.8.58'),
  phrase(30, 'G5.0.6.56 F5.6.2.48 E5.8.8.54'),
  phrase(31, 'C6.0.3.62 Ab5.3.3.56 F5.6.2.54 Ab5.8.4.58 C6.12.4.62'),
  phrase(32, 'Db6.0.6.66 C6.6.2.56 Bb5.8.8.60'),
  phrase(33, 'F5.0.3.62 Ab5.3.3.60 C6.6.2.68 Bb5.8.3.62 Ab5.11.3.58 Bb5.14.2.62'),
  phrase(34, 'C6.0.6.68 Eb6.6.2.64 Db6.8.4.66 C6.12.4.62'),
  phrase(35, 'Db6.0.3.70 C6.3.3.66 Bb5.6.2.68 Ab5.8.3.66 F5.11.3.62 Ab5.14.2.66'),
  phrase(36, 'G5.0.4.70 Bb4.10.1.62 C5.11.1.66 Db5.12.1.72 E5.13.1.78'),
].flat();

// FINAL DROP climax (bars 41–44): S at the top of the range, then a stepwise fall to the tonic
const FINAL_CLIMAX = [
  phrase(41, 'Db6.0.6.88 C6.6.2.80 Bb5.8.4.82 Db6.12.2.84 F6.14.2.88'),
  phrase(42, 'G6.0.6.92 F6.6.2.84 E6.8.4.88 C6.12.4.84'),
  phrase(43, 'F6.0.3.96 Ab6.3.3.94 C7.6.4.100 Bb6.10.2.90 Ab6.12.2.88 G6.14.2.88'),
  phrase(44, 'G6.0.4.92 F6.4.4.88 Eb6.8.4.86 G6.12.4.90'),
].flat();

// OUTRO: the motif loses one note per bar (4 → 3 → 2 → 1). The single F5 in bar 48 is the last note.
const OUTRO_MELODY = [
  phrase(45, 'F6.0.16.90'),
  phrase(46, 'F5.0.3.58 Ab5.3.3.52 C6.6.10.50'),
  phrase(47, 'F5.0.3.50 Ab5.3.13.44'),
  phrase(48, 'F5.0.16.46'),
].flat();

export const MELODY = [
  ...INTRO_MELODY, ...BUILD_MELODY,
  ...HOOK_A(17), ...HOOK_A2(21), ...HOOK_B,
  ...BREAK_MELODY,
  ...HOOK_A(37), ...FINAL_CLIMAX,
  ...OUTRO_MELODY,
];

export const LAST_NOTE = OUTRO_MELODY[OUTRO_MELODY.length - 1];

// Diatonic shift inside F minor (E natural treated as the raised 7th)
const SCALE_PC = [5, 7, 8, 10, 0, 1, 3]; // F G Ab Bb C Db Eb
export function diatonicShift(midi, steps) {
  let pc = ((midi % 12) + 12) % 12, oct = Math.floor(midi / 12);
  if (pc === 4) pc = 3; // E → treat as Eb degree for the interval maths
  let deg = SCALE_PC.indexOf(pc);
  if (deg < 0) return midi + (steps < 0 ? -3 : 3);
  let idx = deg + steps, octShift = Math.floor(idx / 7);
  idx = ((idx % 7) + 7) % 7;
  // octave counted from F: degrees 0–3 (F..Bb) belong to the same octave number as the F; 4–6 (C..Eb) are next octave
  const baseOct = deg >= 4 ? oct - 1 : oct;
  const target = SCALE_PC[idx] + 12 * (baseOct + octShift + (idx >= 4 ? 1 : 0));
  return target;
}

// ---------------------------------------------------------------------------
// INSTRUMENT PARTS

const inBars = (n, a, b) => n.pos >= stepOf(a) && n.pos < stepOf(b + 1);

// Piano: melody everywhere it is "piano-led" + left hand
function pianoPart() {
  const out = [];
  const rh = MELODY.filter(n => !inBars(n, 45, 45)).map(n => ({ ...n, len: n.len + 2, hand: 'R' }));
  // in the drops the piano rides an octave above the supersaw lead: keep the written pitch
  out.push(...rh);
  // final impact chord (bar 45) — wide Fm(add9)
  // rolled upward (12 ms per note) like a pianist spreading a wide chord
  ['F2', 'C3', 'F3', 'Ab4', 'C5', 'G5', 'F6'].forEach((nm, i) => out.push({ pos: stepOf(45), len: 24, midi: N(nm), vel: 0.86, hand: 'L', rollMs: i * 12 }));

  // Left hand
  for (const c of CHORDS) {
    const bar = Math.floor(c.pos / 16) + 1;
    const ch = CHORD_SET[c.name];
    const root = ch.sub + 12 + (ch.sub + 12 < 36 ? 12 : 0); // octave 2
    if (bar <= 4 || (bar >= 29 && bar <= 30)) {
      // sustained open fifth + soft mid voicing on beat 3
      out.push({ pos: c.pos, len: c.len, midi: root, vel: 0.36, hand: 'L' });
      out.push({ pos: c.pos, len: c.len, midi: root + 7, vel: 0.27, hand: 'L' });
      if (c.len === 16) ch.pad.slice(1).forEach((m, k) => out.push({ pos: c.pos + 8, len: 8, midi: m + (m < 55 ? 12 : 0), vel: 0.22, hand: 'L', rollMs: k * 9 }));
    } else if ((bar >= 5 && bar <= 8) || (bar >= 31 && bar <= 36)) {
      // broken-chord 8ths (5–8) / flowing 16th-ish rolls (31–36)
      const rolling = bar >= 33 && bar <= 35;
      const tones = [root, root + 7, ch.pad[2] + (ch.pad[2] < 60 ? 12 : 0), ch.pad[3] + (ch.pad[3] < 60 ? 12 : 0)];
      const pattern = rolling ? [0, 1, 2, 3, 2, 1, 2, 3] : [0, 1, 2, 1];
      const stepLen = rolling ? 2 : 4;
      for (let s = 0; s < c.len; s += stepLen) {
        const i = pattern[(s / stepLen) % pattern.length];
        const accent = s % 8 === 0 ? 0.06 : 0;
        out.push({ pos: c.pos + s, len: stepLen + 3, midi: tones[i], vel: (bar >= 31 ? 0.33 : 0.30) + accent, hand: 'L' });
      }
    } else if (bar >= 9 && bar <= 16) {
      // build: low octave + chord on 1, soft re-strike on the "and" of 2
      out.push({ pos: c.pos, len: c.len, midi: root, vel: 0.34, hand: 'L' });
      ch.pad.slice(1).forEach((m, k) => out.push({ pos: c.pos, len: 6, midi: m + 12, vel: 0.25, hand: 'L', rollMs: 6 + k * 7 }));
      if (c.len === 16) for (const m of ch.pad.slice(1)) out.push({ pos: c.pos + 6, len: 10, midi: m + 12, vel: 0.2, hand: 'L' });
    } else if (bar >= 46) {
      out.push({ pos: c.pos, len: c.len + 8, midi: root, vel: bar === 48 ? 0.30 : 0.36, hand: 'L' });
      if (bar < 48) out.push({ pos: c.pos + 8, len: 10, midi: ch.pad[2] + 12, vel: 0.22, hand: 'L' });
    }
  }
  return out.sort((a, b) => a.pos - b.pos || a.midi - b.midi);
}

// Harmony voice: nearest chord tone at least a minor third below the melody note
// (avoids the semitone rubs a blind diatonic third would create against the pad).
export function harmonyBelow(midi, chordName) {
  const pcs = new Set(CHORD_SET[chordName].arp.map(m => m % 12));
  for (let d = 3; d <= 9; d++) if (pcs.has(((midi - d) % 12 + 12) % 12)) return midi - d;
  return diatonicShift(midi, -2);
}

// Supersaw lead: hook one octave below the piano; final drop adds a harmony line below
function leadPart() {
  const out = [];
  for (const n of MELODY) {
    const bar = Math.floor(n.pos / 16) + 1;
    if ((bar >= 17 && bar <= 28) || (bar >= 37 && bar <= 44)) {
      out.push({ pos: n.pos, len: n.len, midi: n.midi - 12, vel: n.vel, voice: 'main' });
      if (bar >= 37) out.push({ pos: n.pos, len: n.len, midi: harmonyBelow(n.midi - 12, chordAt(n.pos).name), vel: n.vel * 0.72, voice: 'harmony' });
    }
  }
  return out;
}

// Pad: one voice per chord span
function padPart() {
  return CHORDS.map(c => ({ pos: c.pos, len: c.len, name: c.name, notes: CHORD_SET[c.name].pad }));
}

// Sub bass
function bassPart() {
  const out = [];
  const add = (pos, len, midi, vel = 0.9) => out.push({ pos, len, midi, vel });
  for (const c of CHORDS) {
    const bar = Math.floor(c.pos / 16) + 1, r = CHORD_SET[c.name].sub;
    if (bar >= 13 && bar <= 15) add(c.pos, c.len, r, 0.75);
    else if (bar === 16) { // octave pulses then silence for the gap
      for (let s = 0; s < 12; s += 2) add(stepOf(16, s), 2, r + (s % 4 ? 12 : 0), 0.78);
    } else if ((bar >= 17 && bar <= 28)) {
      if (c.len === 8) { add(c.pos, 6, r, 0.9); if (c.pos % 16 === 8) add(c.pos + 6, 2, r + 12, 0.8); continue; }
      add(c.pos, 6, r); add(c.pos + 6, 4, r); add(c.pos + 10, 4, r + (bar % 4 === 0 ? 12 : 0)); add(c.pos + 14, 2, r);
    } else if (bar >= 33 && bar <= 34) add(c.pos, c.len, r, 0.55);
    else if (bar === 35) add(c.pos, c.len, r, 0.75);
    else if (bar === 36) { for (let s = 0; s < 12; s += 2) add(stepOf(36, s), 2, CHORD_SET[c.name].sub + (s % 4 ? 12 : 0), 0.78); }
    else if (bar >= 37 && bar <= 44) {
      // syncopated 3+3+2 with octave answers
      const pat = [[0, 3, 0], [3, 3, 0], [6, 2, 12], [8, 2, 0], [10, 3, 0], [13, 3, 12]];
      for (const [s, l, o] of pat) add(c.pos + s, l, r + o, 0.92);
    }
  }
  add(stepOf(45), 20, N('F1'), 1.0); // final impact
  // dedupe for the half-bar chords in bar 16/36 loops above
  const seen = new Set();
  return out.filter(n => { const k = `${n.pos}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => a.pos - b.pos);
}

// Arpeggio (pluck)
const ARP_UPDOWN = [0, 2, 4, 6, 7, 6, 4, 2, 1, 3, 5, 7, 6, 4, 3, 1];
const ARP_THREES = [0, 2, 4, 1, 3, 5, 2, 4, 6, 3, 5, 7, 4, 6, 5, 3]; // 3-note cells against 4/4 (hemiola)
const ACCENT_332 = new Set([0, 3, 6, 8, 11, 14]);
const POLY_CELL = [4, 6, 5, 7, 6, 3];
function arpPart() {
  const out = [];
  for (let bar = 9; bar <= 46; bar++) {
    if (bar >= 29 && bar <= 36) continue; // breakdown: no arp
    const final = bar >= 37 && bar <= 44;
    for (let s = 0; s < 16; s++) {
      if (bar === 16 && s >= 14) continue; // gap
      if (bar >= 45 && s % 2) continue;      // outro: 8ths only, fading
      const pos = stepOf(bar, s), c = chordAt(pos), tones = CHORD_SET[c.name].arp;
      const pat = final ? ARP_THREES : ARP_UPDOWN;
      const accent = ACCENT_332.has(s);
      let vel = (accent ? 0.78 : 0.52);
      if (bar <= 12) vel *= 0.55 + (bar - 9) * 0.1;
      if (bar >= 45) vel *= bar === 45 ? 0.6 : 0.35;
      out.push({ pos, len: 1, midi: tones[pat[s]], vel, accent });
      // final drop: second arp on a 3-step cycle that runs across bar lines (3-against-4 polyrhythm)
      if (final && pos % 3 === 0) out.push({ pos, len: 1, midi: tones[POLY_CELL[(pos / 3) % POLY_CELL.length]] + 12, vel: 0.42, accent: false, layer: 'poly' });
    }
  }
  return out;
}

// Drums
function drumPart() {
  const kick = [], snare = [], clap = [], hat = [], open = [], crash = [], tom = [], rim = [], click = [];
  const hit = (arr, bar, step, vel = 1, extra = {}) => arr.push({ pos: stepOf(bar, step), vel, ...extra });

  // INTRO: "signal pulse" clicks in the motif rhythm (bars 5–8)
  for (let bar = 5; bar <= 8; bar++) for (const s of [0, 3, 6]) hit(click, bar, s, 0.32 + (bar - 5) * 0.06);

  // BUILD
  for (let bar = 9; bar <= 16; bar++) {
    const sixteenths = bar >= 13;
    for (let s = 0; s < 16; s += sixteenths ? 1 : 2) {
      if (bar === 16 && s >= 14) continue;
      const off = s % 4 === 2;
      hit(hat, bar, s, (off ? 0.42 : 0.28) * (bar >= 13 ? 1 : 0.8) * (s % 2 ? 0.7 : 1));
    }
    if (bar === 11 || bar === 12) { hit(kick, bar, 0, 0.82); hit(kick, bar, 8, 0.78); hit(rim, bar, 12, 0.4); }
    if (bar >= 13 && bar <= 15) for (const s of [0, 4, 8, 12]) hit(kick, bar, s, 0.88);
    if (bar === 16) for (const s of [0, 4, 8]) hit(kick, bar, s, 0.9);
    if (bar === 13 || bar === 14) { hit(clap, bar, 4, 0.7); hit(clap, bar, 12, 0.74); }
    if (bar === 15) for (let s = 0; s < 16; s += 2) hit(snare, bar, s, 0.32 + s * 0.022, { roll: true });
    if (bar === 16) {
      for (let s = 0; s < 12; s++) hit(snare, bar, s, 0.55 + s * 0.03, { roll: true });
      for (const s of [12, 12.5, 13, 13.5]) hit(snare, bar, s, 0.95, { roll: true });
    }
  }
  hit(crash, 9, 0, 0.45); hit(crash, 13, 0, 0.6);

  // DROP
  for (let bar = 17; bar <= 28; bar++) {
    const phraseEnd = bar === 20 || bar === 24 || bar === 28;
    for (const s of [0, 6, 10]) hit(kick, bar, s, s === 0 ? 1 : 0.9);
    if (bar === 22 || bar === 26) hit(kick, bar, 3, 0.7);
    if (!phraseEnd || bar === 24) { hit(snare, bar, 4, 0.92); hit(clap, bar, 4, 0.8); hit(snare, bar, 12, 0.95); hit(clap, bar, 12, 0.82); }
    else { hit(snare, bar, 4, 0.92); hit(clap, bar, 4, 0.8); }
    if (!phraseEnd && bar % 2 === 0) hit(snare, bar, 15, 0.26, { ghost: true });
    for (let s = 0; s < 16; s++) {
      if (phraseEnd && s >= 12 && bar !== 24) continue; // stutter / fill zone
      const accent = s % 4 === 2 ? 0.5 : s % 2 ? 0.2 : 0.34;
      if (s === 2 || s === 14) hit(open, bar, s, 0.5); else hit(hat, bar, s, accent);
    }
    if (bar === 24) for (const [s, m] of [[8, 0], [10, 1], [12, 2], [13, 2], [14, 3], [15, 3]]) hit(tom, bar, s, 0.8, { tone: m });
    if (bar === 28) for (let s = 8; s < 16; s++) hit(snare, bar, s, 0.6 + (s - 8) * 0.05, { roll: true });
  }
  for (const b of [17, 21, 25]) hit(crash, b, 0, b === 17 ? 1 : 0.8);

  // BREAKDOWN
  for (const bar of [33, 34]) { hit(kick, bar, 0, 0.55); hit(kick, bar, 10, 0.45); hit(rim, bar, 12, 0.32); }
  for (const s of [0, 4, 8, 12]) hit(kick, 35, s, 0.72);
  for (let s = 0; s < 16; s += 2) hit(snare, 35, s, 0.3 + s * 0.022, { roll: true });
  for (const s of [0, 4, 8]) hit(kick, 36, s, 0.85);
  for (let s = 0; s < 12; s++) hit(snare, 36, s, 0.52 + s * 0.032, { roll: true });
  for (const s of [12, 12.5, 13, 13.5]) hit(snare, 36, s, 0.95, { roll: true });
  for (let bar = 35; bar <= 36; bar++) for (let s = 0; s < 16; s += 2) { if (bar === 36 && s >= 14) continue; hit(hat, bar, s, 0.3); }
  hit(crash, 29, 0, 0.45);

  // FINAL DROP
  for (let bar = 37; bar <= 44; bar++) {
    const stutterBar = bar === 40 || bar === 44;
    for (const s of [0, 3, 6, 10]) hit(kick, bar, s, s === 0 ? 1 : 0.88);
    if (bar % 2 === 0 && !stutterBar) hit(kick, bar, 13, 0.75);
    hit(snare, bar, 4, 0.95); hit(clap, bar, 4, 0.82);
    if (!stutterBar) { hit(snare, bar, 12, 0.98); hit(clap, bar, 12, 0.85); }
    if (!stutterBar) for (const s of [7, 9, 15]) hit(snare, bar, s, 0.22, { ghost: true });
    for (let s = 0; s < 16; s++) {
      if (stutterBar && s >= 12) continue;
      if (s === 2 || s === 14) { hit(open, bar, s, 0.5); continue; }
      hit(hat, bar, s, s % 4 === 2 ? 0.52 : s % 2 ? 0.24 : 0.36);
      if ((bar === 38 || bar === 42) && s >= 12) hit(hat, bar, s + 0.5, 0.26);
    }
    if (bar === 44) for (let s = 8; s < 12; s++) hit(tom, bar, s, 0.8, { tone: 3 - (s - 8) });
  }
  for (const b of [37, 39, 41, 43]) hit(crash, b, 0, b === 37 ? 1 : 0.75);

  // OUTRO
  hit(kick, 45, 0, 1); hit(crash, 45, 0, 1);

  return { kick, snare, clap, hat, open, crash, tom, rim, click };
}

// FX cues (risers, impacts, glitch, stutter windows, dropouts)
function fxPart() {
  return {
    risers: [
      { from: stepOf(15), to: stepOf(16, 14), kind: 'noise+saw' },
      { from: stepOf(35), to: stepOf(36, 14), kind: 'noise+saw' },
      { from: stepOf(27), to: stepOf(29), kind: 'noise', amount: 0.5 },
    ],
    reverse: [
      { to: stepOf(17), len: 2 }, { to: stepOf(37), len: 2 }, { to: stepOf(9), len: 8, soft: true }, { to: stepOf(45), len: 4 },
    ],
    impacts: [
      { pos: stepOf(17), size: 1.0 }, { pos: stepOf(29), size: 0.45 }, { pos: stepOf(37), size: 1.0 },
      { pos: stepOf(41), size: 0.55 }, { pos: stepOf(45), size: 1.15 },
    ],
    // beat-repeat windows applied to the music bus (slice length in steps → repeats fill window)
    stutters: [
      { from: stepOf(20, 12), to: stepOf(21), slices: [1, 1, 0.5, 0.5, 0.5, 0.5] },
      { from: stepOf(28, 12), to: stepOf(29), slices: [1, 0.5, 0.5, 0.5, 0.5, 0.25, 0.25, 0.25, 0.25], crush: true },
      { from: stepOf(40, 12), to: stepOf(41), slices: [1, 1, 0.5, 0.5, 0.25, 0.25, 0.25, 0.25] },
      { from: stepOf(44, 12), to: stepOf(45), slices: [1, 1, 1, 0.5, 0.5], pitchDrop: true },
    ],
    // short digital drop-outs in the outro (signal cutting out)
    dropouts: [
      { pos: stepOf(46, 10), len: 0.6 }, { pos: stepOf(46, 13), len: 0.4 },
      { pos: stepOf(47, 7), len: 0.8 }, { pos: stepOf(47, 11), len: 0.5 }, { pos: stepOf(47, 14), len: 0.9 },
    ],
    // morse-like "searching" beeps (pitch class F/Ab/C two octaves up, motif rhythm)
    beeps: [
      ...[[4, 8], [4, 11], [4, 14]].map(([b, s], i) => ({ pos: stepOf(b, s), midi: [N('F7'), N('Ab7'), N('C8')][i], vel: 0.18 })),
      ...[[8, 8], [8, 11]].map(([b, s], i) => ({ pos: stepOf(b, s), midi: [N('F7'), N('Ab7')][i], vel: 0.16 })),
      ...[[32, 8], [32, 11], [32, 14]].map(([b, s], i) => ({ pos: stepOf(b, s), midi: [N('C8'), N('Ab7'), N('F7')][i], vel: 0.14 })),
    ],
    // data blips: deterministic 16th positions (no randomness in the score)
    blips: [
      [10, 7], [10, 13], [12, 5], [12, 15], [14, 3], [14, 9], [14, 11], [16, 1], [16, 7],
      [18, 15], [19, 9], [22, 15], [23, 9], [26, 7], [26, 15], [27, 13],
      [38, 5], [38, 15], [39, 11], [40, 7], [42, 5], [42, 15], [43, 9],
    ].map(([b, s], i) => ({ pos: stepOf(b, s), midi: [N('C7'), N('G7'), N('Eb7'), N('F7'), N('Ab7')][i % 5], vel: 0.12 })),
    // noise-burst glitch layered on snare at selected points
    glitchHits: [stepOf(18, 12), stepOf(22, 12), stepOf(26, 12), stepOf(38, 12), stepOf(39, 4), stepOf(42, 12), stepOf(43, 4)],
    static: [ // [pos, level] breakpoints for the radio-static bed
      [0, 0.0], [stepOf(1, 2), 0.020], [stepOf(8), 0.016], [stepOf(10), 0.006], [stepOf(12), 0.0],
      [stepOf(29), 0.0], [stepOf(29, 4), 0.012], [stepOf(34), 0.010], [stepOf(36), 0.0],
      [stepOf(45, 8), 0.0], [stepOf(46), 0.012], [stepOf(47, 12), 0.022], [stepOf(48), 0.0],
    ],
    finalClick: stepOf(49, 0),
  };
}

// Automation breakpoints [pos, value]
export const AUTOMATION = {
  padCutoff: [[0, 520], [stepOf(8), 1400], [stepOf(9), 900], [stepOf(16, 14), 3600], [stepOf(17), 4200], [stepOf(28, 16), 4400],
    [stepOf(29), 1500], [stepOf(34), 1900], [stepOf(36, 14), 4600], [stepOf(37), 5200], [stepOf(45), 5200], [stepOf(48), 600], [stepOf(50), 400]],
  padLevel: [[0, 0.5], [stepOf(8), 0.75], [stepOf(16), 0.85], [stepOf(17), 1.0], [stepOf(28, 15), 1.0], [stepOf(29), 0.55], [stepOf(33), 0.65], [stepOf(36, 15), 0.85], [stepOf(37), 1.0], [stepOf(45), 1.0], [stepOf(48), 0.55], [stepOf(50), 0.0]],
  arpCutoff: [[stepOf(9), 700], [stepOf(16, 14), 5200], [stepOf(17), 3800], [stepOf(28, 16), 4800], [stepOf(37), 5600], [stepOf(45), 3000], [stepOf(47), 900]],
  outroLowpass: [[stepOf(45), 18000], [stepOf(46), 16000], [stepOf(47, 12), 5200], [stepOf(48), 18000]],
  outroCrush: [[stepOf(45), 0], [stepOf(46), 0.05], [stepOf(47, 14), 0.45], [stepOf(48), 0]],
};

// Kick positions used for sidechain ducking (where a groove is present)
export function sidechainKicks(drums) {
  return drums.kick.filter(k => k.pos >= stepOf(13) && k.pos < stepOf(46)).map(k => k.pos);
}

let cache = null;
export function buildScore() {
  if (cache) return cache;
  const drums = drumPart();
  cache = {
    meta: { id: 'lost-signal', title: 'LOST SIGNAL', bpm: BPM, key: KEY, bars: BARS, stepsPerBar: STEPS_PER_BAR, secPerStep: SEC_PER_STEP },
    sections: SECTIONS,
    chords: CHORDS,
    melody: MELODY,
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
  };
  return cache;
}
