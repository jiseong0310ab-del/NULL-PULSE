// TRACK 01 — LOST SIGNAL : modular album cover, library backdrop & result poster ("CARRIER ENGRAVING").
//
// Monochrome obsidian (#09090B) + paper (#FFFFFF) + brand signal (#FF1E56) + cyan telemetry aperture (#38BDF8).
// Built with the shared Pen API (src/render/pen.js) so the same module
// renders identically on live CanvasPen, SVG export (SvgPen), and result posters.
import { INK, PAPER, SIGNAL, TAU, clamp, ease, hash, lerp } from '../../render/motifs.js';
import * as V from '../../render/motion.js';
import {
  safeNum,
  boundedAlpha,
  safeAccent,
  atmosphericWash,
  telemetryTicks,
  phaseGate,
} from '../../render/creative-lib.js';
import { MELODY, stepOf } from './score.js';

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

// The four-bar hook has exactly 18 authored melody onsets. Use the same
// time/duration/pitch geometry on the album and the collectible result print.
const HOOK = MELODY.filter(n => n.pos >= stepOf(17) && n.pos < stepOf(21));
const LOST = 11;
const pitch = midi => clamp((midi - 60) / 36, 0, 1);
function engravedCarrier(p, { x, y, w, h, fg, accent, connected = HOOK.length - 1,
  progress = 1, accuracy = 1, practice = false, low = false, failure = false }) {
  const n = HOOK.length, u = clamp(safeNum(progress, 1), 0, 1);
  const order = HOOK.map((_, i) => i).filter(i => i !== LOST).concat(LOST);
  const restored = new Set(order.slice(0, connected));
  const gap = w * .004;
  p.line(x, y, x + w, y, { stroke: fg, width: Math.max(.5, w * .002), alpha: .22 });
  for (let i = 0; i < n; i++) {
    const note = HOOK[i], q = clamp(u * n - i, 0, 1);
    if (q <= 0) continue;
    const a = x + (note.pos - stepOf(17)) / 64 * w;
    const span = note.len / 64 * w;
    const b = a + Math.max(0, span - Math.min(gap, span * .2));
    const high = h * (.23 + .77 * pitch(note.midi));
    const joined = restored.has(i);
    const slip = practice || joined ? 0 : h * (i === LOST ? .46 : .23 + .13 * (i % 3)) * (1 + .25 * (1 - accuracy));
    const fracture = (failure ? .14 : .045) * h * (i % 2 ? 1 : -1);
    const d = practice ? 0 : slip + (joined ? 0 : fracture);
    const yy = y + d, color = i === LOST && !practice ? accent : fg;
    const seam = h * .025;
    const top = [[a, yy - seam], [b, yy - seam - high * .18],
      [b, yy - seam - high], [a + (b - a) * .15, yy - seam - high * .78]];
    const reflection = [[a, yy + seam], [b, yy + seam + high * .07],
      [b, yy + seam + high * .23], [a, yy + seam + high * .38]];
    if (practice) {
      p.poly(top, { stroke: fg, width: Math.max(.5, w * .002), alpha: .42 * q });
      continue;
    }
    p.poly(top, { fill: color, alpha: (joined ? .90 : i === LOST ? .84 : .38) * q });
    if (!low) p.poly(reflection, { fill: color, alpha: (joined ? .26 : .12) * q });
    // One narrow registration trace shows where the displaced signal belongs.
    if (!joined && i === LOST && !low) {
      p.line(a, y, a, yy, { stroke: accent, width: Math.max(.5, w * .002), alpha: .52 * q, dash: [w * .008, w * .007] });
    }
  }
}

/** Square album: the missing piece of the actual hook, engraved in a negative field. */
export function album(p, S, t = 1e9, o = {}) {
  const staticFrame = t > 1e8 || o.reduced || o.low;
  const k = staticFrame ? 1 : V.expoOut(clamp(safeNum(t, 0) / 1.1, 0, 1));
  const lw = Math.max(.5, S / 460);
  p.rect(0, 0, S, S, { fill: INK });
  p.group({ clip: [0, 0, S, S] }, q => {
    // Editorial margin only, deliberately no competing full-field disc.
    q.rect(S * .81, 0, S * .19, S * .29, { fill: SIGNAL });
    q.rect(S * .81, S * .29, S * .19, lw, { fill: PAPER, alpha: .8 });
    q.word('01', S * .965, S * .055, S * .13, { align: 'right', fill: INK });
    q.word('LOST', S * .06, S * .065, S * .22, { fill: PAPER });
    q.word('SIGNAL', S * .06, S * .31, S * .105, { fill: PAPER, mode: 'wire', width: lw });
    const accent = safeAccent(CYAN, INK, PAPER, 3);
    engravedCarrier(q, { x: S * .08, y: S * .64, w: S * .84, h: S * .24,
      fg: PAPER, accent: SIGNAL, progress: k, low: Boolean(o.low) });
    q.micro('CARRIER / 17—20', S * .08, S * .79, { size: S * .021, fill: accent });
    q.micro('F5 / Ab5 / C6', S * .92, S * .79, { size: S * .021, fill: PAPER, align: 'right', alpha: .7 });
    drawTelemetryRule(q, S * .08, S * .84, S * .84, S * .018, {
      count: 18, majorEvery: 6, activeIndex: LOST, color: PAPER, accent, alpha: .46, low: Boolean(o.low),
    });
    q.micro('NULL//PULSE  TR.01  130 BPM  F MINOR', S * .08, S * .93, { size: S * .018, fill: PAPER, alpha: .82 });
    q.micro('01:28.6', S * .92, S * .93, { size: S * .018, fill: PAPER, align: 'right', alpha: .82 });
    cropMarks(q, S * .025, S * .025, S * .95, S * .95, S * .018, { fill: PAPER, width: lw });
  });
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

/** Result poster: the number of aligned pieces matches the public 18-part
 * contract exactly. S alone aligns the lost piece; practice is an unscored proof.
 * Keep the figure in the right-hand column, clear of the shared data and score block.
 */
export function result(p, W, H, t, o, [bg, fg, acc], rank, k, settle) {
  const segs = HOOK.length;
  const practice = Boolean(o.practice);
  const sync = practice ? 0 : clamp(safeNum(o.syncRate, 0), 0, 1);
  const accuracy = clamp(safeNum(o.accuracy, 0), 0, 1);
  const connected = practice ? 0 : rank === 'S' ? segs :
    Math.max(rank === 'F' ? 2 : 4, Math.min(segs - 1, Math.round(segs * sync)));
  const grow = settle || o.reduced || o.low ? 1 : clamp(safeNum(k, 1), 0, 1);
  const x = W * .57, w = W * .37, y = H * .30;
  const h = Math.min(H * .12, W * .23);
  const accent = safeAccent(acc, bg, fg, 3);
  p.group({ clip: [W * .55, H * .10, W * .40, H * .40] }, q => {
    engravedCarrier(q, { x, y, w, h, fg, accent, connected, progress: grow,
      accuracy, practice, low: Boolean(o.low), failure: rank === 'F' });
    drawTelemetryRule(q, x, H * .43, w, H * .012, {
      count: segs, majorEvery: 6, progress: practice ? null : connected / segs,
      color: fg, accent, alpha: .48 * grow, low: Boolean(o.low),
    });
    if (!practice) {
      const label = rank === 'S' ? 'SIGNAL RESTORED 18/18' : `SIGNAL ${String(connected).padStart(2, '0')}/18`;
      q.micro(label, x + w, H * .478, { size: Math.min(H * .014, w / 14), fill: fg, align: 'right', alpha: .88 });
    }
  });
}

export const ART = { album, backdrop, result };
export { signalFigure };
