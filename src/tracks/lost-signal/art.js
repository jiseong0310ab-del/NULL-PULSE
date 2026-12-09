// TRACK 01 — LOST SIGNAL : modular album cover, library backdrop & result poster ("BROKEN TELEMETRY SIGNAL").
//
// Monochrome obsidian (#09090B) + paper (#FFFFFF) + brand signal (#FF1E56) + cyan telemetry aperture (#38BDF8).
// Built with the shared Pen API (src/render/pen.js) + creative-lib.js primitives so the same module
// renders identically on live CanvasPen, SVG export (SvgPen), and result posters.
import { INK, PAPER, SIGNAL, TAU, clamp, ease, hash, lerp } from '../../render/motifs.js';
import * as V from '../../render/motion.js';
import {
  safeNum,
  unitHash,
  boundedAlpha,
  safeAccent,
  fadeEnvelope,
  resolvePalette,
  atmosphericWash,
  perspectiveGrid,
  harmonicOscilloscope,
  telemetryTicks,
  phaseGate,
  safeBloomRing,
} from '../../render/creative-lib.js';
import { MANIFEST } from './manifest.js';

const PI = Math.PI;
const CYAN = '#38BDF8';
const h01 = (...x) => Math.abs(hash(...x));

function strokeLines(p, segs, { stroke = PAPER, width = 1, alpha = 1 } = {}) {
  if (!segs.length) return;
  const c = p.ctx;
  if (!c) {
    for (const [x1, y1, x2, y2] of segs) p.line(x1, y1, x2, y2, { stroke, width, alpha });
    return;
  }
  c.save();
  c.globalAlpha *= alpha;
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.beginPath();
  for (const [x1, y1, x2, y2] of segs) { c.moveTo(x1, y1); c.lineTo(x2, y2); }
  c.stroke();
  c.restore();
}

function cropMarks(p, x, y, w, h, len, o) {
  for (const [cx, sx] of [[x, -1], [x + w, 1]]) {
    for (const [cy, sy] of [[y, -1], [y + h, 1]]) {
      p.rect(sx < 0 ? cx - len : cx, cy - o.width / 2, len, o.width, o);
      p.rect(cx - o.width / 2, sy < 0 ? cy - len : cy, o.width, len, o);
    }
  }
}

function brokenNumeral(p, text, x, y, size, slip, o) {
  const half = size * 0.5;
  p.group({ clip: [x - size * 3, y - 2, size * 6, half + 2] }, q => q.word(text, x, y, size, o));
  p.group({ clip: [x - size * 3, y + half, size * 6, half + 2] }, q => q.word(text, x + slip, y, size, o));
}

function signalFigure(p, { ox, oy, R, a0 = -PI / 2, a1 = 0, wMax, segs = 18, grow = 1, broken = 11, pixels = 3, fill = PAPER, seed = 3 }) {
  const n = Math.max(0, Math.min(segs, Math.ceil(segs * grow)));
  const span = (a1 - a0) / segs, seam = 1.6 / R;
  let tip = null;
  for (let i = 0; i < n; i++) {
    const u = i / segs, w = lerp(2, wMax, ease(u)), r = R + (hash(seed, i) - 0.5) * wMax * 0.05;
    const s0 = a0 + i * span + seam, s1 = a0 + (i + 1) * span - seam;
    if (i < pixels) {
      for (let c = 0; c < 3; c++) {
        const a = lerp(s0, s1, (c + 0.5) / 3), sz = 2 + hash(seed, i, c) * 4, drop = hash(seed + 1, i, c) * 26 * (1 - u * 2);
        p.rect(ox + Math.cos(a) * r - sz / 2 - drop * 0.4, oy + Math.sin(a) * r - sz / 2 + drop, sz, sz, { fill, alpha: 0.8 });
      }
      continue;
    }
    if (i === broken) {
      p.band(ox, oy, r + wMax * 0.55, w, s0 + span * 0.15, s1 + span * 0.15, { fill, alpha: 0.35 });
      tip = { x: ox + Math.cos((s0 + s1) / 2) * r, y: oy + Math.sin((s0 + s1) / 2) * r };
      continue;
    }
    p.band(ox, oy, r, w, s0, s1, { fill });
  }
  return tip;
}

function drawAperture(p, cx, cy, r, { sides = 8, progress = 1, rot = 0, color = PAPER, accent = CYAN, alpha = 0.55, reducedMotion = false, low = false } = {}) {
  const a = boundedAlpha(alpha, 0.72);
  if (p.ctx) {
    phaseGate(p.ctx, cx, cy, r, { sides, progress, rot, color, accent, alpha: a, ticks: true, reducedMotion });
    return;
  }
  const n = Math.max(3, Math.round(sides));
  const drawn = Math.ceil(n * clamp(progress, 0, 1));
  const angOff = reducedMotion ? 0 : rot;
  for (let i = 0; i < drawn; i++) {
    const a0 = angOff + (i / n) * TAU, a1 = angOff + ((i + 1) / n) * TAU;
    p.line(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, { stroke: color, width: 1.2, alpha: a });
    if (!low) {
      p.line(cx + Math.cos(a0) * r * 0.82, cy + Math.sin(a0) * r * 0.82, cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, { stroke: i === 0 ? accent : color, width: 1, alpha: a * 0.85 });
    }
  }
}

function drawTelemetryRule(p, x, y, w, h, { count = 12, majorEvery = 4, activeIndex = -1, progress = null, color = PAPER, accent = CYAN, alpha = 0.5, label = '', low = false } = {}) {
  const a = boundedAlpha(alpha, 0.8);
  if (p.ctx) {
    telemetryTicks(p.ctx, x, y, w, h, { count, majorEvery, activeIndex, progress, color, accent, alpha: a, label, low });
    return;
  }
  for (let i = 0; i < count; i++) {
    const f = i / Math.max(1, count - 1);
    const isMaj = i % majorEvery === 0;
    const isAct = i === activeIndex || (progress != null && f <= progress + 1e-6);
    const th = isMaj ? h : h * 0.55;
    p.rect(x + f * w, y, isAct ? 2 : 1, th, { fill: isAct ? accent : color, alpha: a * (isAct ? 1 : isMaj ? 0.72 : 0.35) });
  }
  if (label && !low) p.micro(label, x, y + h + 9, { size: 7, fill: color, alpha: a });
}

function drawOscLine(p, x0, y0, x1, y1, { t = 0, amp = 8, freq = 3, color = CYAN, alpha = 0.45, reducedMotion = false, low = false } = {}) {
  const a = boundedAlpha(alpha, 0.65);
  if (p.ctx) {
    harmonicOscilloscope(p.ctx, x0, y0, x1, y1, { t, amp, freq, harmonics: 2, color, alpha: a, width: 1.35, reducedMotion, low });
    return;
  }
  const n = low ? 14 : 24;
  const pts = [];
  const dx = x1 - x0, dy = y1 - y0, len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len, ny = dx / len;
  const wAmp = reducedMotion ? amp * 0.25 : amp;
  const ph = reducedMotion ? 0 : t * 3.2;
  for (let i = 0; i <= n; i++) {
    const u = i / n, env = Math.sin(u * PI);
    const disp = (Math.sin(u * TAU * freq + ph) + 0.5 * Math.sin(u * TAU * freq * 2 - ph * 0.7)) * wAmp * env;
    pts.push([x0 + dx * u + nx * disp, y0 + dy * u + ny * disp]);
  }
  p.poly(pts, { stroke: color, width: 1.25, close: false, alpha: a });
}

/** Square album cover (monochrome obsidian + signal pink + cyan telemetry aperture). */
export function album(p, S, t = 1e9, o = {}) {
  const bass = safeNum(o.bass, 0);
  const settled = t > 1e8;
  const k = settled ? 1 : V.expoOut(clamp(t / 1.1, 0, 1));
  const reduced = Boolean(o.reduced);
  const low = Boolean(o.low);
  const lw = Math.max(1, S / 420);
  const pal = resolvePalette({ accent: CYAN }, MANIFEST.theme);
  const apertureCol = safeAccent(CYAN, INK, PAPER, 3);

  p.rect(0, 0, S, S, { fill: INK });
  if (p.ctx) {
    atmosphericWash(p.ctx, { l: 0, t: 0, w: S, h: S }, {
      color: apertureCol, secondary: PAPER, alpha: 0.08, angle: -PI / 5, bands: 3,
      shift: settled || reduced ? 0 : t * 0.4, reducedMotion: reduced, low,
    });
    perspectiveGrid(p.ctx, { l: 0, t: S * 0.48, w: S, h: S * 0.52 }, {
      vanishX: S * 0.86, horizonY: S * 0.50, cols: 8, rows: 5,
      color: PAPER, accent: apertureCol, alpha: 0.11, scroll: settled || reduced ? 0 : (t * 0.18) % 1, reducedMotion: reduced, low,
    });
  }
  for (let i = 1; i < 10; i++) {
    p.rect(S * i / 10, 0, 1, S, { fill: PAPER, alpha: 0.055 });
    p.rect(0, S * i / 10, S, 1, { fill: PAPER, alpha: 0.055 });
  }

  // Hot pink quarter field, top right, with halftone dot screen
  const pr = S * 0.47 * (1 + bass * 0.045) * (settled ? 1 : V.backOut(clamp(t / 0.6, 0, 1), 1.4));
  p.wedge(S, 0, pr, PI / 2, PI, { fill: SIGNAL });
  p.group({ clip: [S - pr, 0, pr, pr] }, q => q.dots(S - pr, 0, pr, pr, { cell: S * 0.02, fill: INK, from: 1, alpha: 0.45 }));

  // Cyan telemetry aperture ring centered around the receiver corridor
  drawAperture(p, S * 0.86, S * 0.14, S * 0.12 * k, {
    sides: 8, progress: k, rot: settled ? 0 : t * 0.25, color: apertureCol, accent: PAPER, alpha: 0.65, reducedMotion: reduced, low,
  });

  // The signal arc
  const tip = signalFigure(p, { ox: S * 0.02, oy: S * 1.02, R: S * 0.56, wMax: S * 0.13, grow: k, seed: 11 });
  if (tip) {
    const sq = S * 0.035 * (1 + bass * 0.25);
    p.line(tip.x, tip.y, S * 0.86, S * 0.14, { stroke: PAPER, width: 1, dash: [3, 5], alpha: 0.8 });
    drawAperture(p, tip.x, tip.y, sq * 1.45, {
      sides: 4, progress: 1, rot: PI / 4, color: apertureCol, accent: SIGNAL, alpha: 0.75, reducedMotion: reduced, low,
    });
    if (p.ctx && !low) safeBloomRing(p.ctx, tip.x, tip.y, sq * 1.1, { color: apertureCol, maxAlpha: 0.32, rings: 1, reducedMotion: reduced, low });
    p.rect(S * 0.86 - 4, S * 0.14 - 4, 8, 8, { fill: INK, stroke: apertureCol, width: lw });
    p.rect(tip.x - sq / 2, tip.y - sq / 2, sq, sq, { fill: SIGNAL });
    p.micro('F5 / LAST NOTE', tip.x + sq * 1.2, tip.y - sq, { size: S * 0.017, fill: PAPER });
  }

  // Telemetry carrier oscilloscope trace & ruler across lower-left
  drawOscLine(p, S * 0.06, S * 0.885, S * 0.54, S * 0.885, {
    t: settled ? 0 : t, amp: S * 0.014 * (1 + bass * 0.8), freq: 3.5, color: apertureCol, alpha: 0.52, reducedMotion: reduced, low,
  });
  drawTelemetryRule(p, S * 0.06, S * 0.905, S * 0.48, S * 0.014, {
    count: 16, majorEvery: 4, progress: k, color: pal.fg, accent: apertureCol, alpha: 0.55, low,
  });

  // Lettering
  const size = S * 0.25;
  p.word('LOST', S * 0.06, S * 0.07, size, { fill: PAPER });
  p.word('SIGNAL', S * 0.06, S * 0.07 + size + S * 0.028, size * 0.46, { fill: PAPER, mode: 'stencil', gap: S * 0.005 });
  p.word('01', S * 0.95, S * 0.66, S * 0.24, { align: 'right', fill: PAPER, mode: 'wire', width: Math.max(1, S / 420) });

  // Editorial registration & metadata
  cropMarks(p, S * 0.035, S * 0.035, S * 0.93, S * 0.93, S * 0.035, { fill: PAPER, width: Math.max(1, S / 320) });
  p.micro('NULL//PULSE  TR.01  130 BPM  F MINOR  01:28.6', S * 0.06, S * 0.955, { size: S * 0.018, fill: PAPER, alpha: 0.85 });
  p.micro('EMOTIONAL ELECTRONIC / PIANO GLITCH', S * 0.975, S * 0.5, { size: S * 0.016, fill: PAPER, rotate: PI / 2, alpha: 0.7 });
}

/** Library backdrop: collapsing obsidian coordinate grid, drifting signal arc, cyan telemetry aperture. */
export function backdrop(p, W, H, t = 1e9, o = {}) {
  const beat = safeNum(o.beat, 0), live = safeNum(o.live, 0), bass = safeNum(o.bass, 0);
  const k = V.expoOut(clamp((o.enter ?? 1e9) / 0.9, 0, 1));
  const reduced = Boolean(o.reduced);
  const low = Boolean(o.low);

  p.rect(0, 0, W, H, { fill: INK });
  if (p.ctx) {
    atmosphericWash(p.ctx, { l: 0, t: 0, w: W, h: H }, {
      color: CYAN, secondary: SIGNAL, alpha: 0.06 + 0.04 * live, bands: 2, shift: beat * 0.25, reducedMotion: reduced, low,
    });
  }

  const cell = 36, cols = Math.ceil(W / cell) + 1, rows = Math.ceil(H / cell) + 1;
  const bar = Math.floor(beat / 4), step = Math.floor(beat);
  const lines = [], fallen = [];
  const collapse = (u, v) => clamp((v - u) * 1.35 + 0.05, 0, 1);

  for (let i = 0; i < cols * k; i++) {
    for (let j = 0; j < rows; j++) {
      const x = i * cell, y = j * cell, c = collapse(i / cols, j / rows);
      if (h01(i, j, 7) < c * 0.6) continue;
      const slip = !reduced && c > 0.25 && h01(i, j, step * live | 0) < 0.12 * c ? cell * 0.25 * h01(i, j, 3) : 0;
      const drop = c * c * cell * 0.7 * h01(i, j, 11) + slip;
      (drop > 0.5 ? fallen : lines).push([x, y + drop, x, y + cell * (1 - c * 0.35) + drop]);
      if (h01(i, j, 13) >= c * 0.6) (drop > 0.5 ? fallen : lines).push([x + drop * 0.3, y + drop, x + cell * (1 - c * 0.4) + drop * 0.3, y + drop]);
    }
  }
  strokeLines(p, lines, { alpha: 0.075 });
  strokeLines(p, fallen, { stroke: CYAN, alpha: 0.045 });

  // Huge faint signal arc from bottom-left; segment 19 is the lost piece
  const ox = -W * 0.08, oy = H * 1.04, R = Math.max(W, H) * 0.74, segs = 30, a0 = -PI / 2, a1 = 0, LOST = 19;
  const span = (a1 - a0) / segs, wMax = Math.min(W, H) * 0.075 * (1 + bass * 0.15), grown = Math.ceil(segs * k);
  let lost = null;
  for (let i = 4; i < grown; i++) {
    const w = lerp(2, wMax, V.smooth(i / segs)), s0 = a0 + i * span + 0.004, s1 = a0 + (i + 1) * span - 0.004;
    if (i === LOST) { lost = { s0, s1, w }; continue; }
    p.band(ox, oy, R, w, s0, s1, { fill: PAPER, alpha: 0.07 });
  }
  if (lost) {
    const away = R + wMax * (1.2 + 0.35 * ((bar % 8) * live)) + bass * 6;
    p.band(ox, oy, away, lost.w, lost.s0 + span * 0.3, lost.s1 + span * 0.3, { fill: SIGNAL, alpha: 0.58 });
    const mid = (lost.s0 + lost.s1) / 2 + span * 0.3;
    const mx = ox + Math.cos(mid) * (away + lost.w), my = oy + Math.sin(mid) * (away + lost.w);
    const left = mx > W * 0.6;
    drawAperture(p, mx, my, 14, { sides: 6, progress: k, rot: beat * 0.15, color: CYAN, accent: SIGNAL, alpha: 0.55, reducedMotion: reduced, low });
    p.rect(mx - 3, my - 3, 6, 6, { fill: SIGNAL });
    p.line(mx, my, mx + (left ? -22 : 22), my - 22, { stroke: PAPER, width: 1, alpha: 0.35 });
    const where = live > 0.5 ? `PREVIEW // BAR ${String(bar + 1).padStart(2, '0')}.${(Math.floor(beat) % 4) + 1}` : 'SIGNAL LOST // F5';
    p.micro(where, mx + (left ? -26 : 26), my - 25, { size: 9, fill: PAPER, alpha: 0.58, align: left ? 'right' : 'left' });
  }

  // Telemetry rule along lower gutter
  drawTelemetryRule(p, W * 0.06, H - 22, W * 0.36, 6, {
    count: 16, majorEvery: 4, activeIndex: Math.floor(beat) % 16, color: PAPER, accent: CYAN, alpha: 0.35 * k, low,
  });

  const size = Math.min(W, H) * 0.62;
  brokenNumeral(p, '01', W - size * 0.95, H * 0.07, size, -size * 0.06, { fill: PAPER, mode: 'wire', width: 1, alpha: 0.07 * k });
}

/** Result poster composition (preserves SIGNAL nn/18 and SIGNAL RESTORED 18/18 contracts). */
export function result(p, W, H, t, o, [bg, fg, acc], rank, k, settle) {
  const segs = 18, LOST = 11, lw = Math.max(1, W / 540);
  const sync = o.practice ? 0 : clamp(o.syncRate ?? 0, 0, 1);
  const accuracy = clamp(o.accuracy ?? 0, 0, 1);
  const connected = rank === 'S' ? segs : o.practice ? 0 : Math.max(rank === 'F' ? 2 : 4, Math.min(segs - 1, Math.round(segs * sync)));
  const ox = W * 0.4, oy = H * 0.6, R = W * 0.5, a0 = -PI / 2, span = (PI / 2) / segs, wMax = W * 0.1, seam = 1.6 / R;
  const grow = settle ? 1 : k, collapse = rank === 'F' ? 1 : 0;
  const at = (a, r = R) => [ox + Math.cos(a) * r, oy + Math.sin(a) * r];
  const apertureCol = safeAccent(CYAN, bg, fg, 3);

  // Subtle cyan aperture calibration lines behind the arc
  drawTelemetryRule(p, W * 0.06, H * 0.055, W * 0.28, H * 0.009, {
    count: 18, majorEvery: 6, progress: o.practice ? 0 : connected / segs, color: fg, accent: apertureCol, alpha: 0.45 * grow,
  });

  let lostMid = null;
  for (let i = 0; i < segs * grow; i++) {
    const w = lerp(2, wMax, ease(i / segs)), s0 = a0 + i * span + seam, s1 = a0 + (i + 1) * span - seam;
    if (i === LOST) lostMid = { s0, s1, w };
    if (o.practice) {
      p.band(ox, oy, R, w, s0, s1, { stroke: fg, width: lw, alpha: 0.6 });
      continue;
    }
    if (i === LOST && rank !== 'S') continue;
    if (i < connected) {
      const drop = collapse * h01(i, 21) * H * 0.05;
      p.band(ox, oy + drop, R, w, s0, s1, { fill: rank === 'S' && i === LOST ? acc : fg });
      continue;
    }
    const lost = (i - connected + 1) / (segs - connected + 1);
    for (let c = 0; c < 4; c++) {
      const a = lerp(s0, s1, (c + 0.5) / 4), sz = w * (0.25 + h01(i, c, 3) * 0.35);
      const [x, y] = at(a), drop = (h01(i, c, 4) * 0.6 + lost) * H * 0.12 * grow;
      p.rect(x - sz / 2 + (h01(i, c, 5) - 0.5) * W * 0.03, y - sz / 2 + drop, sz, sz, { fill: fg, alpha: 0.8 - lost * 0.45 });
    }
  }

  const rx = W * 0.9, ry = H * 0.1, rs = W * 0.03;
  if (lostMid && !o.practice) {
    const gap = rank === 'S' ? 0 : wMax * (0.5 + (1 - accuracy) * 0.9) * grow, r = R + gap, mid = (lostMid.s0 + lostMid.s1) / 2;
    if (rank !== 'S') {
      const tilt = rank === 'F' ? 0.5 : 0.2 + (1 - accuracy) * 0.6;
      p.band(ox, oy, r, lostMid.w, lostMid.s0 + span * tilt, lostMid.s1 + span * tilt, { fill: acc });
      if (bg === PAPER) p.band(ox, oy, r, lostMid.w, lostMid.s0 + span * tilt, lostMid.s1 + span * tilt, { stroke: INK, width: lw });
    }
    const [lx, ly] = at(mid + (rank === 'S' ? 0 : span * 0.2), r + lostMid.w / 2);
    if (rank === 'S') p.line(lx, ly, rx, ry, { stroke: fg, width: lw * 2.5 });
    else if (rank === 'A') p.line(lx, ly, rx, ry, { stroke: fg, width: lw * 1.5, dash: [lw * 5, lw * 6] });
    else if (rank === 'B') p.line(lx, ly, lerp(lx, rx, 0.55), lerp(ly, ry, 0.55), { stroke: fg, width: lw * 1.5, dash: [lw * 5, lw * 6] });
    p.rect(lx - rs * 0.3, ly - rs * 0.3, rs * 0.6, rs * 0.6, { fill: rank === 'S' ? bg : fg });
    drawAperture(p, lx, ly, rs * 1.4, { sides: 4, progress: grow, rot: PI / 4, color: apertureCol, accent: fg, alpha: 0.55 * grow, reducedMotion: true });
  }

  if (o.practice) return;
  const reached = rank === 'S' || rank === 'A';
  drawAperture(p, rx, ry, rs * 1.65, { sides: 8, progress: connected / segs, color: apertureCol, accent: fg, alpha: 0.5 * grow, reducedMotion: true });
  p.rect(rx - rs / 2, ry - rs / 2, rs, rs, reached ? { fill: rank === 'S' ? fg : acc } : { stroke: fg, width: lw * 1.5 });
  if (reached && bg === PAPER) p.rect(rx - rs / 2, ry - rs / 2, rs, rs, { stroke: INK, width: lw });
  const label = rank === 'S' ? `SIGNAL RESTORED ${segs}/${segs}` : `SIGNAL ${String(connected).padStart(2, '0')}/${segs}`;
  p.micro(label, rx + rs / 2, ry + rs * 1.6, { size: Math.max(8, H * 0.014), fill: fg, align: 'right', alpha: 0.85 });
}

export const ART = { album, backdrop, result };
export { signalFigure };
