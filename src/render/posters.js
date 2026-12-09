// Brand posters drawn with the pen back-ends: album art, title poster, result poster.
// The same functions render live on canvas (with time) and to static SVG (t = settled).
import { INK, PAPER, SIGNAL, TAU, clamp, ease, hash, lerp } from './motifs.js';
import * as T from './lettering.js';
import * as V from './motion.js';
import { THEMES, contrast } from './theme.js';
import { afterlightPlate, preloadAfterlightPlates } from './afterlight-plates.js';

preloadAfterlightPlates();
const PI = Math.PI;

/**
 * The signal arc as a standalone figure: tapering band segments, one segment missing
 * (the lost signal), the thin end dissolving into pixels.
 */
export function signalFigure(p, { ox, oy, R, a0 = -PI / 2, a1 = 0, wMax, segs = 18, grow = 1, broken = 11, pixels = 3, fill = PAPER, seed = 3 }) {
  const n = Math.max(0, Math.min(segs, Math.ceil(segs * grow)));
  const span = (a1 - a0) / segs, seam = 1.6 / R;
  let tip = null;
  for (let i = 0; i < n; i++) {
    const u = i / segs, w = lerp(2, wMax, ease(u)), r = R + (hash(seed, i) - 0.5) * wMax * 0.05;
    const s0 = a0 + i * span + seam, s1 = a0 + (i + 1) * span - seam;
    if (i < pixels) { // the faint start dissolves into squares
      for (let c = 0; c < 3; c++) {
        const a = lerp(s0, s1, (c + 0.5) / 3), sz = 2 + hash(seed, i, c) * 4, drop = hash(seed + 1, i, c) * 26 * (1 - u * 2);
        p.rect(ox + Math.cos(a) * r - sz / 2 - drop * 0.4, oy + Math.sin(a) * r - sz / 2 + drop, sz, sz, { fill, alpha: 0.8 });
      }
      continue;
    }
    if (i === broken) { // the lost piece floats out of the arc
      p.band(ox, oy, r + wMax * 0.55, w, s0 + span * 0.15, s1 + span * 0.15, { fill, alpha: 0.35 });
      tip = { x: ox + Math.cos((s0 + s1) / 2) * r, y: oy + Math.sin((s0 + s1) / 2) * r };
      continue;
    }
    p.band(ox, oy, r, w, s0, s1, { fill });
  }
  return tip;
}

function cropMarks(p, x, y, w, h, len, o) {
  for (const [cx, sx] of [[x, -1], [x + w, 1]]) for (const [cy, sy] of [[y, -1], [y + h, 1]]) {
    p.rect(sx < 0 ? cx - len : cx, cy - o.width / 2, len, o.width, o); p.rect(cx - o.width / 2, sy < 0 ? cy - len : cy, o.width, len, o);
  }
}

// ------------------------------------------------------------------ LOST SIGNAL — album art
/**
 * Solitude (one pink signal in a void), connection (a dashed line to a far marker),
 * disappearance (the arc's start falls into pixels), reconstruction (the arc grows heavy).
 */
export function albumArt(p, S, t = 1e9, o = {}) {
  const bass = o.bass ?? 0, k = V.expoOut(clamp(t / 1.1, 0, 1));
  p.rect(0, 0, S, S, { fill: INK });
  for (let i = 1; i < 10; i++) { p.rect(S * i / 10, 0, 1, S, { fill: PAPER, alpha: 0.06 }); p.rect(0, S * i / 10, S, 1, { fill: PAPER, alpha: 0.06 }); }
  // pink quarter field, top right, with an ink dot screen
  const pr = S * 0.47 * (1 + bass * 0.05) * V.backOut(clamp(t / 0.6, 0, 1), 1.4);
  p.wedge(S, 0, pr, PI / 2, PI, { fill: SIGNAL });
  p.group({ clip: [S - pr, 0, pr, pr] }, q => q.dots(S - pr, 0, pr, pr, { cell: S * 0.02, fill: INK, from: 1, alpha: 0.45 }));
  // the signal arc
  const tip = signalFigure(p, { ox: S * 0.02, oy: S * 1.02, R: S * 0.56, wMax: S * 0.13, grow: k, seed: 11 });
  if (tip) {
    const sq = S * 0.035 * (1 + bass * 0.3);
    p.line(tip.x, tip.y, S * 0.86, S * 0.14, { stroke: PAPER, width: 1, dash: [3, 5], alpha: 0.8 });
    p.rect(S * 0.86 - 4, S * 0.14 - 4, 8, 8, { fill: INK });
    p.rect(tip.x - sq / 2, tip.y - sq / 2, sq, sq, { fill: SIGNAL });
    p.micro('F5 / LAST NOTE', tip.x + sq, tip.y - sq, { size: S * 0.017, fill: PAPER });
  }
  // lettering
  const size = S * 0.25;
  p.word('LOST', S * 0.06, S * 0.07, size, { fill: PAPER });
  p.word('SIGNAL', S * 0.06, S * 0.07 + size + S * 0.028, size * 0.46, { fill: PAPER, mode: 'stencil', gap: S * 0.005 });
  p.word('01', S * 0.95, S * 0.66, S * 0.24, { align: 'right', fill: PAPER, mode: 'wire', width: Math.max(1, S / 420) });
  // furniture
  cropMarks(p, S * 0.035, S * 0.035, S * 0.93, S * 0.93, S * 0.035, { fill: PAPER, width: Math.max(1, S / 320) });
  p.micro('NULL//PULSE  TR.01  130 BPM  F MINOR  01:28.6', S * 0.06, S * 0.955, { size: S * 0.018, fill: PAPER, alpha: 0.85 });
  p.micro('EMOTIONAL ELECTRONIC / PIANO GLITCH', S * 0.975, S * 0.5, { size: S * 0.016, fill: PAPER, rotate: PI / 2, alpha: 0.7 });
}

/** Segmented heart outline (Vectorheart) as pen lines; `drawn` of `segs` segments. */
function vectorHeart(p, cx, cy, size, { segs = 28, drawn = segs, width = 3, fill = PAPER, nodes = true, gap = 0.2, alpha = 1 } = {}) {
  const s = size / 17, pt = u => { const a = u * TAU; return [cx + 16 * Math.sin(a) ** 3 * s, cy - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s]; };
  for (let i = 0; i < Math.min(segs, Math.floor(drawn)); i++) {
    const [x0, y0] = pt((i + gap / 2) / segs), [x1, y1] = pt((i + 1 - gap / 2) / segs);
    p.line(x0, y0, x1, y1, { stroke: fill, width, alpha });
    if (nodes) { const [nx, ny] = pt(i / segs); p.rect(nx - width * 0.7, ny - width * 0.7, width * 1.4, width * 1.4, { fill, alpha }); }
  }
  return pt;
}

/** TRACK 02 — SYNAPTIC ERROR: neural mesh, an acid overload slab, the heart the melody draws. */
export function synapticArt(p, S, t = 1e9, o = {}) {
  const h01 = (...x) => Math.abs(hash(...x)), ACID = THEMES['synaptic-error'].accent, bass = o.bass ?? 0, k = V.expoOut(clamp(t / 1.1, 0, 1));
  p.rect(0, 0, S, S, { fill: INK });
  for (let i = 1; i < 12; i++) p.rect(S * i / 12, 0, 1, S, { fill: PAPER, alpha: 0.05 });
  // overload slab: acid band across the lower third, cut by ink halftone and a live oscilloscope trace
  const slabW = S * 1.1 * V.backOut(clamp(t / 0.7, 0, 1), 1.3), sy = S * 0.6, sh = S * 0.17 * (1 + bass * 0.08);
  p.poly([[-S * 0.05, sy + sh * 0.25], [slabW - S * 0.05, sy], [slabW - S * 0.05, sy + sh], [-S * 0.05, sy + sh * 1.2]], { fill: ACID });
  p.group({ clip: [0, sy - 2, S, sh * 1.3] }, q => {
    q.dots(S * 0.45, sy - 2, S * 0.55, sh * 1.3, { cell: S * 0.018, fill: INK, from: 1, alpha: 0.48 });
    // High-voltage oscilloscope fracture slashing across the overload slab
    const wave = [];
    for (let i = 0; i <= 26; i++) {
      const u = i / 26, wx = u * S;
      const spike = (i % 5 === 2 ? 1 : i % 3 === 0 ? -0.75 : 0.25) * (0.55 + bass * 0.9) * sh * 0.42;
      wave.push([wx, sy + sh * (0.56 - u * 0.12) + spike * k]);
    }
    q.poly(wave, { stroke: INK, width: Math.max(1.6, S / 260), close: false, alpha: 0.9 });
  });
  // neural mesh: jittered 6×6 nodes, edges to the nearest two, select nodes firing in acid green
  const nodes = [];
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) nodes.push([S * (0.1 + 0.16 * i + (h01(i, j, 31) - 0.5) * 0.08), S * (0.12 + 0.15 * j + (h01(i, j, 32) - 0.5) * 0.08)]);
  nodes.forEach(([x, y], n) => {
    const near = nodes.map((b, m) => [Math.hypot(b[0] - x, b[1] - y), m]).filter(([, m]) => m !== n).sort((a, b) => a[0] - b[0]).slice(0, 2);
    const firing = h01(n, 5) < 0.22;
    for (const [, m] of near) if (h01(n, m, 3) < k) p.line(x, y, nodes[m][0], nodes[m][1], { stroke: firing ? ACID : PAPER, width: Math.max(1, S / (firing ? 480 : 700)), alpha: firing ? 0.55 : 0.32 });
    const ns = S * (firing ? 0.016 : 0.012);
    p.rect(x - ns / 2, y - ns / 2, ns, ns, { fill: firing ? ACID : PAPER, alpha: firing ? 0.95 : 0.68 });
  });
  // the Vectorheart, drawn segment by segment + radial synaptic discharge rings around entry dip
  const hx = S * 0.42, hy = S * 0.48, segs = 28, hs = S * 0.27 * (1 + bass * 0.04);
  const pt = vectorHeart(p, hx, hy, hs, { segs, drawn: segs * k, width: Math.max(2, S * 0.012) });
  const [dx, dy] = pt(0); // the dip of the heart: where the compressed signal enters
  p.arc(dx, dy, S * (0.06 + bass * 0.025) * k, -PI * 0.85, PI * 0.35, { stroke: ACID, width: Math.max(1.2, S / 360), alpha: 0.72 });
  p.arc(dx, dy, S * 0.095 * k, PI * 0.1, PI * 1.1, { stroke: PAPER, width: Math.max(1, S / 520), alpha: 0.35, dash: [3, 5] });
  p.rect(dx - S * 0.018, dy - S * 0.018, S * 0.036, S * 0.036, { fill: ACID });
  p.micro('C#5 E5 G#5 → C#6', dx + S * 0.03, dy + S * 0.006, { size: S * 0.017, fill: PAPER });
  // lettering
  const size = S * 0.13;
  p.word('SYNAPTIC', S * 0.06, S * 0.05, size, { fill: PAPER, aspect: 0.66 });
  p.word('ERROR', S * 0.06, S * 0.05 + size + S * 0.02, size * 0.86, { fill: PAPER, mode: 'stencil', gap: S * 0.005, aspect: 0.66 });
  p.word('02', S * 0.95, S * 0.79, S * 0.17, { align: 'right', fill: PAPER, mode: 'wire', width: Math.max(1, S / 420) });
  cropMarks(p, S * 0.035, S * 0.035, S * 0.93, S * 0.93, S * 0.035, { fill: PAPER, width: Math.max(1, S / 320) });
  p.micro('NULL//PULSE  TR.02  155 BPM  C#m → Dm  01:45.3', S * 0.06, S * 0.955, { size: S * 0.018, fill: PAPER, alpha: 0.85 });
  p.micro('NEURO / GLITCH DRUM & BASS  ·  OVERLOAD', S * 0.975, S * 0.5, { size: S * 0.016, fill: PAPER, rotate: PI / 2, alpha: 0.7 });
}

/** Delicate 4-point starlight sparkle (luminous geometry for AFTERLIGHT). */
function star4(p, cx, cy, r, o = {}) {
  const k = r * 0.22;
  p.poly([[cx, cy - r], [cx + k, cy - k], [cx + r, cy], [cx + k, cy + k], [cx, cy + r], [cx - k, cy + k], [cx - r, cy], [cx - k, cy - k]], o);
}

/**
 * Horizontal segmented semicircle sun (9 bands by default): `drawn` bands shown from bottom to top,
 * `missing` band omitted (top band open = radiant memory that cannot be held forever).
 */
function sunBands(p, cx, hy, R, { bands = 9, drawn = bands, missing = -1, fill = '#C2A15E', alpha = 1, gap = 0.24, shiftX = 0, shiftY = 0, stroke = null, width = 1 } = {}) {
  const step = R / bands;
  for (let i = 0; i < Math.min(bands, Math.ceil(drawn)); i++) {
    if (i === missing) continue;
    const yBottom = hy - i * step;
    const bh = step * (1 - gap);
    const yMid = Math.min(R * 0.99, (i + 0.5) * step);
    const hw = Math.sqrt(Math.max(0, R * R - yMid * yMid));
    if (hw < 1) continue;
    p.rect(cx + shiftX - hw, yBottom - bh + shiftY, hw * 2, bh, stroke ? { stroke, width, alpha } : { fill, alpha });
  }
}

/**
 * TRACK 03 — AFTERLIGHT: Radiant Nostalgia daylight editorial cover.
 * Paper #F7F8F6 · Pale Blue #BCD3E6 · Faded Gold #C2A15E · Ink #101418 (zero gold text on paper).
 * Combines cropped 35mm overexposed sky & prism plates, 9-band segmented gold sun (top band open)
 * with 2 bass-reactive pale-blue afterimages, translucent Vectorheart glass arcs, and B♭–D–F–E♭ rules.
 */
export function afterlightArt(p, S, t = 1e9, o = {}) {
  const TH = THEMES.afterlight;
  const BG = TH.paper, FG = TH.ink, GOLD = TH.accent, SKY = TH.second;
  const bass = o.bass ?? 0, k = V.expoOut(clamp(t / 1.15, 0, 1)), lw = Math.max(1, S / 420);
  p.rect(0, 0, S, S, { fill: BG });

  // Swiss 12-column hairline grid
  for (let i = 1; i < 12; i++) p.rect(S * i / 12, 0, 1, S, { fill: FG, alpha: 0.045 });
  for (let i = 1; i < 12; i++) p.rect(0, S * i / 12, S, 1, { fill: FG, alpha: 0.035 });

  // Cropped analog summer sky collage frame (upper-right asymmetric editorial window)
  const skyX = S * 0.43, skyY = S * 0.06, skyW = S * 0.51, skyH = S * 0.49;
  p.photo(afterlightPlate('sky'), skyX, skyY, skyW, skyH, { crop: [0.05, 0.04, 0.9, 0.9], alpha: 0.92 * k, fallback: SKY });
  p.rect(skyX, skyY, skyW, skyH, { stroke: FG, width: lw * 0.85, alpha: 0.32 * k });
  p.micro('EXP 03 // SUMMER SKY', skyX + S * 0.015, skyY + S * 0.032, { size: S * 0.015, fill: FG, alpha: 0.72 * k });

  // Second cropped photographic strip: sunlit glass refraction behind the motif rules
  const prX = S * 0.06, prY = S * 0.655, prW = S * 0.54, prH = S * 0.175;
  p.photo(afterlightPlate('prism'), prX, prY, prW, prH, { crop: [0.08, 0.18, 0.86, 0.64], alpha: 0.78 * k, fallback: SKY });
  p.rect(prX, prY, prW, prH, { stroke: FG, width: lw * 0.75, alpha: 0.25 * k });

  // Horizon & 9-band segmented Faded Gold sun (top band missing = unfinished memory)
  const hy = S * 0.605, sx = S * 0.45, R = S * 0.245 * (1 + bass * 0.03);
  const echoShift = S * (0.048 + bass * 0.045) * k;
  // Two pale-blue shifted afterimage echoes (3-step canon)
  sunBands(p, sx, hy, R, { bands: 9, drawn: 9 * k, missing: 8, fill: SKY, alpha: 0.42, gap: 0.26, shiftX: echoShift * 2.0, shiftY: -S * 0.01 });
  sunBands(p, sx, hy, R, { bands: 9, drawn: 9 * k, missing: 8, fill: SKY, alpha: 0.72, gap: 0.26, shiftX: echoShift, shiftY: -S * 0.004 });
  // Primary Faded Gold segmented sun
  sunBands(p, sx, hy, R, { bands: 9, drawn: 9 * k, missing: 8, fill: GOLD, alpha: 0.95, gap: 0.24 });

  // Luminous Vectorheart glass arcs & starlight geometry sweeping across the sky frame
  p.arc(sx + S * 0.06, hy - S * 0.06, R * 1.38 * k, -PI * 0.92, -PI * 0.08, { stroke: FG, width: lw * 0.9, alpha: 0.28 * k });
  p.arc(sx + S * 0.06, hy - S * 0.06, R * 1.18 * k, -PI * 0.74, PI * 0.05, { stroke: GOLD, width: lw * 1.8, alpha: 0.55 * k });
  p.line(sx - R * 0.35, hy - R * 1.12, sx + R * 1.48, hy - R * 0.12, { stroke: FG, width: lw * 0.8, dash: [3, 5], alpha: 0.35 * k });
  star4(p, sx + R * 0.78, hy - R * 0.94, S * 0.028 * (1 + bass * 0.22) * k, { fill: GOLD, alpha: 0.95 });
  star4(p, sx - R * 0.62, hy - R * 0.72, S * 0.016 * k, { fill: FG, alpha: 0.7 });
  star4(p, S * 0.87, S * 0.15, S * 0.02 * k, { fill: BG, stroke: FG, width: lw * 0.8, alpha: 0.85 });

  // Crisp ink horizon line
  p.line(S * 0.035, hy, S * 0.965, hy, { stroke: FG, width: lw * 1.25, alpha: 0.9 });

  // 4 vertical Faded Gold motif rules below the horizon: B♭ · D · F · E♭ (+4, +3, −2 heights)
  const motif = [
    ['Bb4', 0.13, 0.105],
    ['D5',  0.24, 0.145],
    ['F5',  0.37, 0.185],
    ['Eb5', 0.50, 0.160],
  ];
  for (const [label, ux, hFrac] of motif) {
    const mx = S * ux, mh = S * hFrac * k;
    p.rect(mx - lw * 1.6, hy + 1, lw * 3.2, mh, { fill: GOLD, alpha: 0.95 });
    p.line(mx, hy + mh + 2, mx, hy + mh + S * 0.025, { stroke: FG, width: lw * 0.8, alpha: 0.45 });
    // Labels strictly in Ink #101418 (never gold text on paper)
    p.micro(label, mx, hy + mh + S * 0.048, { size: S * 0.017, fill: FG, align: 'center', alpha: 0.9 * k });
  }

  // Asymmetric Swiss editorial typography: solid AFTER / crisp 1.4px wire LIGHT, wire 03
  const size = S * 0.165;
  p.word('AFTER', S * 0.06, S * 0.065, size, { fill: FG, aspect: 0.7 });
  p.word('LIGHT', S * 0.06, S * 0.065 + size + S * 0.022, size * 0.9, { fill: FG, mode: 'wire', width: Math.max(1.2, S / 290), aspect: 0.72 });
  p.word('03', S * 0.945, S * 0.725, S * 0.2, { align: 'right', fill: FG, mode: 'wire', width: Math.max(1.1, S / 360) });

  // Editorial registration crop marks & metadata (all Ink)
  cropMarks(p, S * 0.035, S * 0.035, S * 0.93, S * 0.93, S * 0.035, { fill: FG, width: Math.max(1, S / 340) });
  p.micro('NULL//PULSE  TR.03  146 BPM  B♭ MAJOR  01:45.2', S * 0.06, S * 0.955, { size: S * 0.0175, fill: FG, alpha: 0.88 });
  p.micro('RADIANT NOSTALGIA / EMOTIONAL ARTCORE', S * 0.975, S * 0.5, { size: S * 0.0155, fill: FG, rotate: PI / 2, alpha: 0.7 });
}

/** Album art per track id (square, drawn with a pen; animated by t). */
export const ALBUM_ART = { 'lost-signal': albumArt, 'synaptic-error': synapticArt, afterlight: afterlightArt };

/**
 * TRACK 02 result composition (replaces the shared rank figure): the neural mesh and the
 * Vectorheart, completed as far as the run stayed in sync — one segment per 1/28 of SYNC RATE.
 * S: a solid heart in the acid field. A: the overload slab. B: wire heart over halftone.
 * C: a heart that stops half way. F/practice: the mesh severed, heart segments falling out.
 */
function synapticResult(p, W, H, t, o, [bg, fg, acc], rank, k, settle) {
  const h01 = (...x) => Math.abs(hash(...x)), segs = 28;
  const sync = o.practice ? 0.5 : clamp(o.syncRate ?? 0, 0, 1), drawn = Math.max(rank === 'F' ? 0 : 3, Math.round(segs * sync));
  const broken = rank === 'F' || rank === 'P';
  // the overload slab (A) sits behind everything
  if (rank === 'A') {
    const sy = H * 0.36, sh = H * 0.12;
    p.poly([[-W * 0.05, sy + sh * 0.3], [W * 1.05 * k, sy], [W * 1.05 * k, sy + sh], [-W * 0.05, sy + sh * 1.25]], { fill: acc });
    p.group({ clip: [0, sy - 2, W, sh * 1.4] }, q => q.dots(W * 0.5, sy - 2, W * 0.5, sh * 1.4, { cell: W * 0.02, fill: INK, from: 1, alpha: 0.45 }));
  }
  if (rank === 'B') p.dots(0, H * 0.3, W * 0.55, H * 0.3, { cell: W * 0.02, fill: INK, from: 3, alpha: 0.4 });
  // neural mesh over the upper field: 5 × 5 jittered nodes, edges to the nearest two
  const nodes = [];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) nodes.push([W * (0.1 + 0.2 * i + (h01(i, j, 41) - 0.5) * 0.1), H * (0.08 + 0.12 * j + (h01(i, j, 42) - 0.5) * 0.06)]);
  const lw = Math.max(1, W / 540);
  nodes.forEach(([x, y], n) => {
    const near = nodes.map((b, m) => [Math.hypot(b[0] - x, b[1] - y), m]).filter(([, m]) => m !== n).sort((a, b) => a[0] - b[0]).slice(0, 2);
    for (const [, m] of near) {
      if (h01(n, m, 7) > k) continue;
      const [bx, by] = nodes[m];
      if (broken && h01(n, m, 9) < 0.45) { // severed: only the first third, slipped
        p.line(x, y, lerp(x, bx, 0.33), lerp(y, by, 0.33) + lw * 3, { stroke: fg, width: lw, alpha: 0.3 });
        continue;
      }
      p.line(x, y, bx, by, { stroke: fg, width: lw, alpha: rank === 'S' ? 0.4 : 0.28 });
    }
    const lit = h01(n, 5) < sync, r = lw * 2.5;
    p.rect(x - r, y - r, r * 2, r * 2, { fill: lit && rank !== 'S' ? acc : fg, alpha: lit ? 1 : 0.55 });
    if (lit && bg === PAPER) p.rect(x - r, y - r, r * 2, r * 2, { stroke: INK, width: lw }); // acid needs an ink edge on paper
  });
  // the Vectorheart
  const hx = W * 0.6, hy = H * 0.33, hs = W * 0.3, width = Math.max(2, W * (rank === 'S' ? 0.016 : rank === 'B' || rank === 'C' ? 0.006 : 0.011));
  const shown = settle ? drawn : drawn * k;
  if (!broken) {
    const pt = vectorHeart(p, hx, hy, hs, { segs, drawn: shown, width, fill: fg, nodes: rank !== 'C', gap: rank === 'C' ? 0.45 : 0.2 });
    const [dx, dy] = pt(0), sq = W * 0.034;
    p.rect(dx - sq / 2, dy - sq / 2, sq, sq, { fill: rank === 'S' ? INK : acc });
    if (bg === PAPER) p.rect(dx - sq / 2, dy - sq / 2, sq, sq, { stroke: INK, width: lw * 1.5 });
    if (drawn < segs) { const [ex, ey] = pt(drawn / segs); p.rect(ex - sq * 0.3, ey - sq * 0.3, sq * 0.6, sq * 0.6, { stroke: fg, width: lw }); }
  } else {
    const pt = vectorHeart(p, hx, hy, hs, { segs, drawn: 0 });
    for (let i = 0; i < segs; i++) { // every segment drops by its own amount; the misses fall furthest
      const fall = (h01(i, 13) * 0.5 + (i % 4 === 1 ? 0.5 : 0)) * H * 0.16 * (settle ? 1 : k), slip = (h01(i, 14) - 0.5) * W * 0.03;
      const [x0, y0] = pt((i + 0.1) / segs), [x1, y1] = pt((i + 0.9) / segs);
      p.line(x0 + slip, y0 + fall, x1 + slip, y1 + fall + (h01(i, 15) - 0.5) * W * 0.02, { stroke: i % 4 === 1 ? acc : fg, width, alpha: 0.85 });
    }
  }
  p.micro(`SYNAPSE ${String(o.practice ? 0 : drawn).padStart(2, '0')}/${segs}`, hx + hs * 0.95, hy + hs * 0.95, { size: Math.max(8, H * 0.014), fill: fg, align: 'right', alpha: 0.8 });
}

/**
 * TRACK 01 result composition: the signal arc reaches for the receiver in the top-right corner.
 * One segment per 1/18 of SYNC RATE stays connected; the rest fall apart into pixels. The lost
 * piece floats away by (1 − ACCURACY). S: the lost piece is back in the arc and the signal reaches
 * the receiver. A/B: a dashed link (B only part way). C: no link. F: the arc collapses. Practice: a
 * wire outline only.
 */
function lostSignalResult(p, W, H, t, o, [bg, fg, acc], rank, k, settle) {
  const h01 = (...x) => Math.abs(hash(...x)), segs = 18, LOST = 11, lw = Math.max(1, W / 540);
  const sync = o.practice ? 0 : clamp(o.syncRate ?? 0, 0, 1), accuracy = clamp(o.accuracy ?? 0, 0, 1);
  const connected = rank === 'S' ? segs : o.practice ? 0 : Math.max(rank === 'F' ? 2 : 4, Math.min(segs - 1, Math.round(segs * sync)));
  const ox = W * 0.4, oy = H * 0.6, R = W * 0.5, a0 = -PI / 2, span = (PI / 2) / segs, wMax = W * 0.1, seam = 1.6 / R;
  const grow = settle ? 1 : k, collapse = rank === 'F' ? 1 : 0;
  const at = (a, r = R) => [ox + Math.cos(a) * r, oy + Math.sin(a) * r];
  let lostMid = null;
  for (let i = 0; i < segs * grow; i++) {
    const w = lerp(2, wMax, ease(i / segs)), s0 = a0 + i * span + seam, s1 = a0 + (i + 1) * span - seam;
    if (i === LOST) lostMid = { s0, s1, w };
    if (o.practice) { p.band(ox, oy, R, w, s0, s1, { stroke: fg, width: lw, alpha: 0.6 }); continue; }
    if (i === LOST && rank !== 'S') continue; // drawn below, floating
    if (i < connected) {
      const drop = collapse * h01(i, 21) * H * 0.05;
      p.band(ox, oy + drop, R, w, s0, s1, { fill: rank === 'S' && i === LOST ? acc : fg });
      continue;
    }
    // past the sync: the segment falls apart into squares, the later ones furthest
    const lost = (i - connected + 1) / (segs - connected + 1);
    for (let c = 0; c < 4; c++) {
      const a = lerp(s0, s1, (c + 0.5) / 4), sz = w * (0.25 + h01(i, c, 3) * 0.35);
      const [x, y] = at(a), drop = (h01(i, c, 4) * 0.6 + lost) * H * 0.12 * (settle ? 1 : k);
      p.rect(x - sz / 2 + (h01(i, c, 5) - 0.5) * W * 0.03, y - sz / 2 + drop, sz, sz, { fill: fg, alpha: 0.8 - lost * 0.45 });
    }
  }
  // the receiver, top right, and the link to it
  const rx = W * 0.9, ry = H * 0.1, rs = W * 0.03;
  if (lostMid && !o.practice) {
    // the gap grows with the missed accuracy but stays inside the frame (≤ 1.4 × the heaviest segment)
    const gap = rank === 'S' ? 0 : wMax * (0.5 + (1 - accuracy) * 0.9) * (settle ? 1 : k), r = R + gap, mid = (lostMid.s0 + lostMid.s1) / 2;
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
  }
  if (o.practice) return; // a practice run is not a reading of the signal
  const reached = rank === 'S' || rank === 'A';
  p.rect(rx - rs / 2, ry - rs / 2, rs, rs, reached ? { fill: rank === 'S' ? fg : acc } : { stroke: fg, width: lw * 1.5 });
  if (reached && bg === PAPER) p.rect(rx - rs / 2, ry - rs / 2, rs, rs, { stroke: INK, width: lw });
  const label = rank === 'S' ? `SIGNAL RESTORED ${segs}/${segs}` : `SIGNAL ${String(connected).padStart(2, '0')}/${segs}`;
  p.micro(label, rx + rs / 2, ry + rs * 1.6, { size: Math.max(8, H * 0.014), fill: fg, align: 'right', alpha: 0.85 });
}

/**
 * TRACK 03 result composition: scattered summer memory frames & segmented gold sun bands
 * reconstruct proportionally to SYNC RATE (18 units: MEMORY nn/18).
 * S: radiant sunlit gold print, full 18/18 restored memory + Vectorheart glass halo (MEMORY RESTORED 18/18).
 * A: crisp daylight sky plate + near-complete golden sun + pale-blue afterimage echo.
 * B: horizon mist collage + half-assembled sun bands & drifting prism shards.
 * C: quiet pale-blue wire sun & open registration marks.
 * F: poignant unfinished memory on soft dusk-paper, cropped frames drifting downward into afterimages.
 * P: wire horizon outline (practice).
 */
function afterlightResult(p, W, H, t, o, [bg, fg, acc], rank, k, settle) {
  const TH = THEMES.afterlight, GOLD = TH.accent, SKY = TH.second, LIGHT = TH.paper;
  const h01 = (...x) => Math.abs(hash(...x)), units = 18, bands = 9, lw = Math.max(1, W / 540);
  const sync = o.practice ? 0 : clamp(o.syncRate ?? 0, 0, 1);
  const restored = rank === 'S' ? units : o.practice ? 0 : Math.max(rank === 'F' ? 2 : 4, Math.min(units - 1, Math.round(units * sync)));
  const grow = settle ? 1 : k;

  // Editorial photographic collage window on the right half
  const cx = W * 0.62, hy = H * 0.485, R = W * 0.30;
  const plateName = rank === 'S' ? 'sky' : rank === 'A' ? 'sky' : rank === 'B' ? 'horizon' : 'prism';
  const fx = W * 0.38, fy = H * 0.085, fw = W * 0.56, fh = H * 0.385;
  if (!o.practice) {
    const dropF = rank === 'F' ? H * 0.04 * grow : 0;
    p.photo(afterlightPlate(plateName), fx, fy + dropF, fw, fh, {
      crop: rank === 'F' ? [0.12, 0.14, 0.78, 0.78] : [0.06, 0.06, 0.88, 0.88],
      alpha: (rank === 'S' ? 0.58 : rank === 'F' ? 0.45 : 0.88) * grow,
      fallback: SKY,
    });
    p.rect(fx, fy + dropF, fw, fh, { stroke: fg, width: lw, alpha: 0.35 * grow });
    if (rank === 'S' || rank === 'A') {
      // Secondary sunlit prism strip overlapping the horizon
      p.photo(afterlightPlate('prism'), W * 0.48, hy + H * 0.015, W * 0.46, H * 0.095, {
        crop: [0.05, 0.22, 0.9, 0.56], alpha: (rank === 'S' ? 0.55 : 0.75) * grow, fallback: SKY,
      });
      p.rect(W * 0.48, hy + H * 0.015, W * 0.46, H * 0.095, { stroke: fg, width: lw * 0.8, alpha: 0.28 * grow });
    }
  }

  // Horizon line
  p.line(W * 0.06, hy, W * 0.94, hy, { stroke: fg, width: lw * 1.4, alpha: 0.85 });

  // Segmented sun (9 bands, each band = 2 memory units; S completes all 9 bands + radiant paper core)
  const sunFill = rank === 'S' ? LIGHT : GOLD;
  const echoFill = rank === 'S' ? LIGHT : SKY;
  const fullBands = Math.floor(restored / 2);
  if (o.practice) {
    sunBands(p, cx, hy, R, { bands, drawn: bands * grow, stroke: fg, width: lw, alpha: 0.5 });
  } else if (rank === 'F') {
    // Unfinished memory: bands drift gently downward as pale-blue & gold afterimage strips
    const step = R / bands;
    for (let i = 0; i < bands; i++) {
      const yMid = Math.min(R * 0.99, (i + 0.5) * step);
      const hw = Math.sqrt(Math.max(0, R * R - yMid * yMid));
      const slip = (h01(i, 31) - 0.35) * W * 0.09 * grow;
      const fall = (i >= fullBands ? H * 0.045 + h01(i, 32) * H * 0.06 : 0) * grow;
      p.rect(cx + slip - hw, hy - (i + 1) * step + fall, hw * 2, step * 0.65, {
        fill: i < fullBands ? GOLD : SKY, alpha: i < fullBands ? 0.88 : 0.55,
      });
    }
  } else {
    // Pale-blue afterimage offset echoes
    const shift = W * (rank === 'S' ? 0.032 : 0.055 + (1 - sync) * 0.05) * grow;
    sunBands(p, cx, hy, R, { bands, drawn: Math.max(2, fullBands) * grow, missing: rank === 'S' ? -1 : bands - 1, fill: echoFill, alpha: rank === 'S' ? 0.32 : 0.55, shiftX: shift * 1.7, shiftY: -H * 0.008 });
    sunBands(p, cx, hy, R, { bands, drawn: Math.max(2, fullBands) * grow, missing: rank === 'S' ? -1 : bands - 1, fill: echoFill, alpha: rank === 'S' ? 0.52 : 0.82, shiftX: shift });
    // Primary sun: solid for restored bands, subtle wire for missing upper bands
    sunBands(p, cx, hy, R, { bands, drawn: fullBands * grow, missing: rank === 'S' ? -1 : bands - 1, fill: sunFill, alpha: rank === 'C' ? 0.45 : 0.96 });
    if (rank !== 'S') {
      for (let i = fullBands; i < bands; i++) {
        const step = R / bands, yMid = Math.min(R * 0.99, (i + 0.5) * step);
        const hw = Math.sqrt(Math.max(0, R * R - yMid * yMid));
        p.rect(cx - hw, hy - (i + 1) * step, hw * 2, step * 0.72, { stroke: fg, width: lw * 0.9, dash: [lw * 3, lw * 4], alpha: 0.38 * grow });
      }
    }
  }

  // Translucent Vectorheart orbital arcs & starlight shards
  const arcs = rank === 'S' ? 3 : rank === 'A' ? 2 : 1;
  for (let i = 0; i < arcs; i++) {
    p.arc(cx + W * 0.02 * i, hy - R * 0.12, R * (1.16 + i * 0.16) * grow, -PI * 0.92, -PI * 0.05, {
      stroke: i === 0 ? (rank === 'S' ? LIGHT : GOLD) : fg, width: lw * (i === 0 ? 1.8 : 0.9), alpha: (0.6 - i * 0.14) * grow,
    });
  }
  star4(p, cx + R * 0.76, hy - R * 0.92, W * (rank === 'S' ? 0.036 : 0.024) * grow, { fill: rank === 'S' ? LIGHT : GOLD, alpha: 0.95 });
  if (rank === 'S' || rank === 'A') star4(p, fx + fw * 0.16, fy + fh * 0.22, W * 0.018 * grow, { fill: fg, alpha: 0.75 });

  // 4 motif rules below the horizon (B♭ · D · F · E♭)
  const rules = [0.055, 0.075, 0.095, 0.082];
  rules.forEach((hf, idx) => {
    const rx = W * (0.48 + idx * 0.115), rh = H * hf * grow;
    const on = idx < Math.ceil((restored / units) * 4);
    p.rect(rx - lw * 1.5, hy + 2, lw * 3, rh, { fill: on ? sunFill : fg, alpha: on ? 0.92 : 0.2 });
  });

  if (o.practice) return;
  const label = rank === 'S' ? `MEMORY RESTORED ${units}/${units}` : `MEMORY ${String(restored).padStart(2, '0')}/${units}`;
  p.micro(label, W * 0.94, hy - H * 0.014, { size: Math.max(8, H * 0.014), fill: fg, align: 'right', alpha: 0.88 });
}

/** Result composition per track id; tracks without one use the shared rank figures. */
export const RESULT_ART = { 'lost-signal': lostSignalResult, 'synaptic-error': synapticResult, afterlight: afterlightResult };

// ------------------------------------------------------------------ title poster
/**
 * o.playable   track numbers on the shelf
 * o.intensity  1 on a first visit (full assembly from far away), lower on a return (short settle)
 * o.speed      entrance tempo multiplier (a return plays the same sequence faster)
 * o.exit       seconds since PLAY was pressed: the poster breaks apart (wordmark scatters, the pink
 *              mass contracts toward the album position, the arc falls) before the library assembles
 */
export function titlePoster(p, W, H, t = 1e9, o = {}) {
  const settled = t > 1e8, beat = 60 / 130, b = t / beat;
  const te = settled ? 1e9 : t * (o.speed ?? 1), power = o.intensity ?? 1, enter = clamp(te / 0.85, 0, 1);
  const ex = o.exit == null ? 0 : clamp(o.exit / 0.36, 0, 1), xe = V.backIn(ex, 1.2);
  // The poster owns the upper/left reading area; the DOM owns the bottom/right PLAY zone.
  const wide = W > H * 1.25, top = H * .07;
  const reserve = wide ? 0 : Math.min(150, H * .42);
  const cap = Math.max(4, Math.min(H * (wide ? .24 : .19), (H - top - reserve - 54) / 2.4));
  const size = T.fit('PULSE', cap, W * (wide ? .26 : .66));
  const y = top + size * 2.4;
  const slash = T.fit('//', H * (wide ? .38 : .28), W * (wide ? .13 : .23));
  const slashX = W * (wide ? .46 : .94);
  p.rect(0, 0, W, H, { fill: INK });
  for (let i = 1; i < 8; i++) p.rect(W * i / 8, 0, 1, H, { fill: PAPER, alpha: 0.05 * (1 - ex) });
  // pink mass, lower right — on exit it contracts toward where the album will be
  // Keep the pink mass below the roster in portrait, and in the CTA lane in landscape.
  const radius = wide ? Math.min(W * .31, H * .82)
    : Math.min(W * .62, Math.max(W * .18, H * .86 - y - 54));
  const dr = radius * clamp(V.backOut(clamp((te - .1) / .52, 0, 1), 1.3), 0, 1) * (1 - xe * .85);
  const dx = lerp(W * .96, W * .5, V.smooth(ex)), dy = lerp(H * .86, H * .3, V.smooth(ex));
  p.disc(dx, dy, dr, { fill: SIGNAL });
  if (!ex) p.group({ clip: [W * 0.3, H * 0.5, W * 0.7, H * 0.5] }, q => q.dots(W * 0.3, H * 0.5, W * 0.7, H * 0.5, { cell: 9, fill: INK, from: 2, alpha: 0.4 }));
  // the arc grows in, then advances one segment every two beats (rhythmic hold); on exit it drops
  const grow = settled ? 1 : clamp(0.32 + enter * 0.56 + (Math.floor(b / 2) % 8) / 40, 0, 1);
  // on wide screens anchor the arc to the lower-center-right so it frames rather than crowds PLAY
  const R = wide ? H * 0.24 : Math.min(W * 0.82, H * 0.34), wMax = wide ? H * 0.068 : W * 0.14;
  const arcOx = wide ? W * 0.50 : -W * 0.04;
  p.group({ translate: [0, xe * H * 0.5], alpha: 1 - ex }, q => signalFigure(q, { ox: arcOx, oy: H * 1.01, R, wMax, grow, seed: 5, broken: 12 }));
  // wordmark: NULL / PULSE, with the // as two giant pink cuts (scaled cleanly on portrait)
  const asm = ex ? (gi, pi) => ({ dx: (hash(gi, pi) - 0.5) * W * 1.1 * xe, dy: (hash(pi, gi) - 0.35) * H * 0.7 * xe, r: (hash(gi, pi, 7) - 0.5) * 2.4 * xe })
    : settled ? null : (gi, pi) => {
      const q = clamp((te - 0.06 - hash(gi, pi, 4) * 0.36) / 0.28, 0, 1);
      if (q <= 0) return null;
      const j = (1 - V.backOut(q, 2)) * power;
      return { dx: (hash(gi, pi) - 0.5) * 110 * j, dy: (hash(pi, gi) - 0.5) * 72 * j };
    };
  const drop = (settled ? 0 : -H * 0.55 * power * (1 - V.backOut(clamp((te - 0.18) / 0.36, 0, 1), 1.6))) + xe * H;
  const snap = settled || ex ? 0 : (b % 4 < 0.12 ? 6 : 0);
  p.word('//', slashX + snap, top + drop, slash, { align: 'right', fill: SIGNAL });
  p.word('NULL', W * .05, top, size * 1.08, { fill: PAPER, part: asm });
  p.word('PULSE', W * .05, top + size * 1.2, size, { fill: PAPER, mode: 'stencil', gap: Math.min(size / 10, Math.max(1.2, size * .03)), part: asm });
  p.group({ alpha: 1 - ex }, q => {
    // Rhythmic signal telemetry strip above the title rule
    const barW = W * (wide ? .40 : .74);
    for (let i = 0; i < 16; i++) {
      const active = !settled && i === (Math.floor(b * 2) % 16);
      const h = active ? 8 : i % 4 === 0 ? 5 : 2;
      q.rect(W * 0.05 + i * (barW / 16), y - h - 4, 2, h, { fill: active ? SIGNAL : PAPER, alpha: active ? 1 : 0.45 });
    }
    q.rect(W * 0.05, y, barW, 4, { fill: PAPER });
    q.micro('RHYTHM ACTION  ·  SIGNAL + ECHO', W * 0.05, y + 18, { size: 9, fill: PAPER });
    // roster lines come from the registry (src/app/library-model.js rosterLines), never hard-coded names
    const roster = o.roster ?? { playable: 'TR.01 LOST SIGNAL 130  ·  PLAYABLE', production: '' };
    if (roster.playable) q.micro(roster.playable, W * 0.05, y + 32, { size: 8.5, fill: PAPER, alpha: 0.86 });
    if (roster.production) q.micro(roster.production, W * 0.05, y + 45, { size: 7.5, fill: PAPER, alpha: 0.68 });
  });
  // crop marks close in on exit (the frame becomes the album's frame)
  const inset = 10 + ex * Math.min(W, H) * 0.12;
  cropMarks(p, inset, inset, W - inset * 2, H - inset * 2, 16, { fill: PAPER, width: 1.5 });
  p.micro('NULL//PULSE  RE:SYNC  CONCEPT ALBUM', W - 6, H * 0.4, { size: 7.5, fill: PAPER, rotate: PI / 2, alpha: 0.76 * (1 - ex) });
}

// ------------------------------------------------------------------ result poster
/**
 * Rank-specific final poster — a standalone 4:5 print that is also saved/shared as a PNG.
 * o = { rank, score, title, no, difficulty, level, newBest, noHit, practice, progress, syncRate,
 *       accuracy, counts:{PERFECT,GREAT,GOOD,MISS}, early, late, maxCombo, phaseBreaks, phases,
 *       hits, accent, date }
 * The judgement record is set as data graphics (Experimental Editorial): a stacked distribution
 * bar, an EARLY/LATE balance scale and the combo / break / hit line.
 */
export function resultPoster(p, W, H, t = 1e9, o = {}) {
  const rank = o.practice ? 'P' : o.rank ?? 'F', ACC = o.accent ?? SIGNAL;
  const al = o.track === 'afterlight' ? THEMES.afterlight : null;
  const paperTheme = al ?? (o.ground === 'paper' ? { paper: o.paper ?? '#F3EEE6', ink: o.ink ?? '#1B1724', accent: ACC, accentInk: o.accentInk ?? '#1B1724' } : null);
  const onAcc = o.accentInk ?? (contrast(INK, ACC) >= 4.5 ? INK : PAPER);
  const scheme = paperTheme
    ? ({
        S: [paperTheme.accent, paperTheme.accentInk ?? paperTheme.ink, paperTheme.paper],
        A: [paperTheme.paper, paperTheme.ink, paperTheme.accent],
        B: [paperTheme.paper, paperTheme.ink, paperTheme.accent],
        C: [al ? '#EEF3F7' : paperTheme.paper, paperTheme.ink, paperTheme.accent],
        F: [al ? '#E6EDF2' : paperTheme.paper, paperTheme.ink, paperTheme.accent],
        P: [paperTheme.paper, paperTheme.ink, paperTheme.accent],
      }[rank] ?? [paperTheme.paper, paperTheme.ink, paperTheme.accent])
    : ({ S: [ACC, onAcc, PAPER], A: [INK, PAPER, ACC], B: [PAPER, INK, ACC], C: [INK, PAPER, PAPER], F: [INK, PAPER, ACC], P: [INK, PAPER, ACC] }[rank] ?? [INK, PAPER, ACC]);
  const [bg, fg, acc] = scheme;
  // accent text must stay legible on its ground (ACID GREEN or FADED GOLD on paper < 3:1): fall back to ink
  const weak = contrast(acc, bg) < 3, accText = weak ? fg : acc;
  const settle = t > 1e8, k = settle ? 1 : V.expoOut(clamp(t / 0.9, 0, 1));
  const mx = W * 0.06, cw = W - mx * 2, ms = Math.max(8, H * 0.0165);  // margin, column, micro size
  p.rect(0, 0, W, H, { fill: bg });
  for (let i = 1; i < 6; i++) p.rect(W * i / 6, 0, 1, H, { fill: fg, alpha: 0.07 });
  // composition per rank (a track can bring its own)
  if (RESULT_ART[o.track]) RESULT_ART[o.track](p, W, H, t, o, scheme, rank, k, settle);
  else if (rank === 'S') {
    p.band(W * 0.05, H * 1.02, W * 0.82, W * 0.2 * k, -PI / 2, -PI * 0.02, { fill: PAPER });
    p.disc(W * 0.85, H * 0.2, W * 0.12, { fill: onAcc });
  } else if (rank === 'A') {
    p.wedge(W, 0, W * 0.62 * k, PI / 2, PI, { fill: ACC });
    signalFigure(p, { ox: -W * 0.02, oy: H * 1.0, R: W * 0.78, wMax: W * 0.12, grow: k, seed: 7, broken: -1 });
  } else if (rank === 'B') {
    p.disc(W * 0.74 + W * 0.025, H * 0.3 + W * 0.02, W * 0.34 * k, { fill: ACC });
    p.disc(W * 0.74, H * 0.3, W * 0.34 * k, { fill: INK });
    p.dots(0, H * 0.5, W * 0.6, H * 0.5, { cell: W * 0.02, fill: INK, from: 3, alpha: 0.5 });
  } else if (rank === 'C') {
    for (let i = 1; i <= 5; i++) p.band(W * 0.7, H * 0.36, W * 0.07 * i * k, Math.max(1.5, W * 0.004), 0, PI * 1.6, { fill: PAPER, alpha: 0.6 });
  } else {
    for (let i = 0; i < 26; i++) { // fragments falling out of the frame
      const x = hash(i, 1) * W, y = H * 0.2 + hash(i, 2) * H * 0.5 + (settle ? 0 : (1 - k) * -60), sz = W * (0.01 + hash(i, 3) * 0.045);
      p.rect(x, y, sz, sz, { fill: i % 4 ? fg : acc, alpha: 0.85 });
    }
  }
  // the rank letter, assembling
  const big = rank === 'P' ? H * 0.18 : H * 0.5, word = rank === 'P' ? 'PRACTICE' : rank;
  const size = Math.min(big, T.fit(word, big, W * 0.9)), reg = W * 0.025;
  const asm = settle ? null : (gi, pi) => {
    const q = clamp((t - hash(gi, pi, 2) * 0.35) / 0.4, 0, 1);
    if (q <= 0) return null;
    const j = 1 - V.backOut(q, 2.2);
    return { dx: (hash(gi, pi) - 0.5) * W * 0.25 * j, dy: -(hash(pi, gi)) * W * 0.25 * j };
  };
  const broken = rank === 'F' ? (gi, pi, part) => ({ dy: part.row * 3 + hash(gi, pi) * 10, dx: (hash(pi, gi, 5) - 0.5) * 8, r: (hash(pi, 9) - 0.5) * 0.3 }) : null;
  if (rank === 'C') p.word(word, mx, H * 0.07, size, { fill: fg, mode: 'wire', width: Math.max(2, W * 0.005) });
  else p.word(word, mx, H * 0.07, size, { fill: fg, mode: rank === 'B' ? 'stencil' : 'fill', gap: W * 0.013, part: asm ?? broken });
  if (rank !== 'P' && rank !== 'C') p.word(word, mx + reg, H * 0.07 + reg, size, { fill: rank === 'S' ? PAPER : acc, mode: 'wire', width: Math.max(1.5, W * 0.004), alpha: 0.9 });
  // collectible stamps (NEW BEST / NO HIT / ALL PERFECT / FULL COMBO / NULL//SYNC)
  const stampY = H * 0.54, stamp = H * 0.036;
  const badges = [
    o.nullSync ? 'NULL//SYNC' : o.ap ? 'ALL PERFECT' : o.fc ? 'FULL COMBO' : '',
    o.newBest ? 'NEW BEST' : '',
    o.noHit && !o.nullSync ? 'NO HIT' : '',
  ].filter(Boolean);
  if (badges.length) {
    const label = badges.join(' / ');
    const sk = settle ? 1 : V.backOut(clamp((t - 0.5) / 0.35, 0, 1), 2);
    const stampBg = rank === 'S' ? INK : ACC;
    const stampFg = rank === 'S' ? (contrast(ACC, INK) >= 4.5 ? ACC : PAPER) : onAcc;
    p.group({ translate: [mx + (1 - sk) * -W, stampY], rotate: -0.045 }, q => {
      const sw = Math.min(cw, T.measure(label, stamp) + stamp * 0.6);
      q.rect(0, 0, sw, stamp * 1.4, { fill: stampBg });
      q.word(label, stamp * 0.3, stamp * 0.2, Math.min(stamp, T.fit(label, stamp, sw - stamp * 0.5)), { fill: stampFg });
    });
  }
  // ---- data block: judgement distribution, timing balance, combo line
  const counts = o.counts, total = counts ? counts.PERFECT + counts.GREAT + counts.GOOD + (counts.BAD??0) + counts.MISS : 0;
  if (counts && total) {
    const reveal = settle ? 1 : V.expoOut(clamp((t - 0.45) / 0.6, 0, 1));
    let y = H * 0.625;
    // an editorial panel in the ground colour keeps the record legible over any composition
    p.rect(mx - ms * 0.6, y - ms * 1.5, cw + ms * 1.2, ms * 10.4, { fill: bg, alpha: 0.9 });
    p.rect(mx - ms * 0.6, y - ms * 1.5, cw + ms * 1.2, Math.max(1, W * 0.003), { fill: fg });
    p.micro(`ACCURACY ${(100 * (o.accuracy ?? 0)).toFixed(1)}%`, mx, y, { size: ms * 1.15, fill: fg });
    p.micro(`SYNC RATE ${(100 * (o.syncRate ?? 0)).toFixed(1)}%`, mx + cw, y, { size: ms * 1.15, fill: fg, align: 'right' });
    y += ms * 0.7;
    const bh = H * 0.026, grades = [['PERFECT', fg, 'solid'], ['GREAT', fg, 'stencil'], ['GOOD', fg, 'wire'], ...(counts.BAD===undefined?[]:[['BAD',acc,'wire']]), ['MISS', acc, 'solid']];
    let x = mx;
    for (const [name, col, style] of grades) {
      const w = cw * counts[name] / total * reveal;
      if (w >= 0.5) {
        if (style === 'solid') { p.rect(x, y, w, bh, { fill: col }); if (weak && col === acc) p.rect(x, y, w, bh, { stroke: fg, width: 1.5 }); }
        else if (style === 'stencil') { p.rect(x, y, w, bh, { fill: col, alpha: 0.55 }); }
        else p.rect(x + 0.75, y + 0.75, Math.max(0, w - 1.5), bh - 1.5, { stroke: col, width: 1.5 });
      }
      x += cw * counts[name] / total * reveal;
    }
    p.rect(mx, y + bh + 2, cw, 1, { fill: fg, alpha: 0.4 });
    y += bh + ms * 1.55;
    const cols = grades.map(([name]) => `${name} ${counts[name]}`);
    cols.forEach((label, i) => p.micro(label, mx + cw * i / grades.length, y, { size: grades.length===5?ms*.82:ms, fill: i === grades.length-1 && counts.MISS ? accText : fg }));
    // EARLY | LATE balance
    y += ms * 1.4;
    const early = o.early ?? 0, late = o.late ?? 0, timed = Math.max(1, early + late), mid = mx + cw / 2, half = cw * 0.32;
    p.rect(mid - half, y, half * 2, 1, { fill: fg, alpha: 0.5 });
    p.rect(mid - 0.75, y - ms * 0.45, 1.5, ms * 0.9, { fill: fg });
    p.rect(mid - half * early / timed * reveal, y - ms * 0.25, half * early / timed * reveal, ms * 0.5, { fill: fg });
    p.rect(mid, y - ms * 0.25, half * late / timed * reveal, ms * 0.5, { fill: acc });
    if (weak && late) p.rect(mid, y - ms * 0.25, half * late / timed * reveal, ms * 0.5, { stroke: fg, width: 1 });
    p.micro(`EARLY ${early}`, mx, y + ms * 0.35, { size: ms, fill: fg });
    p.micro(`LATE ${late}`, mx + cw, y + ms * 0.35, { size: ms, fill: fg, align: 'right' });
    y += ms * 1.9;
    const phases = o.phases ? `${o.phaseBreaks ?? 0}/${o.phases}` : String(o.phaseBreaks ?? 0);
    p.micro(`MAX COMBO ${o.maxCombo ?? 0}`, mx, y, { size: ms, fill: fg });
    p.micro(o.rules==='resync-1'?([o.fc?'FC':'',o.ap?'AP':'',o.noHit?'NH':''].filter(Boolean).join(' / ')||'RE:SYNC'):`PHASE BREAK ${phases}`, mx + cw / 2, y, { size: ms, fill: fg, align: 'center' });
    p.micro(`HIT ${o.hits ?? 0}`, mx + cw, y, { size: ms, fill: o.hits ? accText : fg, align: 'right' });
  }
  // score + meta
  const digits = String(o.score ?? 0).padStart(7, '0'), zeros = Math.min(6, digits.match(/^0*/)[0].length), ds = H * 0.075;
  const shown = settle ? digits : digits.slice(0, Math.max(0, Math.ceil(7 * clamp((t - 0.3) / 0.5, 0, 1))));
  const sy = H * 0.855;
  if (zeros) p.word(digits.slice(0, zeros), mx, sy, ds, { fill: fg, mode: 'wire', alpha: 0.4 });
  const zw = zeros ? T.measure(digits.slice(0, zeros), ds) + T.cells(ds).cw * 0.55 : 0;
  p.word(shown.slice(zeros), mx + zw, sy, ds, { fill: fg });
  const tag = `${o.no ? 'TR.' + o.no + ' ' : ''}${o.title ?? 'LOST SIGNAL'} / ${o.difficulty ?? 'NORMAL'}${o.level ? ' LV' + o.level : ''}`;
  // the track title, set large enough to read in a shared thumbnail
  const ts = Math.min(ms * 1.9, T.fit(o.title ?? 'LOST SIGNAL', ms * 1.9, cw * 0.72));
  p.word(o.title ?? 'LOST SIGNAL', mx, sy - ms * 1.6 - ts, ts, { fill: fg });
  p.micro(tag, mx, sy - ms * 0.7, { size: ms, fill: fg });
  p.micro(o.practice ? 'PRACTICE RUN' : `RANK ${rank} / ${Math.floor((o.progress ?? 1) * 100)}%`, mx + cw, sy - ms * 0.7, { size: ms, fill: fg, align: 'right' });
  if (o.date) p.micro(o.date, mx + cw, sy + ds + ms * 1.3, { size: ms * 0.85, fill: fg, align: 'right', alpha: 0.7 });
  // the game's wordmark under the score: NULL // PULSE, the cut always in the brand pink
  const ws = ms * 1.05, wy = sy + ds + ms * 0.55, slashFill = bg === SIGNAL ? INK : SIGNAL;
  const nw = T.measure('NULL', ws), sw = T.measure('//', ws), gap = T.cells(ws).cw * 0.55;
  p.word('NULL', mx, wy, ws, { fill: fg });
  p.word('//', mx + nw + gap, wy, ws, { fill: slashFill });
  p.word('PULSE', mx + nw + sw + gap * 2, wy, ws, { fill: fg });
  const cm = W * 0.02;
  cropMarks(p, cm, cm, W - cm * 2, H - cm * 2, W * 0.036, { fill: fg, width: Math.max(1.5, W * 0.0035) });
  p.micro('NULL//PULSE  RESULT', W - cm * 0.75, H * 0.06, { size: ms * 0.85, fill: fg, rotate: PI / 2, alpha: 0.7 });
}
