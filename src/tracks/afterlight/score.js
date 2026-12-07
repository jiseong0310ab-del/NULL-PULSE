// TRACK 03 — AFTERLIGHT : composition score (single source of truth)
//
// Emotional Artcore / Ambient Breaks · 146 BPM · 64 bars (105.21 s) · B♭ Major (borrowed B♭ minor).
// Shared by tools/render-afterlight.mjs (synthesis), the charts, the presentation and the tests.
//
// Units: 16th-note STEPS from song start (bar 1, beat 1 = step 0). 146 BPM → 1 step ≈ 102.74 ms.
//
// Narrative & Motif S:
//   TRACK 01 presented S = F–A♭–C–(B♭) (minor triad +3/+4, unresolved sus4 −2, 3+3+2).
//   TRACK 02 overheated S into 16th bursts and stopped on a lone D5 in D minor.
//   AFTERLIGHT opens on that exact D5 over Dm7; at bar 4 the bass falls to B♭ and the same D5
//   becomes the warm major 3rd of B♭maj9. Motif S turns major: B♭–D–F–(E♭) ([+4, +3, −2]).
//   - DAWN (1–8): D5 reinterpreted at bar 4; augmented major S in half notes (bars 5–6).
//   - GLOW (9–16): filtered swung breakbeat, bowed strings, pre-chorus lift & first bell echoes.
//   - LIGHT A (17–32): radiant main hook + exact 3-step (+12 st) FM glass bell canon.
//   - AFTERIMAGE (33–40): mirrored retrograde S (E♭–F–D–B♭, 2+3+3) over shadowy borrowed chords.
//   - ASCENT (41–48): 16th glass arpeggios, formant choir, accelerating snare roll, 1-beat silence (48.12–15).
//   - LIGHT B (49–60): full climax with independent descant counter-melody & ♭VI–♭VII–Vsus4–V golden lift.
//   - FADE (61–64): felt piano & B♭add9 pedal; melody stops unresolved on E♭5 (64.0) while a lone
//     high D6 rings only in the 3-step bell echo (64.3).

export const BPM = 146;
export const STEPS_PER_BAR = 16;
export const BEATS_PER_BAR = 4;
export const BARS = 64;
export const KEY = 'B♭ major';
export const SEC_PER_STEP = 60 / BPM / 4;
export const ECHO_STEPS = 3;
export const SWING_RATIO = 0.54; // 54% 16th-note swing applied to breakbeat off-beats

export const SECTIONS = [
  { id: 'dawn',       name: 'DAWN',       from: 1,  to: 8,  mood: 'TRACK 02 D5 reinterpreted over B♭maj9; felt piano augmentation of S' },
  { id: 'glow',       name: 'GLOW',       from: 9,  to: 16, mood: 'filtered swung breakbeat wakes up, bowed strings and glass bell echoes' },
  { id: 'light-a',    name: 'LIGHT A',    from: 17, to: 32, mood: 'radiant main hook, 3-step bell canon, swung artcore breakbeat' },
  { id: 'afterimage', name: 'AFTERIMAGE', from: 33, to: 40, mood: 'retrograde S (2+3+3), ride and 3-step rim echo, borrowed minor shadow' },
  { id: 'ascent',     name: 'ASCENT',     from: 41, to: 48, mood: 'glass arpeggios, formant choir, rising roll, one-beat silence at 48.12' },
  { id: 'light-b',    name: 'LIGHT B',    from: 49, to: 60, mood: 'golden peak: main hook + soaring counter-melody + ♭VI–♭VII–V lift' },
  { id: 'fade',       name: 'FADE',       from: 61, to: 64, mood: 'felt piano on B♭add9; unresolved E♭5 with a distant D6 bell echo' },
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

// "Bb4.0.3 D5.3.3.78" → [{pos, len, midi, vel}]
function phrase(bar, text, vel = 0.72) {
  return text.trim().split(/\s+/).map(tok => {
    const [n, s, l, v] = tok.split('.');
    return { pos: stepOf(bar, Number(s)), len: Number(l), midi: noteToMidi(n), vel: v ? Number(v) / 100 : vel };
  });
}

// ---------------------------------------------------------------------------
// HARMONY (B♭ major + borrowed B♭ minor: E♭m6, E♭m9, G♭maj7, A♭add9)
const N = noteToMidi;
const V = (...names) => names.map(N);

export const CHORD_SET = {
  'Dm7':       { pad: V('D3', 'F3', 'A3', 'C4'),    choir: V('D4', 'F4', 'A4', 'C5'),   sub: N('D2'),  arp: V('D4', 'F4', 'A4', 'C5', 'D5', 'F5', 'A5', 'C6') },
  'Gm9':       { pad: V('G2', 'D3', 'F3', 'A3'),    choir: V('G4', 'Bb4', 'D5', 'F5'),  sub: N('G1'),  arp: V('G3', 'Bb3', 'D4', 'F4', 'A4', 'Bb4', 'D5', 'F5') },
  'Bbmaj9':    { pad: V('Bb2', 'F3', 'C4', 'D4'),   choir: V('Bb4', 'D5', 'F5', 'A5'),  sub: N('Bb1'), arp: V('Bb3', 'D4', 'F4', 'A4', 'C5', 'D5', 'F5', 'A5') },
  'Bbadd9':    { pad: V('Bb2', 'F3', 'C4', 'D4'),   choir: V('Bb4', 'C5', 'D5', 'F5'),  sub: N('Bb1'), arp: V('Bb3', 'C4', 'D4', 'F4', 'Bb4', 'C5', 'D5', 'F5') },
  'Bb/D':      { pad: V('D3', 'F3', 'Bb3', 'C4'),   choir: V('D4', 'F4', 'Bb4', 'D5'),  sub: N('D2'),  arp: V('D4', 'F4', 'Bb4', 'C5', 'D5', 'F5', 'Bb5', 'C6') },
  'Ebmaj7':    { pad: V('Eb3', 'G3', 'Bb3', 'D4'),  choir: V('Eb4', 'G4', 'Bb4', 'D5'), sub: N('Eb2'), arp: V('Eb4', 'G4', 'Bb4', 'D5', 'Eb5', 'G5', 'Bb5', 'D6') },
  'Ebmaj9':    { pad: V('Eb3', 'G3', 'D4', 'F4'),   choir: V('Eb4', 'G4', 'D5', 'F5'),  sub: N('Eb2'), arp: V('Eb4', 'G4', 'Bb4', 'D5', 'F5', 'G5', 'Bb5', 'D6') },
  'Ebmaj7/Bb': { pad: V('Bb2', 'G3', 'Bb3', 'D4'),  choir: V('Bb4', 'D5', 'Eb5', 'G5'), sub: N('Bb1'), arp: V('Bb3', 'Eb4', 'G4', 'Bb4', 'D5', 'Eb5', 'G5', 'Bb5') },
  'Ebm6':      { pad: V('Eb3', 'Gb3', 'Bb3', 'C4'), choir: V('Eb4', 'Gb4', 'Bb4', 'C5'),sub: N('Eb2'), arp: V('Eb4', 'Gb4', 'Bb4', 'C5', 'Eb5', 'Gb5', 'Bb5', 'C6') },
  'Ebm9':      { pad: V('Eb3', 'Gb3', 'Db4', 'F4'), choir: V('Eb4', 'Gb4', 'Bb4', 'F5'),sub: N('Eb2'), arp: V('Eb4', 'Gb4', 'Bb4', 'Db5', 'F5', 'Gb5', 'Bb5', 'Db6') },
  'Cm9':       { pad: V('C3', 'G3', 'Bb3', 'D4'),   choir: V('C4', 'Eb4', 'G4', 'D5'),  sub: N('C2'),  arp: V('C4', 'Eb4', 'G4', 'Bb4', 'D5', 'Eb5', 'G5', 'Bb5') },
  'Gbmaj7':    { pad: V('Gb2', 'Db3', 'F3', 'Bb3'), choir: V('Gb4', 'Bb4', 'Db5', 'F5'),sub: N('Gb1'), arp: V('Gb3', 'Bb3', 'Db4', 'F4', 'Gb4', 'Bb4', 'Db5', 'F5') },
  'Abadd9':    { pad: V('Ab2', 'Eb3', 'Bb3', 'C4'), choir: V('Ab4', 'C5', 'Eb5', 'Bb5'),sub: N('Ab1'), arp: V('Ab3', 'C4', 'Eb4', 'Bb4', 'C5', 'Eb5', 'Ab5', 'Bb5') },
  'F/A':       { pad: V('A2', 'F3', 'A3', 'C4'),    choir: V('A4', 'C5', 'F5', 'A5'),   sub: N('A1'),  arp: V('A3', 'C4', 'F4', 'A4', 'C5', 'F5', 'A5', 'C6') },
  'Fsus4':     { pad: V('F2', 'C3', 'G3', 'Bb3'),   choir: V('F4', 'Bb4', 'C5', 'F5'),  sub: N('F1'),  arp: V('F3', 'Bb3', 'C4', 'F4', 'G4', 'Bb4', 'C5', 'F5') },
  'F':         { pad: V('F2', 'C3', 'G3', 'A3'),    choir: V('F4', 'A4', 'C5', 'F5'),   sub: N('F1'),  arp: V('F3', 'A3', 'C4', 'F4', 'G4', 'A4', 'C5', 'F5') },
};

const LIGHT_LOOP = [
  [0, 'Bbmaj9'], [1, 'Dm7'], [2, 'Ebmaj7'], [3, 'Ebm6'],
  [4, 'Bb/D'],   [5, 'Gbmaj7'], [6, 'Fsus4'], [7, 'F'],
];
const at = (start, loop) => loop.map(([i, c]) => [start + i, c]);

const PROGRESSION = [
  // DAWN (1–8): Dm7 lingers from TRACK 02's final D, then bar 4 opens into B♭maj9
  [1, 'Dm7'], [2, 'Dm7'], [3, 'Gm9'], [4, 'Bbmaj9'],
  [5, 'Ebmaj7'], [6, 'Bb/D'], [7, 'Cm9'], [8, ['Fsus4', 'F']],
  // GLOW (9–16): introduces the track's luminous major / borrowed-minor arc
  ...at(9, LIGHT_LOOP),
  // LIGHT A (17–32): 8-bar loop ×2
  ...at(17, LIGHT_LOOP),
  ...at(25, LIGHT_LOOP),
  // AFTERIMAGE (33–40): E♭maj9 opens consonant retrograde S, immediately shaded by E♭m9 / G♭maj7
  [33, 'Ebmaj9'], [34, 'Ebm9'], [35, 'Bb/D'], [36, 'Gm9'],
  [37, 'Gbmaj7'], [38, 'Ebm9'], [39, 'Cm9'],  [40, 'Fsus4'],
  // ASCENT (41–48): climbing emotional cadence into the 1-beat silence at 48.12
  [41, 'Gm9'], [42, 'Ebmaj7'], [43, 'Bb/D'], [44, 'F/A'],
  [45, 'Gm9'], [46, 'Ebmaj7'], [47, 'Cm9'],  [48, 'Fsus4'],
  // LIGHT B (49–60): full main loop (49–56) + golden ♭VI–♭VII–Vsus4–V apotheosis (57–60)
  ...at(49, LIGHT_LOOP),
  [57, 'Gbmaj7'], [58, 'Abadd9'], [59, 'Fsus4'], [60, 'F'],
  // FADE (61–64): warm B♭ pedal while the melody dissolves into light
  [61, 'Bbadd9'], [62, 'Ebmaj7/Bb'], [63, 'Bbadd9'], [64, 'Bbadd9'],
];

export const CHORDS = PROGRESSION.flatMap(([bar, c]) => Array.isArray(c)
  ? [{ pos: stepOf(bar, 0), len: 8, name: c[0] }, { pos: stepOf(bar, 8), len: 8, name: c[1] }]
  : [{ pos: stepOf(bar, 0), len: 16, name: c }]);
export const chordAt = pos => CHORDS.find(c => pos >= c.pos && pos < c.pos + c.len) || CHORDS[CHORDS.length - 1];

// ---------------------------------------------------------------------------
// MELODY (felt piano — monophonic top voice; drives SYNC NODE & HOLD NODE)

// DAWN (1–8): D5 awakens from TRACK 02, re-lit as the 3rd of B♭maj9 on bar 4;
// bars 5–6 state augmented major S (B♭4–D5–F5–E♭5) in spacious half notes.
const DAWN_MELODY = [
  phrase(1, 'D5.0.12.48 C5.12.4.40'),
  phrase(2, 'F5.0.8.50 C5.8.4.44 A4.12.4.42'),
  phrase(3, 'A4.0.6.46 Bb4.6.2.48 C5.8.8.52'),
  phrase(4, 'D5.0.12.60 C5.12.4.48'),                // D5 reinterpreted as major 3rd of B♭maj9
  phrase(5, 'Bb4.0.8.56 D5.8.8.60'),                // Augmented major S (half notes: B♭4, D5...)
  phrase(6, 'F5.0.8.64 Eb5.8.8.58'),                // (...F5, E♭5 — unresolved sus4)
  phrase(7, 'D5.0.6.56 C5.6.2.50 Bb4.8.8.54'),
  phrase(8, 'C5.0.8.56 A4.8.4.54 F5.12.4.60'),
].flat();

// GLOW (9–16): lyrical, nostalgic pre-chorus rising into the first chorus
const GLOW_MELODY = [
  phrase(9,  'D5.0.6.64 F5.6.2.62 G5.8.8.66'),
  phrase(10, 'F5.0.6.64 D5.6.2.60 C5.8.8.62'),
  phrase(11, 'Bb4.0.3.64 D5.3.3.66 G5.6.2.70 F5.8.8.68'),
  phrase(12, 'Gb5.0.6.70 F5.6.2.64 Eb5.8.8.66'),     // first taste of borrowed E♭m6 shadow
  phrase(13, 'D5.0.3.68 F5.3.3.70 Bb5.6.2.76 A5.8.4.72 F5.12.4.68'),
  phrase(14, 'F5.0.6.72 Db5.6.2.66 Bb4.8.8.68'),
  phrase(15, 'C5.0.4.70 Eb5.4.4.72 G5.8.8.76'),
  phrase(16, 'F5.0.4.74 G5.4.4.78 A5.8.6.82 G5.14.2.72'),
].flat();

// HOOK A (bars 17–24): the unforgettable radiant chorus — major S (3+3+2) blooming into
// a soaring lyrical line with Lydian #11 sparkle and borrowed G♭/E♭m6 bittersweet turns
const HOOK_A = bar => [
  phrase(bar,     'Bb4.0.3.82 D5.3.3.84 F5.6.2.88 Eb5.8.6.84 D5.14.2.74'),   // Major S: B♭–D–F–E♭
  phrase(bar + 1, 'C5.0.3.78 D5.3.3.80 F5.6.2.84 A5.8.8.88'),                // sparkling 2-beat hold on A5
  phrase(bar + 2, 'G5.0.3.84 F5.3.3.80 D5.6.2.82 Bb5.8.4.90 A5.12.2.84 G5.14.2.80'), // Lydian A5 (#11)
  phrase(bar + 3, 'Gb5.0.6.86 F5.6.2.80 Eb5.8.8.82'),                        // bittersweet E♭m6 hold
  phrase(bar + 4, 'D5.0.3.82 F5.3.3.84 Bb5.6.2.90 A5.8.4.86 F5.12.4.80'),    // independent radiant phrase
  phrase(bar + 5, 'F5.0.6.84 Db5.6.2.78 Bb4.8.4.78 Db5.12.2.76 F5.14.2.80'), // G♭maj7 sunlit cloud
  phrase(bar + 6, 'Eb5.0.3.82 F5.3.3.84 G5.6.2.88 F5.8.8.84'),               // glowing Fsus4 hold
  phrase(bar + 7, 'C5.0.3.78 D5.3.3.80 F5.6.2.84 A5.8.6.88 G5.14.2.78'),
].flat();

// HOOK A' (bars 25–32): lifts higher to C6 and B♭5, opening the horizon
const HOOK_A2 = bar => [
  phrase(bar,     'Bb4.0.3.84 D5.3.3.86 F5.6.2.90 Eb5.8.6.86 D5.14.2.76'),
  phrase(bar + 1, 'C5.0.3.80 D5.3.3.82 F5.6.2.86 C6.8.6.92 A5.14.2.82'),
  phrase(bar + 2, 'Bb5.0.3.90 A5.3.3.86 G5.6.2.84 F5.8.4.82 G5.12.2.84 A5.14.2.86'),
  phrase(bar + 3, 'Gb5.0.6.88 F5.6.2.82 Eb5.8.8.84'),
  phrase(bar + 4, 'F5.0.3.84 G5.3.3.86 Bb5.6.2.92 C6.8.4.92 Bb5.12.2.86 F5.14.2.82'),
  phrase(bar + 5, 'F5.0.3.86 Eb5.3.3.82 Db5.6.2.82 Bb5.8.6.90 F5.14.2.80'),
  phrase(bar + 6, 'G5.0.6.86 F5.6.2.82 Eb5.8.8.82'),
  phrase(bar + 7, 'D5.0.3.78 C5.3.3.74 A4.6.2.72 C5.8.8.74'),
].flat();

// AFTERIMAGE (33–40): mirrored retrograde S (E♭5–F5–D5–B♭4 in 2+3+3 rhythm)
// looking back at a fading photograph across major and borrowed minor reflections
const AFTERIMAGE_MELODY = [
  phrase(33, 'Eb5.0.2.68 F5.2.3.70 D5.5.3.66 Bb4.8.8.64'),  // exact retrograde S (2+3+3) over E♭maj9
  phrase(34, 'Gb5.0.2.68 F5.2.3.66 Db5.5.3.64 Bb4.8.8.62'), // minor mirror over E♭m9
  phrase(35, 'Eb5.0.2.70 F5.2.3.72 D5.5.3.68 Bb4.8.8.66'),  // exact retrograde S over B♭/D
  phrase(36, 'A5.0.6.72 G5.6.2.66 F5.8.8.68'),
  phrase(37, 'F5.0.2.70 Eb5.2.3.68 Db5.5.3.66 Bb4.8.8.64'),
  phrase(38, 'Gb5.0.6.70 F5.6.2.66 Eb5.8.8.64'),
  phrase(39, 'D5.0.4.66 Eb5.4.4.68 G5.8.8.72'),
  phrase(40, 'F5.0.8.70 C5.8.8.64'),
].flat();

// ASCENT (41–48): steadily climbing line with choir & arpeggios; stops before beat 4 of bar 48
const ASCENT_MELODY = [
  phrase(41, 'D5.0.6.70 F5.6.2.72 Bb5.8.8.76'),
  phrase(42, 'G5.0.6.74 F5.6.2.72 D5.8.8.74'),
  phrase(43, 'F5.0.3.74 G5.3.3.76 Bb5.6.2.80 A5.8.8.78'),
  phrase(44, 'A5.0.4.78 G5.4.4.76 F5.8.8.78'),
  phrase(45, 'D5.0.3.78 F5.3.3.80 Bb5.6.2.84 C6.8.8.86'),
  phrase(46, 'Bb5.0.4.84 A5.4.4.82 G5.8.8.84'),
  phrase(47, 'G5.0.3.84 A5.3.3.86 Bb5.6.2.88 C6.8.4.90 D6.12.4.92'),
  phrase(48, 'C6.0.4.90 Bb5.4.4.88 G5.8.4.90'),              // stops cleanly at step 12 → 1-beat silence!
].flat();

// LIGHT B (49–60): full main hook (49–56) + brand-new golden climax (57–60)
const LIGHT_B_PEAK = [
  phrase(57, 'F5.0.3.90 Gb5.3.3.92 Bb5.6.2.94 Db6.8.6.96 Bb5.14.2.88'),  // G♭maj7 lift
  phrase(58, 'Eb6.0.6.96 C6.6.2.90 Bb5.8.4.90 Ab5.12.4.86'),             // A♭add9 radiance!
  phrase(59, 'G5.0.3.88 F5.3.3.86 Eb5.6.2.86 F5.8.8.90'),                // glowing suspension
  phrase(60, 'A5.0.4.88 G5.4.4.84 F5.8.4.80 C5.12.4.72'),                // gentle breath into FADE
].flat();
const LIGHT_B_MELODY = [...HOOK_A(49), ...LIGHT_B_PEAK];

// FADE (61–64): augmented major S returns softly, dissolving onto unresolved E♭5 at 64.0
const FADE_MELODY = [
  phrase(61, 'Bb4.0.8.62 D5.8.8.60'),
  phrase(62, 'F5.0.8.62 Eb5.8.8.56'),
  phrase(63, 'D5.0.8.52 C5.8.8.46'),
  phrase(64, 'Eb5.0.16.54'),                               // unresolved sus4 — LAST_NOTE!
].flat();

export const MELODY = [
  ...DAWN_MELODY, ...GLOW_MELODY,
  ...HOOK_A(17), ...HOOK_A2(25),
  ...AFTERIMAGE_MELODY, ...ASCENT_MELODY,
  ...LIGHT_B_MELODY, ...FADE_MELODY,
].sort((a, b) => a.pos - b.pos);

export const LAST_NOTE = FADE_MELODY[FADE_MELODY.length - 1]; // E♭5 at bar 64, step 0

// Motif landmarks (checked by tests & docs)
export const MOTIF = {
  dawnPivot:  { bar: 4, note: 'D5', chord: 'Bbmaj9' },
  augmented:  { bars: [5, 6], notes: ['Bb4', 'D5', 'F5', 'Eb5'], len: 8 },
  majorHook:  { bars: [17, 25, 49], notes: ['Bb4', 'D5', 'F5', 'Eb5'], steps: [0, 3, 6, 8] },
  retrograde: { bars: [33, 35], notes: ['Eb5', 'F5', 'D5', 'Bb4'], steps: [0, 2, 5, 8] },
  echoSteps:  ECHO_STEPS,
  fadeUnresolved: { bar: 64, step: 0, note: 'Eb5', echoNote: 'D6', echoStep: 3 },
};

// ---------------------------------------------------------------------------
// COUNTER-MELODY / DESCANT (LIGHT B, bars 49–60): singing independent voice
// weaving in luminous 3rds/6ths against the hook and bell canon
const COUNTER_LINES = [
  [49, 'F5.0.6.68 A5.6.2.72 G5.8.8.74'],
  [50, 'A5.0.6.72 G5.6.2.70 F5.8.8.74'],
  [51, 'Bb5.0.6.76 A5.6.2.72 G5.8.8.74'],
  [52, 'Bb5.0.6.76 C6.6.2.78 Bb5.8.8.74'],
  [53, 'F5.0.6.74 Bb5.6.2.78 C6.8.4.82 A5.12.4.76'],
  [54, 'Bb5.0.6.78 F5.6.2.74 Db5.8.8.72'],
  [55, 'C6.0.6.80 Bb5.6.2.76 C6.8.8.80'],
  [56, 'A5.0.6.78 G5.6.2.74 F5.8.8.76'],
  [57, 'Db6.0.6.86 Bb5.6.2.82 F6.8.8.90'],  // soaring maj7 over G♭maj7!
  [58, 'C6.0.6.86 Eb6.6.2.90 C6.8.8.84'],
  [59, 'Bb5.0.6.84 C6.6.2.86 Bb5.8.8.82'],
  [60, 'C6.0.8.82 A5.8.8.74'],
];
export const COUNTER = COUNTER_LINES.flatMap(([bar, text]) => phrase(bar, text));

// ---------------------------------------------------------------------------
// 3-STEP BELL ECHO CANON (+3 steps, +12 semitones, FM glass bell)
// The musical signature of AFTERLIGHT: every hook note leaves an octave-up afterimage 3 steps later.
function bellPart() {
  const out = [];
  const limit = stepOf(61, 0);
  const breath = stepOf(48, 12);
  for (const n of MELODY) {
    const b = barOf(n.pos);
    const echoPos = n.pos + ECHO_STEPS;
    // Bar 48 beat 4 silence: no bell leaks across the one-beat inhale
    if (echoPos >= breath && echoPos < stepOf(49, 0)) continue;
    if (b >= 17 && b <= 32) {
      // LIGHT A: full 3-step canon
      out.push({ pos: echoPos, len: Math.max(3, Math.min(8, n.len)), midi: n.midi + 12, vel: +(n.vel * 0.45).toFixed(3), sourcePos: n.pos, canon: true });
    } else if (b >= 49 && b <= 60) {
      // LIGHT B: full 3-step canon (stops gently at FADE boundary)
      if (echoPos < limit) {
        out.push({ pos: echoPos, len: Math.max(3, Math.min(8, n.len)), midi: n.midi + 12, vel: +(n.vel * 0.48).toFixed(3), sourcePos: n.pos, canon: true });
      }
    } else if (b >= 33 && b <= 40) {
      // AFTERIMAGE: softer glass reflection of every retrograde phrase
      out.push({ pos: echoPos, len: Math.max(4, Math.min(8, n.len)), midi: n.midi + 12, vel: +(n.vel * 0.36).toFixed(3), sourcePos: n.pos, canon: true });
    } else if (b >= 9 && b <= 16) {
      // GLOW: foreshadows the 3-step echo on long/strong melody notes
      if (n.pos % 16 === 0 || n.len >= 6) {
        out.push({ pos: echoPos, len: 5, midi: n.midi + 12, vel: +(n.vel * 0.34).toFixed(3), sourcePos: n.pos, canon: false });
      }
    } else if (b >= 4 && b <= 8) {
      // DAWN (from bar 4 revelation): distant sunlit glints on downbeats
      if (n.pos % 16 === 0) {
        out.push({ pos: echoPos, len: 6, midi: n.midi + 12, vel: +(n.vel * 0.24).toFixed(3), sourcePos: n.pos, canon: false });
      }
    } else if (b >= 61 && b <= 63) {
      // FADE: lingering gentle echoes
      if (n.pos % 16 === 0) {
        out.push({ pos: echoPos, len: 8, midi: n.midi + 12, vel: +(n.vel * 0.30).toFixed(3), sourcePos: n.pos, canon: false });
      }
    }
  }
  // FADE bar 64: while the felt piano holds unresolved E♭5 (64.0), a single distant D6 bell
  // sounds 3 steps later — the major 3rd resolution heard only as an afterlight!
  out.push({ pos: stepOf(64, ECHO_STEPS), len: 14, midi: N('D6'), vel: 0.34, sourcePos: stepOf(64, 0), canon: false, resolutionEcho: true });
  return out.sort((a, b) => a.pos - b.pos || a.midi - b.midi);
}

// ---------------------------------------------------------------------------
// INSTRUMENT PARTS
const isLight = bar => (bar >= 17 && bar <= 32) || (bar >= 49 && bar <= 60);

function pianoPart() {
  // Right hand: expressive felt melody (slight legato overhang)
  const out = MELODY.map(n => ({ ...n, len: n.len + (barOf(n.pos) === 48 ? 0 : 2), hand: 'R' }));
  // Left hand: warm open arpeggiated / rolled accompaniments tailored per section
  for (const c of CHORDS) {
    const bar = barOf(c.pos), ch = CHORD_SET[c.name];
    const root = ch.sub + 12 + (ch.sub + 12 < 38 ? 12 : 0);
    const fifth = root + 7;
    const upper = ch.pad.slice(1).map(m => m + (m < 53 ? 12 : 0));

    if (bar <= 8) {
      // DAWN: tender felt broken chords, breathing space
      if (bar === 1) {
        // Bar 1: bare D3 + A3 beneath TRACK 02's D5
        out.push({ pos: c.pos, len: 16, midi: N('D3'), vel: 0.24, hand: 'L' });
        out.push({ pos: c.pos + 4, len: 12, midi: N('A3'), vel: 0.18, hand: 'L' });
        continue;
      }
      out.push({ pos: c.pos, len: c.len, midi: root, vel: 0.30, hand: 'L' });
      out.push({ pos: c.pos + 2, len: Math.max(4, c.len - 2), midi: fifth, vel: 0.22, hand: 'L' });
      if (c.len === 16) {
        upper.forEach((m, k) => out.push({ pos: c.pos + 4 + k * 2, len: 10 - k * 2, midi: m, vel: 0.21 + (bar === 4 ? 0.05 : 0), hand: 'L', rollMs: k * 8 }));
      } else {
        upper.forEach((m, k) => out.push({ pos: c.pos, len: c.len, midi: m, vel: 0.22, hand: 'L', rollMs: 10 + k * 10 }));
      }
    } else if (bar <= 16) {
      // GLOW: flowing eighth/dotted-quarter accompaniment
      out.push({ pos: c.pos, len: 14, midi: root, vel: 0.34, hand: 'L' });
      out.push({ pos: c.pos + 3, len: 11, midi: fifth, vel: 0.24, hand: 'L' });
      upper.forEach((m, k) => out.push({ pos: c.pos + 6, len: 8, midi: m, vel: 0.23, hand: 'L', rollMs: k * 7 }));
      out.push({ pos: c.pos + 12, len: 4, midi: upper[upper.length - 1], vel: 0.20, hand: 'L' });
    } else if (isLight(bar)) {
      // LIGHT A / B: buoyant Artcore piano comping (syncopated 1, "and" of 2, 4)
      out.push({ pos: c.pos, len: 10, midi: root, vel: 0.34, hand: 'L' });
      upper.forEach((m, k) => out.push({ pos: c.pos, len: 6, midi: m + (m < 58 ? 12 : 0), vel: 0.22, hand: 'L', rollMs: k * 6 }));
      upper.forEach((m, k) => out.push({ pos: c.pos + 6, len: 5, midi: m + (m < 58 ? 12 : 0), vel: 0.18, hand: 'L', rollMs: k * 5 }));
      out.push({ pos: c.pos + 10, len: 6, midi: fifth, vel: 0.22, hand: 'L' });
    } else if (bar >= 33 && bar <= 40) {
      // AFTERIMAGE: fragile glass-like high-middle left-hand voicings on 1 and 3
      out.push({ pos: c.pos, len: 16, midi: root, vel: 0.26, hand: 'L' });
      upper.forEach((m, k) => out.push({ pos: c.pos + 8, len: 8, midi: m + 12, vel: 0.19, hand: 'L', rollMs: k * 11 }));
    } else if (bar >= 41 && bar <= 48) {
      // ASCENT: driving quarter-note pulse chords, cutting cleanly at bar 48 step 12!
      const stop = bar === 48 ? 12 : 16;
      for (let s = 0; s < stop; s += 4) {
        const v = 0.24 + (bar - 41) * 0.015;
        out.push({ pos: c.pos + s, len: 4, midi: root, vel: v, hand: 'L' });
        upper.forEach((m, k) => out.push({ pos: c.pos + s, len: 4, midi: m + (m < 56 ? 12 : 0), vel: v * 0.8, hand: 'L', rollMs: k * 4 }));
      }
    } else {
      // FADE (61–64): hushed pedal B♭add9 resonance
      out.push({ pos: c.pos, len: 16, midi: root, vel: bar === 64 ? 0.32 : 0.24, hand: 'L' });
      out.push({ pos: c.pos + 4, len: 12, midi: fifth, vel: 0.18, hand: 'L' });
      upper.forEach((m, k) => out.push({ pos: c.pos + (bar === 64 ? 0 : 8), len: bar === 64 ? 22 : 8, midi: m, vel: bar === 64 ? 0.26 : 0.18, hand: 'L', rollMs: k * 16 }));
    }
  }
  return out.sort((a, b) => a.pos - b.pos || a.midi - b.midi);
}

function padPart() {
  return CHORDS.map(c => {
    const b = barOf(c.pos);
    // Cut bar 48 cleanly at step 12 for the one-beat silence
    const len = b === 48 ? 12 : c.len;
    return { pos: c.pos, len, name: c.name, notes: CHORD_SET[c.name].pad };
  });
}

// Formant Choir Synth: blooms through ASCENT (43–48) and crowns LIGHT B (49–60)
function choirPart() {
  const out = [];
  for (const c of CHORDS) {
    const b = barOf(c.pos);
    if (b >= 43 && b <= 48) {
      const len = b === 48 ? 12 : c.len;
      const vel = 0.42 + (b - 43) * 0.085;
      out.push({ pos: c.pos, len, name: c.name, notes: CHORD_SET[c.name].choir, vel, vowel: b >= 47 ? 'ah' : 'oo' });
    } else if (b >= 49 && b <= 60) {
      const vel = b >= 57 ? 0.96 : 0.80;
      out.push({ pos: c.pos, len: c.len, name: c.name, notes: CHORD_SET[c.name].choir, vel, vowel: b >= 57 ? 'ah' : (b % 2 ? 'ah' : 'eh') });
    } else if (b === 25 || b === 29) {
      // subtle distant choir shimmer in second half of LIGHT A
      out.push({ pos: c.pos, len: 32, name: c.name, notes: CHORD_SET[c.name].choir, vel: 0.36, vowel: 'oo' });
    }
  }
  return out;
}

// Warm Deep Sub Bass (follows harmony roots; silent in early DAWN, AFTERIMAGE reflection, bar 48.12, and FADE)
function bassPart() {
  const out = [];
  const add = (pos, len, midi, vel = 0.9) => out.push({ pos, len, midi, vel });
  for (const c of CHORDS) {
    const bar = barOf(c.pos), r = CHORD_SET[c.name].sub;
    if (bar <= 3 || bar >= 63) continue;
    if (bar === 4) { add(c.pos, 16, r, 0.52); continue; } // THE moment B♭ bass enters under D5!
    if (bar <= 8) { add(c.pos, c.len, r, 0.48); continue; }
    if (bar <= 16) { add(c.pos, 10, r, 0.68); add(c.pos + 10, 6, r, 0.60); continue; }
    if (isLight(bar)) {
      // buoyant Artcore sub groove matching the swung kick (1, 2&, 3&)
      add(c.pos, 6, r, 0.92);
      add(c.pos + 6, 4, r, 0.84);
      add(c.pos + 10, 6, r, 0.88);
      continue;
    }
    if (bar >= 33 && bar <= 40) {
      if (bar >= 37) add(c.pos, 16, r, 0.44); // gentle warm pedal returns halfway through AFTERIMAGE
      continue;
    }
    if (bar >= 41 && bar <= 47) {
      add(c.pos, 8, r, 0.72 + (bar - 41) * 0.03);
      add(c.pos + 8, 8, r, 0.76 + (bar - 41) * 0.03);
      continue;
    }
    if (bar === 48) { add(c.pos, 12, r, 0.88); continue; } // cuts cleanly at beat 4 silence
    if (bar === 61 || bar === 62) { add(c.pos, 16, r, 0.40); }
  }
  return out.sort((a, b) => a.pos - b.pos);
}

// Glass Arpeggio (dreamy shimmering plucks — source for SIGNAL CHAIN notes)
const ARP_WAVE = [0, 2, 4, 6, 7, 5, 3, 1, 0, 3, 5, 7, 6, 4, 2, 1];
const ARP_BLOOM = [0, 4, 2, 6, 3, 7, 5, 4, 1, 5, 3, 7, 6, 4, 5, 2];
const ACCENT_332 = new Set([0, 3, 6, 8, 11, 14]);
function range(a, b) { return Array.from({ length: b - a + 1 }, (_, i) => a + i); }
export const ARP_BARS = [...range(13, 16), ...range(25, 32), ...range(41, 48), ...range(49, 60)];

function arpPart() {
  const out = [];
  for (const bar of ARP_BARS) {
    const sparse = bar >= 13 && bar <= 16;
    const lush = bar >= 49 && bar <= 60;
    for (let s = 0; s < 16; s++) {
      if (bar === 48 && s >= 12) continue; // 1-beat silence
      if (sparse && s % 2) continue;       // gentle 8ths in GLOW
      const pos = stepOf(bar, s), tones = CHORD_SET[chordAt(pos).name].arp;
      const pat = lush ? ARP_BLOOM : ARP_WAVE;
      const accent = ACCENT_332.has(s);
      let vel = accent ? 0.76 : 0.48;
      if (sparse) vel *= 0.55 + (bar - 13) * 0.08;
      if (bar >= 41 && bar <= 48) vel *= 0.62 + (bar - 41) * 0.055;
      if (bar >= 57 && bar <= 60) vel *= 1.08;
      out.push({ pos, len: 1, midi: tones[pat[s]], vel: Math.min(1, vel), accent });
    }
  }
  return out;
}

// Swung Artcore Breakbeat Drums (146 BPM, 54% swing applied in renderer to odd 16th steps)
// Note: score `pos` stays on exact musical grid for deterministic chart sync.
function drumPart() {
  const kick = [], snare = [], hat = [], open = [], ride = [], crash = [], rim = [], tom = [];
  const hit = (arr, bar, step, vel = 1, extra = {}) => arr.push({ pos: stepOf(bar, step), vel, ...extra });

  // Light, driving Artcore break: kick on 1, 2& (step 6), 3& (step 10); crisp snare on 2 & 4 + light ghosts
  const artcoreBreak = (bar, { dense = false, filtered = false } = {}) => {
    const g = filtered ? 0.82 : 1;
    hit(kick, bar, 0, 1.0 * g);
    hit(kick, bar, 6, 0.72 * g);
    hit(kick, bar, 10, 0.88 * g);
    if (dense && bar % 2 === 0) hit(kick, bar, 14, 0.58 * g);

    hit(snare, bar, 4, 0.92 * g);
    hit(snare, bar, 12, 0.96 * g);
    // Airy ghost notes that give the breakbeat human push & swing
    for (const s of dense ? [3, 7, 9, 15] : [7, 9, 15]) {
      hit(snare, bar, s, (s === 9 ? 0.28 : 0.22) * g, { ghost: true });
    }
    for (let s = 0; s < 16; s++) {
      if (s === 2 || s === 10) { hit(open, bar, s, 0.34 * g); continue; }
      hit(hat, bar, s, (s % 4 === 0 ? 0.42 : s % 2 ? 0.20 : 0.30) * g);
    }
  };

  // Musical transition fill (clears last beat and rolls cleanly into next phrase)
  const fill = (bar, intensity = 1) => {
    for (const arr of [kick, snare, hat, open]) {
      for (let i = arr.length - 1; i >= 0; i--) {
        if (arr[i].pos >= stepOf(bar, 12) && arr[i].pos < stepOf(bar + 1)) arr.splice(i, 1);
      }
    }
    hit(snare, bar, 12, 0.78 * intensity, { roll: true });
    hit(tom, bar, 13, 0.66 * intensity, { tone: 1 });
    hit(snare, bar, 14, 0.82 * intensity, { roll: true });
    hit(tom, bar, 15, 0.76 * intensity, { tone: 2 });
    hit(snare, bar, 15.5, 0.70 * intensity, { roll: true });
  };

  // DAWN (1–8): completely drumless — pure space and felt piano

  // GLOW (9–16): filtered breakbeat wakes up gently (halftime weight in 9–12, fuller in 13–16)
  for (let bar = 9; bar <= 12; bar++) {
    hit(kick, bar, 0, 0.75); hit(kick, bar, 10, 0.62);
    hit(snare, bar, 8, 0.70);
    hit(snare, bar, 15, 0.20, { ghost: true });
    for (let s = 0; s < 16; s += 2) hit(hat, bar, s, s % 4 === 0 ? 0.32 : 0.20);
  }
  for (let bar = 13; bar <= 16; bar++) artcoreBreak(bar, { filtered: true });
  fill(16, 0.92);
  hit(crash, 9, 0, 0.42);

  // LIGHT A (17–32): full 146 BPM swung breakbeat
  for (let bar = 17; bar <= 32; bar++) {
    artcoreBreak(bar, { dense: bar >= 25 });
    if (bar >= 25) for (const s of [0, 4, 8, 12]) hit(ride, bar, s, 0.26);
  }
  fill(24, 0.9);
  fill(32, 0.72);
  for (const b of [17, 25]) hit(crash, b, 0, b === 17 ? 0.95 : 0.78);
  hit(crash, 21, 0, 0.55);
  hit(crash, 29, 0, 0.55);

  // AFTERIMAGE (33–40): drums thin to quarter-note shimmering ride + 3-step echo rimshots!
  hit(crash, 33, 0, 0.65);
  for (let bar = 33; bar <= 40; bar++) {
    for (const s of [0, 4, 8, 12]) hit(ride, bar, s, s === 0 ? 0.42 : 0.30);
    // 3-step echo rim pattern (mirrors the 3-step bell echo!)
    for (const s of [3, 6, 9, 12]) hit(rim, bar, s, s === 12 ? 0.42 : 0.30);
    if (bar >= 37) hit(kick, bar, 0, 0.46); // soft heartbeat returns in second half
  }

  // ASCENT (41–48): building pulse → 8th → 16th → 32nd snare roll → 1-beat SILENCE at 48.12!
  for (let bar = 41; bar <= 44; bar++) {
    hit(kick, bar, 0, 0.68 + (bar - 41) * 0.05);
    hit(kick, bar, 8, 0.62 + (bar - 41) * 0.05);
    hit(rim, bar, 4, 0.36); hit(rim, bar, 12, 0.42);
    for (let s = 0; s < 16; s += 2) hit(hat, bar, s, 0.28 + (bar - 41) * 0.03);
  }
  for (let bar = 45; bar <= 46; bar++) {
    for (const s of [0, 4, 8, 12]) hit(kick, bar, s, 0.78 + (bar - 45) * 0.06);
    for (let s = 0; s < 16; s += 2) hit(snare, bar, s, 0.30 + (bar - 45) * 0.16 + s * 0.012, { roll: true });
    for (let s = 0; s < 16; s += 2) hit(hat, bar, s, 0.34);
  }
  // Bar 47: 16th snare roll
  for (const s of [0, 4, 8, 12]) hit(kick, 47, s, 0.88);
  for (let s = 0; s < 16; s++) hit(snare, 47, s, 0.48 + s * 0.022, { roll: true });
  for (let s = 0; s < 16; s += 2) hit(hat, 47, s, 0.38);
  // Bar 48: 16th → 32nd crescendo across beats 1–3, then COMPLETE SILENCE on beat 4 (steps 12–15)!
  for (const s of [0, 4, 8]) hit(kick, 48, s, 0.94);
  for (let s = 0; s < 8; s++) hit(snare, 48, s, 0.64 + s * 0.025, { roll: true });
  for (let s = 8; s < 12; s += 0.5) hit(snare, 48, s, 0.80 + (s - 8) * 0.045, { roll: true });
  for (let s = 0; s < 12; s += 2) hit(hat, 48, s, 0.38);

  // LIGHT B (49–60): most radiant full breakbeat + sparkling ride throughout
  for (let bar = 49; bar <= 60; bar++) {
    artcoreBreak(bar, { dense: true });
    for (const s of [0, 4, 8, 12]) hit(ride, bar, s, bar >= 57 ? 0.38 : 0.30);
    if (bar >= 57) for (const s of [2, 6, 10, 14]) hit(ride, bar, s, 0.18);
  }
  fill(56, 1.0);
  // Gentle winding down in bar 60 beat 4 into FADE
  fill(60, 0.72);
  for (const b of [49, 53, 57]) hit(crash, b, 0, b === 49 ? 1.0 : 0.88);

  // FADE (61–64): one soft sunlit crash wash at 61.0, then pure quiet space
  hit(crash, 61, 0, 0.34);

  for (const k of [kick, snare, hat, open, ride, crash, rim, tom]) k.sort((a, b) => a.pos - b.pos);
  return { kick, snare, hat, open, ride, crash, rim, tom };
}

function fxPart() {
  return {
    risers: [
      { from: stepOf(15), to: stepOf(17), amount: 0.72 },
      { from: stepOf(45), to: stepOf(48, 12), amount: 1.0 },  // stops cleanly before the 1-beat silence!
      { from: stepOf(55), to: stepOf(57), amount: 0.65 },
    ],
    reverse: [
      { to: stepOf(4),  len: 4, soft: true },  // breath into the bar 4 B♭maj9 sunrise
      { to: stepOf(9),  len: 4, soft: true },
      { to: stepOf(17), len: 3, soft: false },
      { to: stepOf(25), len: 2, soft: true },
      { to: stepOf(48, 12), len: 2, soft: false }, // rises into the 1-beat inhale at 48.12
      { to: stepOf(57), len: 2, soft: false },
      { to: stepOf(61), len: 2, soft: true },
    ],
    impacts: [
      { pos: stepOf(17), size: 0.90 },
      { pos: stepOf(33), size: 0.55 },
      { pos: stepOf(49), size: 1.05 },
      { pos: stepOf(57), size: 0.85 },
      { pos: stepOf(61), size: 0.50 },
    ],
    // warm analog film hiss / air bed (subtle nostalgia texture in quiet passages)
    airBed: [
      [0, 0.0], [stepOf(1, 2), 0.009], [stepOf(8), 0.006], [stepOf(17), 0.0],
      [stepOf(33), 0.0], [stepOf(33, 4), 0.007], [stepOf(40), 0.005], [stepOf(42), 0.0],
      [stepOf(61), 0.0], [stepOf(61, 4), 0.009], [stepOf(65), 0.004],
    ],
    stutters: [], // AFTERLIGHT never glitches or stutters — smooth luminous continuity
    silence: { from: stepOf(48, 12), to: stepOf(49, 0) }, // bar 48 beat 4: inhaling the light
  };
}

export const AUTOMATION = {
  padCutoff: [
    [0, 820], [stepOf(4), 1600], [stepOf(8), 2100],
    [stepOf(9), 1500], [stepOf(16, 14), 3800],
    [stepOf(17), 4400], [stepOf(32, 16), 4600],
    [stepOf(33), 1900], [stepOf(40, 16), 2200],
    [stepOf(41), 2400], [stepOf(48, 12), 5400],
    [stepOf(49), 5800], [stepOf(57), 6600], [stepOf(60, 16), 5400],
    [stepOf(61), 1800], [stepOf(64), 1100], [stepOf(66), 700],
  ],
  padLevel: [
    [0, 0.24], [stepOf(3, 12), 0.34], [stepOf(4), 0.74], [stepOf(8), 0.78],
    [stepOf(9), 0.80], [stepOf(16), 0.92],
    [stepOf(17), 1.0], [stepOf(32, 16), 1.0],
    [stepOf(33), 0.72], [stepOf(40, 16), 0.72],
    [stepOf(41), 0.80], [stepOf(48, 12), 1.05],
    [stepOf(49), 1.02], [stepOf(57), 1.12], [stepOf(60, 16), 1.0],
    [stepOf(61), 0.68], [stepOf(64), 0.48], [stepOf(66), 0.0],
  ],
  arpCutoff: [
    [stepOf(13), 1200], [stepOf(16, 14), 4200],
    [stepOf(25), 3600], [stepOf(32, 16), 4800],
    [stepOf(41), 1800], [stepOf(48, 12), 6400],
    [stepOf(49), 5400], [stepOf(57), 6800], [stepOf(60, 16), 4200],
  ],
  // GLOW filtered breakbeat opens smoothly from 420 Hz → 2800 Hz across bars 9–16
  drumLowpass: [
    [stepOf(9), 420], [stepOf(12, 15), 1100], [stepOf(15), 2200], [stepOf(16, 12), 2800], [stepOf(17), 18000],
  ],
  // Dedicated tempo-synced piano echo send (3-step light-leak reflections)
  pianoEchoSend: [
    [0, 0.30], [stepOf(4), 0.34], [stepOf(9), 0.24],
    [stepOf(17), 0.16], [stepOf(33), 0.36], [stepOf(41), 0.24],
    [stepOf(48, 11), 0.0], [stepOf(49), 0.16], [stepOf(57), 0.22],
    [stepOf(61), 0.38], [stepOf(64), 0.42],
  ],
};

/** Kick positions used for gentle sidechain breathing (GLOW through LIGHT B). */
export function sidechainKicks(drums) {
  return drums.kick.filter(k => k.pos >= stepOf(9) && k.pos < stepOf(61)).map(k => k.pos);
}

let cache = null;
export function buildScore() {
  if (cache) return cache;
  const drums = drumPart();
  cache = {
    meta: { id: 'afterlight', title: 'AFTERLIGHT', bpm: BPM, key: KEY, bars: BARS, stepsPerBar: STEPS_PER_BAR, secPerStep: SEC_PER_STEP },
    sections: SECTIONS,
    chords: CHORDS,
    melody: MELODY,
    counter: COUNTER,
    bell: bellPart(),
    lastNote: LAST_NOTE,
    piano: pianoPart(),
    pad: padPart(),
    choir: choirPart(),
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
