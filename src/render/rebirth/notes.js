// RE:BIRTH note grammar, EDITORIAL SIGNAL (card RB2-03 draft, B_CREATIVE_BIBLE.md §2, §4, §6).
// Drawn with the pen API (src/render/pen.js) so the same code renders the live lab (CanvasPen) and
// the still sheets for review (SvgPen). Shapes, not colours, tell the five types apart:
//   TAP     solid disc with a punched centre          (MASS, small)
//   CHORD   TAP + square register corners per member  (REGISTER)
//   HOLD    thick ring with a solid square core; the ring fills as it is held
//   TRACE   solid diamond head on a measured path; cursor = small solid disc
//   STREAM  open nodes joined by a measure line (no lift needed)
// Approach (X-01): 'bracket' = four corner brackets closing in; 'ring' = a closing circle.
// Judgement marks (L3): a print that "lands": PERFECT stamp, GREAT outline, GOOD tick,
// MISS = an empty register mark (the cell that was not printed, B §6).
// Every size is a multiple of the judge radius r (px). Draft for user approval: values are HYPOTHESIS.

const TAU = Math.PI * 2;
export const NOTE_STYLE = Object.freeze({
  tap: 0.56, core: 0.16, hold: 0.56, holdWidth: 0.2, holdCore: 0.2, diamond: 0.62, node: 0.2,
  path: 0.13, approachFrom: 2.4, approachTo: 1.0, bracketArm: 0.42, stroke: 0.09,
});
/** Palettes per plate: the note ink always reads against the plate (contrast is tested). */
export const NOTE_PALETTES = Object.freeze({
  dark: Object.freeze({ plate: '#09090B', ink: '#FFFFFF', soft: '#8A8A93', accent: '#FF1E56', cut: '#09090B' }),
  light: Object.freeze({ plate: '#FFFFFF', ink: '#09090B', soft: '#6E6E78', accent: '#D4003A', cut: '#FFFFFF' }),
});

function brackets(p, x, y, half, arm, o) {
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cx = x + sx * half, cy = y + sy * half;
    p.poly([[cx - sx * arm, cy], [cx, cy], [cx, cy - sy * arm]], { ...o, close: false });
  }
}
const diamondPts = (x, y, s) => [[x, y - s], [x + s, y], [x, y + s], [x - s, y]];

/** Approach mark for a note `u` (0 = appears, 1 = hit time). */
export function drawApproach(p, x, y, r, u, { mode = 'bracket', pal = NOTE_PALETTES.dark, alpha = 1 } = {}) {
  const S = NOTE_STYLE, k = S.approachFrom + (S.approachTo - S.approachFrom) * Math.min(1, Math.max(0, u));
  const o = { stroke: pal.ink, width: Math.max(1, r * S.stroke), alpha: alpha * (0.35 + 0.65 * u) };
  if (mode === 'ring') p.arc(x, y, r * k, 0, TAU, o);
  else brackets(p, x, y, r * k * 0.82, r * S.bracketArm, o);
}

/** Head shapes. `fill` (0–1) is hold progress / trace completion. */
export function drawNote(p, n, r, { pal = NOTE_PALETTES.dark, fill = 0, alpha = 1, chord = false } = {}) {
  const S = NOTE_STYLE, a = { alpha };
  if (n.type === 'tap') {
    p.disc(n.x, n.y, r * S.tap, { fill: pal.ink, ...a });
    p.disc(n.x, n.y, r * S.core, { fill: pal.cut, ...a });
    if (chord) brackets(p, n.x, n.y, r * 0.78, r * 0.3, { stroke: pal.ink, width: Math.max(1, r * S.stroke), ...a });
  } else if (n.type === 'hold') {
    p.arc(n.x, n.y, r * S.hold, 0, TAU, { stroke: pal.soft, width: r * S.holdWidth, ...a });
    if (fill > 0) p.arc(n.x, n.y, r * S.hold, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, fill), { stroke: pal.ink, width: r * S.holdWidth, ...a });
    else p.arc(n.x, n.y, r * S.hold, 0, TAU, { stroke: pal.ink, width: r * S.holdWidth, ...a });
    const c = r * S.holdCore; p.rect(n.x - c, n.y - c, 2 * c, 2 * c, { fill: pal.ink, ...a });
  } else if (n.type === 'trace') {
    p.poly(diamondPts(n.x, n.y, r * S.diamond), { fill: pal.ink, ...a });
    p.disc(n.x, n.y, r * S.core * 0.8, { fill: pal.cut, ...a });
  } else if (n.type === 'stream') {
    p.disc(n.x, n.y, r * S.node, { stroke: pal.ink, width: Math.max(1, r * S.stroke), fill: pal.plate, ...a });
  }
}

/** TRACE path / STREAM line, px points [[x,y],…]. `done` = share already covered (0–1 of points). */
export function drawPath(p, pts, r, { pal = NOTE_PALETTES.dark, kind = 'trace', alpha = 1 } = {}) {
  const S = NOTE_STYLE, w = r * (kind === 'trace' ? S.path : S.stroke);
  p.poly(pts, { stroke: pal.ink, width: Math.max(1, w), close: false, alpha, dash: kind === 'trace' ? null : [r * 0.18, r * 0.12] });
  const end = pts.at(-1);
  if (kind === 'trace') p.rect(end[0] - r * 0.16, end[1] - r * 0.16, r * 0.32, r * 0.32, { stroke: pal.ink, width: Math.max(1, r * S.stroke), alpha });
  else for (const [x, y] of pts) p.disc(x, y, r * S.node, { stroke: pal.ink, width: Math.max(1, r * S.stroke), fill: pal.plate, alpha });
}
/** TRACE cursor (where the finger should be now). */
export function drawCursor(p, x, y, r, { pal = NOTE_PALETTES.dark, alpha = 1, on = true } = {}) {
  p.disc(x, y, r * 0.3, { fill: on ? pal.ink : pal.plate, stroke: pal.ink, width: Math.max(1, r * NOTE_STYLE.stroke), alpha });
}
/** X-04 next-note connector: a thin measure line with end nodes. */
export function drawConnector(p, a, b, r, { pal = NOTE_PALETTES.dark, alpha = 0.6 } = {}) {
  p.line(a[0], a[1], b[0], b[1], { stroke: pal.soft, width: Math.max(1, r * 0.05), alpha, dash: [r * 0.12, r * 0.12] });
}

/** Judgement marks (L3). `u` 0→1 is the mark's life (≤ 120 ms brightening, then a short print). */
export function drawMark(p, x, y, r, grade, u = 0, { pal = NOTE_PALETTES.dark, accent = true } = {}) {
  const alpha = u < 0.25 ? 1 : Math.max(0, 1 - (u - 0.25) / 0.75), w = Math.max(1, r * NOTE_STYLE.stroke);
  const h = r * 0.55, o = { stroke: pal.ink, width: w, alpha };
  if (grade === 'PERFECT') {
    p.rect(x - h, y - h, 2 * h, 2 * h, { fill: pal.ink, alpha: alpha * 0.92 });
    p.line(x - h * 1.5, y, x + h * 1.5, y, o); p.line(x, y - h * 1.5, x, y + h * 1.5, o);
    p.disc(x, y, r * 0.12, { fill: accent ? pal.accent : pal.cut, alpha });
  } else if (grade === 'GREAT') {
    p.rect(x - h, y - h, 2 * h, 2 * h, o);
    p.line(x - h * 1.3, y, x + h * 1.3, y, o); p.line(x, y - h * 1.3, x, y + h * 1.3, o);
  } else if (grade === 'GOOD') {
    p.line(x - h * 0.7, y + h * 0.7, x + h * 0.7, y - h * 0.7, o);
    p.rect(x - h, y - h, 2 * h, 2 * h, { ...o, alpha: alpha * 0.45 });
  } else {
    p.rect(x - h, y - h, 2 * h, 2 * h, { ...o, alpha: alpha * 0.7, dash: [r * 0.1, r * 0.1] });
  }
}
