// TRACK 04 — ZERO DIVISION : attack charts (NORMAL Lv7 · HARD Lv10 · EXPERT Lv12).
//
// Three charts authored independently (NORMAL is not HARD with things removed). Every hazard
// names the musical event it follows (`cue`, checked by checkSync against score.js). The core
// gimmick is the DIVISION ZONE (E2): the arena is cut into halves, quarters and eighths and whole
// cells become lethal on a kick, snare or impact. The cells a division leaves OPEN are marked from
// the start of its telegraph, so the player reads where to GO, not what to avoid.
//
// Fairness rules every chart keeps (validated in tools/validate-chart.mjs and the stage test):
//   - lethal area ≤ 75 % at every moment (a 3-of-4 or 6-of-8 division is never stacked with anything)
//   - every division leaves a cell ≥ 44 px on the smallest phone field (304×390 / 234×300)
//   - big divisions are telegraphed long: halves 4–5 beats, quarters and eighths 7–8 beats, so the
//     open cell is reachable from anywhere on the tallest field (checkEscape, 300 px/s)
//   - no cut is a screen shake or a flash: a division line is drawn, then a cell fills
//
// Positions: at = [bar, step]; DIVISION bars 49–64 are 7/8 (14 steps: groups 0·6·10) and
// 5/8 (10 steps: groups 0·6). Normalised arena x, y ∈ [0, 1].

const H = [0], V = [90];

// ------------------------------------------------------------------ cells
/** Normalised rectangle [x0, y0, x1, y1] → zone fields. */
const rectOf = ([x0, y0, x1, y1]) => ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 });
export const HALF = { L: [0, 0, 0.5, 1], R: [0.5, 0, 1, 1], T: [0, 0, 1, 0.5], B: [0, 0.5, 1, 1] };
export const QUAD = { TL: [0, 0, 0.5, 0.5], TR: [0.5, 0, 1, 0.5], BL: [0, 0.5, 0.5, 1], BR: [0.5, 0.5, 1, 1] };
/** 8-way grid: 4 columns × 2 rows. */
export const EIGHTH = (i, j) => [i / 4, j / 2, (i + 1) / 4, (j + 1) / 2];
const ALL8 = [0, 1, 2, 3].flatMap(i => [0, 1].map(j => [i, j]));
/** The quadrants other than `open` (3 lethal cells = 75 %). */
const quadsBut = open => Object.entries(QUAD).filter(([k]) => k !== open).map(([, r]) => r);
/** The eighths other than the two `open` cells (6 lethal cells = 75 %). */
const eighthsBut = (...open) => ALL8.filter(([i, j]) => !open.some(([a, b]) => a === i && b === j)).map(([i, j]) => EIGHTH(i, j));

function author() {
  const ev = [];
  let gid = 0;
  const api = {
    ev,
    /**
     * One division: every rectangle becomes a lethal cell at the same moment. Rectangles are
     * where the cells are AT THE HIT; a sliding division (`move`, arena units per beat) is placed
     * back along its path, because zones move from the start of their telegraph.
     */
    division(bar, step, rects, o = {}) {
      const group = o.group ?? `div${++gid}`, warn = o.warn ?? 4, mv = o.move;
      for (const r of rects) {
        const z = rectOf(r);
        if (mv) { z.x -= mv.dx * warn; z.y -= mv.dy * warn; }
        ev.push({ type: 'block', at: [bar, step], ...z, warn, dur: 1, cue: 'kick', ...o, group });
      }
      return group;
    },
    laser: (bar, step, x, y, angles, o = {}) => ev.push({ type: 'laser', at: [bar, step], x, y, angles, warn: 2.5, dur: 0.4, width: 9, cue: 'snare', ...o }),
    block: (bar, step, x, y, size, o = {}) => ev.push({ type: 'block', at: [bar, step], x, y, size, warn: 2.5, dur: 0.5, cue: 'snare', ...o }),
    /** PHASE BREAK beam: a static kick laser the player dashes across (rhythm.js finds it). */
    phase: (bar, step, y, o = {}) => ev.push({ type: 'laser', at: [bar, step], x: 0.5, y, angles: H, warn: 2.75, dur: 0.5, width: 11, cue: 'kick', phase: true, ...o }),
    pulse: (bar, step, strength = 0.4, o = {}) => ev.push({ type: 'pulse', at: [bar, step], strength, cue: 'none', ...o }),
  };
  return api;
}

// ================================================================== NORMAL (Lv 7)
// At most four cells. One division at a time, each held for a beat, telegraphed 4–8 beats.
// Lasers only ever run along the division lines (x = ½ or y = ½).
export function normalChart() {
  const { ev, division, laser, phase, pulse } = author();
  // INIT 1–8: no attacks — the light, the split piano. The 4-way grid is only previewed (presentation).
  [[1, 0], [3, 0], [5, 0], [7, 0]].forEach(([b, s]) => pulse(b, s, 0.25));

  // QUOTIENT 9–24: one line cuts the field — halves on the kick, two bars apart
  const halves = ['L', 'R', 'T', 'B', 'R', 'L', 'B', 'T'];
  halves.forEach((side, i) => {
    const bar = 9 + 2 * i;
    division(bar, 0, [HALF[side]], { warn: side === 'T' || side === 'B' ? 5 : 4, cue: bar === 9 ? 'impact' : 'kick' });
  });
  // the split line itself on the clap (beat 4) of the bar between
  for (const bar of [14, 16, 18, 20, 22]) laser(bar, 12, 0.5, 0.5, bar % 4 ? V : H, { warn: 2.75 });

  // REMAINDER 25–32: the rising line holds on 25 · 27 · 29; between them three quarters fall
  // and one remains — find it
  division(26, 0, quadsBut('BR'), { warn: 8 });
  division(28, 0, quadsBut('TL'), { warn: 8 });
  division(30, 0, quadsBut('TR'), { warn: 8 });
  laser(31, 12, 0.5, 0.5, H, { cue: 'stutter', warn: 3 });

  // DIVIDE 33–48 (drop A): the quarters rotate around the centre
  division(33, 0, quadsBut('BL'), { warn: 8, cue: 'impact' });
  laser(34, 12, 0.5, 0.5, V, { warn: 3 });
  division(35, 0, [HALF.T], { warn: 5 });
  phase(37, 0, 0.62);
  division(39, 0, quadsBut('TR'), { warn: 8 });
  laser(40, 12, 0.5, 0.5, H, { warn: 3 });
  division(41, 0, [HALF.R], { warn: 4, cue: 'impact' });
  division(43, 0, quadsBut('TL'), { warn: 8 });
  phase(45, 0, 0.38);
  division(47, 0, [HALF.B], { warn: 5 });

  // DIVISION 49–64 (7/8 + 5/8): halves on each 7/8 downbeat, the line on the 5/8 snare
  const odd = ['R', 'L', 'B', 'T', 'L', 'R', 'T'];
  odd.forEach((side, i) => {
    const bar = 49 + 2 * i;
    division(bar, 0, [HALF[side]], { warn: side === 'T' || side === 'B' ? 5 : 4, cue: bar === 49 ? 'impact' : 'kick' });
    if (i % 2) laser(bar + 1, 6, 0.5, 0.5, side === 'L' || side === 'R' ? V : H, { warn: 3 });
  });

  // NULL 65–72: nothing to dodge.
  pulse(65, 0, 0.3);

  // ZERO 73–92 (drop B): 2 → 4, then the cells go out one by one (reassembly)
  division(73, 0, [HALF.L], { warn: 4, cue: 'impact' });
  division(75, 0, [HALF.T], { warn: 5 });
  phase(77, 0, 0.6);
  division(79, 0, quadsBut('BL'), { warn: 8 });
  division(81, 0, quadsBut('TR'), { warn: 8, cue: 'impact' });
  division(83, 0, quadsBut('BR'), { warn: 8 });
  // climax: 85 is a HOLD (the D5 S gathers from); then two cells (86), one cell (87), none (88:
  // S whole) — the field is whole again
  division(86, 0, [QUAD.TL, QUAD.BR], { warn: 6 });
  division(87, 0, [QUAD.TR], { warn: 5 });
  phase(89, 0, 0.42);
  laser(90, 12, 0.5, 0.5, V, { warn: 3 });
  return ev;
}

// ================================================================== HARD (Lv 10)
// Eighths, compound rhythm: divisions on the kick AND counter-cuts on the snare; quarters slide.
export function hardChart() {
  const { ev, division, laser, block, phase, pulse } = author();
  [[1, 0], [3, 0], [5, 0], [7, 0]].forEach(([b, s]) => pulse(b, s, 0.3));
  // INIT 5–8: the half-time snare draws the first line
  laser(6, 8, 0.5, 0.5, V, { warn: 3 });
  laser(8, 8, 0.5, 0.5, H, { warn: 3 });

  // QUOTIENT: halves on the bar, the opposite line on the clap
  ['L', 'T', 'R', 'B', 'L', 'B', 'R', 'T'].forEach((side, i) => {
    const bar = 9 + 2 * i;
    division(bar, 0, [HALF[side]], { warn: side === 'T' || side === 'B' ? 5 : 4, cue: bar === 9 ? 'impact' : 'kick' });
    if (bar >= 13) laser(bar, 12, side === 'L' || side === 'R' ? 0.5 : 0.25, 0.5, side === 'L' || side === 'R' ? H : V, { warn: 2 });
  });
  for (const bar of [18, 20, 22, 24]) block(bar, 4, bar % 4 ? 0.25 : 0.75, 0.25, 0.14, { warn: 2 });

  // REMAINDER: holds on 25 · 27; a quarter remains, then an eighth pair remains
  division(26, 0, quadsBut('TR'), { warn: 8 });
  division(28, 0, quadsBut('BL'), { warn: 8 });
  phase(29, 0, 0.5);
  division(30, 0, eighthsBut([1, 1], [2, 0]), { warn: 8 });
  laser(31, 12, 0.5, 0.5, V, { cue: 'stutter', warn: 2.5 });
  laser(32, 12, 0.5, 0.5, H, { cue: 'stutter', warn: 2.5 });

  // DIVIDE: quarters slide past each other, eighths on the impacts
  division(33, 0, eighthsBut([0, 1], [3, 0]), { warn: 8, cue: 'impact' });
  laser(34, 4, 0.5, 0.5, V, { warn: 2 });
  laser(34, 12, 0.5, 0.5, H, { warn: 2 });
  division(35, 0, [HALF.L], { warn: 4 });
  phase(37, 0, 0.6);
  division(39, 0, quadsBut('BR'), { warn: 8 });
  block(40, 4, 0.25, 0.75, 0.16, { warn: 2 });
  division(41, 0, eighthsBut([1, 0], [2, 1]), { warn: 8, cue: 'impact' });
  phase(43, 0, 0.4);
  division(45, 0, quadsBut('TL'), { warn: 8 });
  laser(46, 12, 0.5, 0.5, V, { warn: 2 });
  division(47, 10, [HALF.T], { warn: 5 });

  // DIVISION: an eighth division per 7/8 bar on the downbeat; the 5/8 snare cuts a line
  const pairs = [[[0, 1], [3, 0]], [[1, 0], [2, 1]], [[0, 0], [3, 1]], [[1, 1], [2, 0]], [[0, 1], [2, 0]], [[1, 0], [3, 1]], [[0, 0], [2, 1]]];
  pairs.forEach((open, i) => {
    const bar = 49 + 2 * i;
    division(bar, 0, eighthsBut(...open), { warn: 8, cue: bar === 49 ? 'impact' : 'kick' });
    laser(bar + 1, 6, (open[0][0] + open[1][0] + 1) / 8, 0.5, V, { warn: 2, width: 7 });
  });
  phase(63, 0, 0.5);

  pulse(65, 0, 0.3);
  // ZERO: 2 → 4 → 8, then reassembly
  division(73, 0, [HALF.R], { warn: 4, cue: 'impact' });
  laser(74, 12, 0.25, 0.5, V, { warn: 2 });
  division(75, 0, quadsBut('TR'), { warn: 8 });
  phase(77, 0, 0.62);
  division(79, 0, eighthsBut([0, 0], [3, 1]), { warn: 8 });
  division(81, 0, eighthsBut([2, 0], [1, 1]), { warn: 8, cue: 'impact' });
  division(83, 0, eighthsBut([3, 0], [0, 1]), { warn: 8 });
  // climax: 85 is a HOLD; then 4 → 2 → 1 cells, fewer every half bar — the field closes for 88
  division(86, 0, [EIGHTH(0, 0), EIGHTH(1, 1), EIGHTH(2, 0), EIGHTH(3, 1)], { warn: 7 });
  division(86, 8, [EIGHTH(0, 1), EIGHTH(3, 0)], { warn: 5 });
  division(87, 0, [EIGHTH(1, 1)], { warn: 4 });
  phase(89, 0, 0.4);
  laser(90, 12, 0.5, 0.5, H, { warn: 2 });
  return ev;
}

// ================================================================== EXPERT (Lv 12)
// The safe cell moves: divisions slide while lethal, quarters chase each other, the snare cuts.
export function expertChart() {
  const { ev, division, laser, block, phase, pulse } = author();
  [[1, 0], [3, 0]].forEach(([b, s]) => pulse(b, s, 0.3));
  laser(5, 8, 0.5, 0.5, V, { warn: 2.5 });
  laser(6, 8, 0.5, 0.5, H, { warn: 2.5 });
  laser(7, 8, 0.25, 0.5, V, { warn: 2.5 });
  laser(8, 8, 0.75, 0.5, V, { warn: 2.5 });

  // QUOTIENT: halves whose line drifts while they are lethal
  ['L', 'B', 'R', 'T', 'L', 'T', 'R', 'B'].forEach((side, i) => {
    const bar = 9 + 2 * i, horiz = side === 'L' || side === 'R';
    const drift = horiz ? { dx: side === 'L' ? -0.05 : 0.05, dy: 0 } : { dx: 0, dy: side === 'T' ? -0.05 : 0.05 };
    division(bar, 0, [HALF[side]], { warn: horiz ? 4 : 5, dur: 1.5, move: drift, cue: bar === 9 ? 'impact' : 'kick' });
  });
  for (let bar = 13; bar <= 24; bar++) {
    if (bar % 2 === 0) laser(bar, 4, bar % 4 ? 0.3 : 0.7, 0.5, V, { warn: 1.75, width: 7 });
    else laser(bar, 12, 0.5, bar % 4 === 1 ? 0.7 : 0.3, H, { warn: 1.75, width: 7 });
  }

  // REMAINDER: holds on 25 · 29; the remaining quarter, then a sliding remainder column
  division(26, 0, quadsBut('BL'), { warn: 8 });
  division(28, 0, quadsBut('TR'), { warn: 8 });
  // a column 0.27 wide stays open and slides right while the rest is lethal (2 beats)
  // (the outer edges reach past the field so no sliver opens behind the slide)
  division(30, 0, [[-0.2, 0, 0.35, 1], [0.62, 0, 1.2, 1]], { warn: 8, dur: 2, move: { dx: 0.02, dy: 0 } });
  laser(31, 12, 0.5, 0.5, V, { cue: 'stutter', warn: 2 });
  laser(32, 12, 0.5, 0.5, H, { cue: 'stutter', warn: 2 });

  // DIVIDE: eighths, sliding quarters
  division(33, 0, eighthsBut([1, 1], [2, 0]), { warn: 8, cue: 'impact' });
  laser(34, 4, 0.25, 0.5, V, { warn: 1.75 });
  laser(34, 12, 0.75, 0.5, V, { warn: 1.75 });
  division(35, 0, [QUAD.TL, QUAD.BR], { warn: 6, dur: 2, move: { dx: 0.03, dy: 0 } });
  phase(37, 0, 0.62);
  division(39, 0, eighthsBut([0, 0], [3, 1]), { warn: 8 });
  block(40, 4, 0.75, 0.25, 0.15, { warn: 1.75 });
  division(41, 0, quadsBut('BL'), { warn: 8, cue: 'impact' });
  phase(43, 0, 0.38);
  division(45, 0, eighthsBut([2, 1], [1, 0]), { warn: 8 });
  // (46 is a SIGNAL CHAIN across the middle: one cut only, on the first clap)
  laser(46, 4, 0.5, 0.5, H, { warn: 1.75 });
  phase(47, 0, 0.6);

  // DIVISION: an eighth division on every 7/8 downbeat, a moving cut on every 5/8 snare
  // (its own open pairs: none repeats HARD's division on the same bar)
  const pairs = [[[2, 0], [0, 1]], [[3, 1], [1, 0]], [[1, 1], [3, 0]], [[0, 0], [2, 1]], [[3, 0], [1, 1]], [[2, 1], [0, 0]], [[3, 1], [1, 0]]];
  pairs.forEach((open, i) => {
    const bar = 49 + 2 * i;
    division(bar, 0, eighthsBut(...open), { warn: 8, cue: bar === 49 ? 'impact' : 'kick' });
    // (62's cut is left out: the walk to 63's PHASE BREAK beam starts there)
    if (bar + 1 === 56) phase(56, 0, 0.5);
    else if (bar + 1 !== 62) laser(bar + 1, 6, 0.5, i % 2 ? 0.3 : 0.7, H, { warn: 1.75, width: 7, slide: { dx: 0, dy: i % 2 ? 0.2 : -0.2 } });
  });
  phase(63, 0, 0.5);

  pulse(65, 0, 0.3);
  // ZERO: the safe cell travels, then everything reassembles
  division(73, 0, [HALF.L], { warn: 4, dur: 2, move: { dx: -0.04, dy: 0 }, cue: 'impact' });
  laser(74, 4, 0.75, 0.5, V, { warn: 1.75 });
  laser(74, 12, 0.5, 0.5, H, { warn: 1.75 });
  division(75, 0, eighthsBut([1, 1], [2, 0]), { warn: 8 });
  phase(77, 0, 0.6);
  division(79, 0, [[-0.2, 0, 0.365, 1], [0.635, 0, 1.2, 1]], { warn: 8, dur: 2, move: { dx: 0.025, dy: 0 } });
  division(81, 0, eighthsBut([0, 1], [3, 0]), { warn: 8, cue: 'impact' });
  phase(83, 0, 0.4);
  // climax: 85 is a HOLD; then 6 → 4 → 2 cells, every half bar, and 88 is whole
  division(86, 0, eighthsBut([1, 0], [2, 1]), { warn: 8 });
  division(86, 8, [EIGHTH(0, 0), EIGHTH(3, 1), EIGHTH(0, 1), EIGHTH(3, 0)], { warn: 5 });
  division(87, 0, [EIGHTH(1, 1), EIGHTH(2, 0)], { warn: 4 });
  phase(89, 0, 0.42);
  laser(90, 4, 0.3, 0.5, V, { warn: 1.75 });
  laser(90, 12, 0.7, 0.5, V, { warn: 1.75 });
  laser(91, 12, 0.5, 0.5, H, { warn: 1.75 });
  return ev;
}

export const CHARTS = { normal: normalChart, hard: hardChart, expert: expertChart };
