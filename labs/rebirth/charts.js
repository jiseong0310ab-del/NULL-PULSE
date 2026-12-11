// RE:BIRTH lab test charts (card RB1-05). Three short 120 BPM charts that cover TAP, CHORD, HOLD,
// TRACE and STREAM. They are lab material only: never registered as tracks, never scored as records.
// tests/rebirth-lab.test.mjs runs every chart through the ergonomics validator.
export const LAB_BPM = 120;
export const BEAT = 60000 / LAB_BPM;          // 500 ms
export const BAR = BEAT * 4;                  // 2000 ms
export const LEAD_IN = 2 * BAR;               // first note after two count-in bars

/** Small chart builder: times in beats from LEAD_IN, positions in the 16:9 play rect. */
function builder(meta) {
  const notes = []; let id = 0;
  const T = b => Math.round(LEAD_IN + b * BEAT);
  const api = {
    tap(b, x, y, hand, role = 'rhythm') { const n = { id: ++id, type: 'tap', t: T(b), x, y, hand, role }; notes.push(n); return n; },
    chord(b, l, r, role = 'accent') {
      const a = api.tap(b, l[0], l[1], 'L', role), c = api.tap(b, r[0], r[1], 'R', role);
      notes.push({ id: ++id, type: 'chord', t: T(b), members: [a.id, c.id] });
    },
    hold(b, beats, x, y, hand, role = 'sustain') { notes.push({ id: ++id, type: 'hold', t: T(b), end: T(b + beats), x, y, hand, role }); },
    trace(b, pts, hand, ticks = [], role = 'melody') {
      notes.push({ id: ++id, type: 'trace', t: T(b + pts[0][2]), path: pts.map(([x, y, db]) => [x, y, T(b + db)]), ticks: ticks.map(db => T(b + db)), hand, role });
    },
    stream(b, pts, hand, role = 'texture') {
      notes.push({ id: ++id, type: 'stream', t: T(b + pts[0][2]), points: pts.map(([x, y, db]) => [x, y, T(b + db)]), hand, role });
    },
    done(lengthBeats) {
      return Object.freeze({
        schema: 'np-chart-3', chartVersion: meta.id, title: meta.title, label: meta.label, difficulty: meta.difficulty,
        tempo: { bpm: LAB_BPM, beatsPerBar: 4 }, playfield: { aspect: '16:9', stance: 'H' },
        durationMs: T(lengthBeats) + BAR, notes,
        meta: { lab: true, focus: meta.focus },
      });
    },
  };
  return api;
}

// Hand zones (C §2.3): left x < 0.4, right x > 0.6. Rows avoid the top 15 % band.
const L = { hi: [0.22, 0.34], mid: [0.18, 0.55], lo: [0.26, 0.76], out: [0.12, 0.62] };
const R = { hi: [0.78, 0.34], mid: [0.82, 0.55], lo: [0.74, 0.76], out: [0.88, 0.62] };

/** 1. BASICS (NORMAL): one note type at a time, two bars each, then a mix. */
function basics() {
  const c = builder({ id: 'lab-basics', title: 'BASICS', label: '기초', difficulty: 'normal', focus: 'TAP → CHORD → HOLD → STREAM → TRACE' });
  // TAP: alternate hands on the beat.
  const taps = [L.mid, R.mid, L.lo, R.lo, L.hi, R.hi, L.mid, R.mid];
  taps.forEach((p, i) => c.tap(i, p[0], p[1], i % 2 ? 'R' : 'L'));
  // CHORD: both thumbs together on beats 1 and 3.
  for (let i = 0; i < 4; i++) c.chord(8 + i * 2, i % 2 ? L.lo : L.mid, i % 2 ? R.lo : R.mid);
  // HOLD: one hand sustains, the other keeps time.
  c.hold(16, 3, ...L.mid, 'L'); c.tap(17, ...R.mid, 'R'); c.tap(18, ...R.lo, 'R');
  c.hold(20, 3, ...R.mid, 'R'); c.tap(21, ...L.mid, 'L'); c.tap(22, ...L.lo, 'L');
  // STREAM: slide through a short line of points (no lift needed).
  c.stream(24, [[0.62, 0.40, 0], [0.70, 0.48, 0.5], [0.78, 0.56, 1], [0.86, 0.64, 1.5]], 'R');
  c.tap(26, ...L.mid, 'L');
  c.stream(28, [[0.38, 0.40, 0], [0.30, 0.48, 0.5], [0.22, 0.56, 1], [0.14, 0.64, 1.5]], 'L');
  c.tap(30, ...R.mid, 'R');
  // TRACE: follow a short path (NORMAL keeps traces at or under 1200 ms).
  c.trace(32, [[0.20, 0.30, 0], [0.28, 0.48, 1], [0.24, 0.66, 2]], 'L');
  c.tap(35, ...R.mid, 'R');
  c.trace(36, [[0.80, 0.30, 0], [0.72, 0.48, 1], [0.76, 0.66, 2]], 'R');
  c.tap(39, ...L.mid, 'L');
  // Mix to close.
  c.chord(40, L.mid, R.mid); c.tap(41, ...L.lo, 'L'); c.tap(42, ...R.lo, 'R'); c.chord(44, L.hi, R.hi);
  return c.done(46);
}

/** 2. FLOW (HARD): longer TRACE shapes with the other thumb tapping; judged ticks on one trace. */
function flow() {
  const c = builder({ id: 'lab-flow', title: 'FLOW', label: '흐름', difficulty: 'hard', focus: 'TRACE + STREAM with the free thumb on the beat' });
  c.trace(0, [[0.14, 0.30, 0], [0.24, 0.45, 1], [0.18, 0.60, 2], [0.28, 0.75, 3]], 'L', [1, 2]);
  for (let b = 0.5; b < 4; b += 1) c.tap(b, ...(b % 2 < 1 ? R.mid : R.lo), 'R');
  c.trace(4, [[0.86, 0.30, 0], [0.76, 0.45, 1], [0.82, 0.60, 2], [0.72, 0.75, 3]], 'R');
  for (let b = 4.5; b < 8; b += 1) c.tap(b, ...(b % 2 < 1 ? L.mid : L.lo), 'L');
  c.stream(8, [[0.64, 0.30, 0], [0.70, 0.38, 0.25], [0.76, 0.46, 0.5], [0.82, 0.54, 0.75], [0.86, 0.62, 1], [0.82, 0.70, 1.25], [0.76, 0.78, 1.5]], 'R');
  c.hold(8, 2, ...L.mid, 'L');
  c.stream(10.5, [[0.36, 0.30, 0], [0.30, 0.38, 0.25], [0.24, 0.46, 0.5], [0.18, 0.54, 0.75], [0.14, 0.62, 1], [0.18, 0.70, 1.25], [0.24, 0.78, 1.5]], 'L');
  c.tap(10.5, ...R.mid, 'R'); c.tap(11.5, ...R.hi, 'R');
  // Both thumbs trace in mirror.
  c.trace(13, [[0.30, 0.30, 0], [0.18, 0.50, 1.5], [0.30, 0.72, 3]], 'L');
  c.trace(13, [[0.70, 0.30, 0], [0.82, 0.50, 1.5], [0.70, 0.72, 3]], 'R');
  c.tap(16.5, ...R.lo, 'R');
  c.chord(17, L.mid, R.mid);
  for (let b = 18; b < 22; b += 0.5) c.tap(b, ...(b % 1 ? R.mid : L.mid), b % 1 ? 'R' : 'L');
  c.chord(22, L.lo, R.lo);
  return c.done(24);
}

/** 3. HANDS (HARD): CHORD shapes, HOLD under taps, sixteenth-feel alternation. */
function hands() {
  const c = builder({ id: 'lab-hands', title: 'HANDS', label: '양손', difficulty: 'hard', focus: 'CHORD + HOLD under taps + fast alternation' });
  for (let i = 0; i < 4; i++) { c.chord(i * 2, L.mid, R.mid); c.tap(i * 2 + 1, ...(i % 2 ? L.lo : R.lo), i % 2 ? 'L' : 'R'); }
  c.hold(8, 4, ...L.mid, 'L');
  [R.hi, R.mid, R.lo, R.mid, R.hi, R.mid, R.lo].forEach((p, i) => c.tap(8.5 + i * 0.5, p[0], p[1], 'R'));
  c.hold(13, 4, ...R.mid, 'R');
  [L.hi, L.mid, L.lo, L.mid, L.hi, L.mid, L.lo].forEach((p, i) => c.tap(13.5 + i * 0.5, p[0], p[1], 'L'));
  // Alternation at 4 per beat... kept to 8th notes per hand (16ths overall).
  for (let i = 0; i < 16; i++) { const left = i % 2 === 0; c.tap(18 + i * 0.25, ...(left ? (i % 4 ? L.lo : L.mid) : (i % 4 === 1 ? R.mid : R.lo)), left ? 'L' : 'R'); }
  c.chord(22, L.hi, R.hi); c.chord(23, L.lo, R.lo);
  c.hold(24, 2, ...L.lo, 'L'); c.hold(24, 2, ...R.lo, 'R');
  c.chord(27, L.mid, R.mid);
  return c.done(28);
}

export const LAB_CHARTS = Object.freeze([basics(), flow(), hands()]);
