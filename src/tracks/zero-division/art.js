// TRACK 04 — ZERO DIVISION : album cover, library backdrop and result posters ("RECURSIVE FRACTURE").
//
// Painted with the shared pen API (src/render/pen.js) so the same code draws the live canvas, the
// poster tools and SVG. Swiss: black ground, white rules, one electric blue (#2F5BFF).
//
//   album     the square is divided recursively (a quadtree spiral, five levels); a large ÷
//             is fractured along the cover's centre line, its left half slipped up; the two points
//             of the ÷ and the last cell of the spiral (the remainder) are the only blue
//   backdrop  the library field divides once per beat (½, ¼, ⅛, 1/16 of one corner) and resets
//             on the bar; a large wire ÷ rests on the right
//   result    the ÷ reassembled as far as the run stayed in sync — one piece per quarter of
//             SYNC RATE, in the order of S (D F A G). S: whole, the grid resolved to one frame.
//             A: whole, the bar slightly slipped. B: three pieces, the bar parted. C: two pieces,
//             the grid still cut. F: "DIV/0", the pieces scattered over a broken grid. Practice:
//             wire outline only.
import { INK, PAPER, clamp, hash } from '../../render/motifs.js';
import * as V from '../../render/motion.js';
import { MANIFEST } from './manifest.js';

const BLUE = MANIFEST.theme.accent;
const PI = Math.PI;
const h01 = (...x) => Math.abs(hash(...x));

/** Quadtree spiral cells into one corner: [x0, y0, x1, y1] per level, deepest last. */
function spiral(x, y, w, h, depth, seed = 0) {
  const order = [[1, 1], [0, 1], [0, 0], [1, 0]];
  let c = [x, y, x + w, y + h];
  const out = [c];
  for (let i = 0; i < depth; i++) {
    const [x0, y0, x1, y1] = c, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, [qx, qy] = order[(seed + i) % 4];
    c = [qx ? mx : x0, qy ? my : y0, qx ? x1 : mx, qy ? y1 : my];
    out.push(c);
  }
  return out;
}
function cuts(p, cells, { stroke = PAPER, width = 1, alpha = 0.4, upto = Infinity, slip = 0 } = {}) {
  for (let i = 0; i < Math.min(cells.length - 1, upto); i++) {
    const [x0, y0, x1, y1] = cells[i], mx = (x0 + x1) / 2, my = (y0 + y1) / 2, a = alpha * (1 - i * 0.09), w = Math.max(1, width * (1 - i * 0.12));
    p.line(x0, my + slip, x1, my + slip, { stroke, width: w, alpha: a });
    p.line(mx + slip, y0, mx + slip, y1, { stroke, width: w, alpha: a });
  }
}
/**
 * The ÷: `parts` pieces of four in the order of S (D upper point, F left bar, A right bar,
 * G lower point). `open` parts the two halves of the bar, `slip` drops the right half.
 */
function divide(p, cx, cy, size, { fill = PAPER, dot = BLUE, parts = 4, open = 0, slip = 0, wire = false, width = 1, scatter = 0, seed = 0 } = {}) {
  const bh = size * 0.13, r = size * 0.11, dy = size * 0.36, half = size / 2;
  const sc = i => scatter ? [(h01(seed, i, 1) - 0.5) * size * scatter, (h01(seed, i, 2) - 0.3) * size * scatter] : [0, 0];
  const o = c => (wire ? { stroke: c, width } : { fill: c });
  if (parts >= 1) { const [x, y] = sc(0); p.disc(cx + x, cy - dy + y, r, o(dot)); }
  if (parts >= 2) { const [x, y] = sc(1); p.rect(cx - half - open + x, cy - bh / 2 + y, half, bh, o(fill)); }
  if (parts >= 3) { const [x, y] = sc(2); p.rect(cx + open + x, cy - bh / 2 + slip + y, half, bh, o(fill)); }
  if (parts >= 4) { const [x, y] = sc(3); p.disc(cx + x, cy + dy + y, r, o(dot)); }
}
function cropMarks(p, x, y, w, h, len, { fill = PAPER, width = 1 } = {}) {
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    p.rect(cx, cy, sx * len, sy * width, { fill }); p.rect(cx, cy, sx * width, sy * len, { fill });
  }
}

/** Square cover. o: live preview state ({ bass, beat }). */
function album(p, S, t = 1e9, o = {}) {
  const k = V.expoOut(clamp(t / 1.1, 0, 1)), bass = o.bass ?? 0, lw = Math.max(1, S / 520);
  p.rect(0, 0, S, S, { fill: INK });
  for (let i = 1; i < 12; i++) p.rect(S * i / 12, 0, 1, S, { fill: PAPER, alpha: 0.045 });
  // recursion: the square divided five times, spiralling into its centre-left with progressive blue depth echo
  const cells = spiral(S * 0.04, S * 0.04, S * 0.92, S * 0.92, 5, 0);
  if (k > 0.35) {
    for (const [idx, a] of [[3, 0.10], [4, 0.22]]) {
      const c = cells[idx];
      p.rect(c[0], c[1], c[2] - c[0], c[3] - c[1], { fill: BLUE, alpha: a * k });
    }
  }
  cuts(p, cells, { width: lw * 2, alpha: 0.52, upto: Math.ceil(5 * k) });
  // the deepest cell is the solid blue square on the field (the remainder)
  const d = cells.at(-1);
  if (k >= 1) p.rect(d[0], d[1], d[2] - d[0], d[3] - d[1], { fill: BLUE });
  // the ÷, fractured along the cover's vertical centre: the left half slips up (theme slip)
  const size = S * 0.5 * (1 + bass * 0.03), cx = S * 0.5, cy = S * 0.5, slip = S * 0.028 * k;
  p.group({ clip: [0, 0, S / 2, S], translate: [0, -slip] }, q => divide(q, cx, cy, size, { fill: PAPER }));
  p.group({ clip: [S / 2, 0, S / 2, S] }, q => divide(q, cx, cy, size, { fill: PAPER }));
  p.rect(S / 2 - lw / 2, 0, lw, S, { fill: PAPER, alpha: 0.72 });
  // 7/8 (3+2+2) and 5/8 (3+2) fracture meter ticks along the vertical fault seam
  const ticks = [0, 3, 5, 7, 10, 12];
  for (let i = 0; i < ticks.length; i++) {
    const ty = S * (0.14 + (ticks[i] / 12) * 0.72);
    const major = i === 0 || i === 3;
    const len = S * (major ? 0.028 : 0.015);
    p.rect(S / 2 - len, ty, len * 2, major ? lw * 1.8 : lw, { fill: major ? BLUE : PAPER, alpha: major ? 0.95 : 0.5 });
  }
  // lettering
  const size1 = S * 0.12;
  p.word('ZERO', S * 0.06, S * 0.055, size1, { fill: PAPER, aspect: 0.66 });
  p.word('DIVISION', S * 0.06, S * 0.055 + size1 + S * 0.018, size1 * 0.78, { fill: PAPER, mode: 'stencil', gap: S * 0.005, aspect: 0.66 });
  p.word('04', S * 0.95, S * 0.78, S * 0.17, { align: 'right', fill: PAPER, mode: 'wire', width: Math.max(1, S / 420) });
  cropMarks(p, S * 0.035, S * 0.035, S * 0.93, S * 0.93, S * 0.035, { fill: PAPER, width: Math.max(1, S / 320) });
  p.micro('NULL//PULSE  TR.04  180 BPM  Dm · D DORIAN  02:02.7', S * 0.06, S * 0.955, { size: S * 0.018, fill: PAPER, alpha: 0.85 });
  p.micro('GLITCH HARDCORE / ARTCORE  ·  4/4 7/8 5/8', S * 0.975, S * 0.5, { size: S * 0.016, fill: PAPER, rotate: PI / 2, alpha: 0.7, align: 'center' });
  p.micro('R = S ÷ 0  ·  7/8 ∥ 5/8', d[2] + S * 0.012, d[3] - S * 0.004, { size: S * 0.015, fill: PAPER, alpha: 0.84 });
}

/** Library backdrop: one division per beat into a corner, reset each bar. o: { beat, live, bass, enter } */
function backdrop(p, W, H, t, o = {}) {
  const beat = o.beat ?? 0, live = o.live ?? 0, k = V.expoOut(clamp((o.enter ?? 1e9) / 0.8, 0, 1));
  p.rect(0, 0, W, H, { fill: INK });
  for (let i = 1; i < 8; i++) p.rect(W * i / 8, 0, 1, H, { fill: PAPER, alpha: 0.035 });
  const bar = Math.floor(beat / 4), depth = 1 + Math.floor(beat) % 4, phase = beat - Math.floor(beat);
  const cells = spiral(0, 0, W, H, 5, bar % 4);
  cuts(p, cells, { width: 1.5, alpha: (0.1 + 0.08 * live) * k, upto: 5 });
  // this beat's cut, brighter, growing from its centre
  const c = cells[depth - 1], [x0, y0, x1, y1] = c, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, g = V.expoOut(clamp(phase / 0.25, 0, 1)) * k;
  p.line(mx - (mx - x0) * g, my, mx + (x1 - mx) * g, my, { stroke: PAPER, width: 1.5, alpha: 0.18 + 0.2 * live });
  p.line(mx, my - (my - y0) * g, mx, my + (y1 - my) * g, { stroke: PAPER, width: 1.5, alpha: 0.18 + 0.2 * live });
  const d = cells[depth];
  p.rect(d[0] + 2, d[1] + 2, Math.max(0, d[2] - d[0] - 4), Math.max(0, d[3] - d[1] - 4), { fill: BLUE, alpha: (0.1 + 0.12 * live) * (1 - phase) * k });
  // a large wire ÷ on the right
  const size = Math.min(W, H) * 0.42;
  divide(p, W * 0.78, H * 0.42, size, { fill: PAPER, dot: BLUE, wire: true, width: 1.5, parts: 4 });
}

/** Result poster composition (upper field of the 4:5 print). */
function result(p, W, H, t, o, [bg, fg, acc], rank, k, settle) {
  const practice = rank === 'P', sync = practice ? 0 : clamp(o.syncRate ?? 0, 0, 1), lw = Math.max(1, W / 540);
  const grow = settle ? 1 : k;
  // the grid: S resolves to one frame, lower ranks stay cut deeper
  const depth = { S: 0, A: 1, B: 2, C: 3, F: 5, P: 2 }[rank] ?? 3;
  const gx = W * 0.06, gy = H * 0.06, gw = W * 0.88, gh = H * 0.5;
  if (rank === 'S') p.rect(gx, gy, gw, gh, { stroke: fg, width: lw * 2, alpha: 0.8 });
  else {
    p.rect(gx, gy, gw, gh, { stroke: fg, width: lw, alpha: 0.35 });
    const cells = spiral(gx, gy, gw, gh, depth, rank.charCodeAt(0));
    cuts(p, cells, { stroke: fg, width: lw * 1.5, alpha: 0.4, upto: Math.ceil(depth * grow), slip: rank === 'F' ? lw * 4 : 0 });
  }
  // the ÷ reassembled as far as the run stayed in sync
  const parts = rank === 'S' ? 4 : practice ? 4 : rank === 'F' ? 4 : clamp(Math.round(4 * sync), 1, 4);
  const size = W * 0.46, cx = W * 0.5, cy = gy + gh * 0.52, dot = rank === 'S' ? fg : acc;
  if (practice) divide(p, cx, cy, size, { fill: fg, dot: fg, wire: true, width: lw * 1.5 });
  else if (rank === 'F') {
    divide(p, cx, cy, size, { fill: fg, dot: acc, scatter: 0.7 * grow, seed: 11 });
    const ts = W * 0.16;
    p.word('DIV/0', cx, gy + gh - ts - W * 0.03, ts, { fill: fg, mode: 'stencil', gap: W * 0.006, aspect: 0.66, align: 'center' });
  } else {
    const shown = settle ? parts : Math.max(1, Math.ceil(parts * grow));
    divide(p, cx, cy, size, { fill: fg, dot, parts: shown, open: rank === 'B' ? W * 0.03 : 0, slip: rank === 'A' ? W * 0.012 : 0 });
    // the missing pieces as outlines where they belong
    for (let i = shown; i < 4; i++) {
      const bh = size * 0.13, r = size * 0.11, dy = size * 0.36, half = size / 2;
      if (i === 0) p.disc(cx, cy - dy, r, { stroke: fg, width: lw, alpha: 0.5 });
      if (i === 1) p.rect(cx - half, cy - bh / 2, half, bh, { stroke: fg, width: lw, alpha: 0.5 });
      if (i === 2) p.rect(cx, cy - bh / 2, half, bh, { stroke: fg, width: lw, alpha: 0.5 });
      if (i === 3) p.disc(cx, cy + dy, r, { stroke: fg, width: lw, alpha: 0.5 });
    }
  }
  const names = ['D', 'F', 'A', 'G'], ms = Math.max(8, H * 0.014);
  names.forEach((n, i) => p.micro(n, cx - size * 0.3 + i * size * 0.2, cy + size * 0.58, { size: ms * 1.2, fill: fg, align: 'center', alpha: i < parts && !practice && rank !== 'F' ? 0.9 : 0.3 }));
  p.micro(rank === 'F' ? 'x ÷ 0  —  UNDEFINED' : `S ${practice ? 0 : parts}/4  ·  ${rank === 'S' ? 'REASSEMBLED' : 'REMAINDER ' + (4 - parts)}`, gx + gw, gy + gh + ms * 1.6, { size: ms, fill: fg, align: 'right', alpha: 0.8 });
}

export const ART = { album, backdrop, result };
export { divide as divisionSign, spiral };
