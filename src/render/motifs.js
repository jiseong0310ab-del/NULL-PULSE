// NULL//PULSE motif library — the shared graphic vocabulary of every scene.
//
// Every track, HUD and hazard draws with these primitives, so a scene can change
// completely and still read as the same poster series:
//
//   arcs / half / quarter circles · hairline grids & coordinate rulers · square pixel
//   clusters · cropped display type · micro system text · crosshairs, ticks, markers ·
//   diagonal cut bars · segmented frames · glitch slices
//
// Colour grammar (see docs/VISUAL_SYSTEM.md):
//   SOLID #FF1E56 fill inside the arena = lethal. Decoration only uses red as hairline,
//   hatch texture or type outline, so a filled red shape always means "move".
//
// All functions take CSS px in the current transform and leave ctx state as found.

export const INK = '#09090B';
export const PAPER = '#FFFFFF';
export const SIGNAL = '#FF1E56';
export const DISPLAY = 'Roboto, system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Arial, sans-serif';
export const MONO = '"NP Mono", ui-monospace, "SF Mono", Menlo, "Roboto Mono", "DejaVu Sans Mono", Consolas, monospace';

// NP Mono (Anonymous Pro subset, OFL) is self-hosted; register it for canvas use as early as possible.
if (typeof FontFace !== 'undefined' && typeof document !== 'undefined' && document.fonts) {
  for (const [file, weight] of [['np-mono-regular.woff', '300 500'], ['np-mono-bold.woff', '600 900']]) {
    try {
      const face = new FontFace('NP Mono', `url(${new URL(`../../assets/fonts/${file}`, import.meta.url)})`, { weight });
      document.fonts.add(face); face.load().catch(() => {});
    } catch { /* fall back to system monospace */ }
  }
}
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ease = u => 1 - (1 - clamp(u, 0, 1)) ** 3;
export const lerp = (a, b, u) => a + (b - a) * u;
/** Deterministic hash noise in [0, 1). Frame-rate independent glitch. */
export const hash = (a, b = 0, c = 0) => {
  let h = Math.imul((a | 0) * 73856093 ^ (b | 0) * 19349663 ^ (c | 0) * 83492791, 2654435761) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 1274126177) >>> 0; h ^= h >>> 16;
  return (h % 100000) / 100000;
};

// ------------------------------------------------------------------ fonts & measuring
const widths = new Map();
export function displayFont(ctx, size, weight = 900) { ctx.font = `${weight} ${Math.round(size)}px ${DISPLAY}`; }
export function monoFont(ctx, size, weight = 600) { ctx.font = `${weight} ${size}px ${MONO}`; }
/** Text width for the current ctx.font (cached; the poster reuses a small set of words). */
export function measure(ctx, text) {
  const key = ctx.font + '|' + text;
  let w = widths.get(key);
  if (w === undefined) {
    if (widths.size > 600) widths.clear();
    w = ctx.measureText(text).width;
    widths.set(key, w);
  }
  return w;
}
/** Largest display size ≤ max so that the squashed text fits maxWidth. */
export function fitSize(ctx, text, max, maxWidth, squash = 1) {
  displayFont(ctx, 100);
  const w = measure(ctx, text) / 100 * squash;
  return Math.max(10, Math.min(max, maxWidth / Math.max(1e-3, w)));
}

// ------------------------------------------------------------------ textures
const patterns = new WeakMap();
function tile(w, h) {
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return new OffscreenCanvas(w, h);
}
/**
 * Print texture: diagonal hatch (`/`, `\`), horizontal slats (`-`) or halftone dots (`.`).
 * Rendered at 2× and scaled back so it stays crisp on retina.
 */
export function texture(ctx, kind = '/', color = PAPER, gap = 6, weight = 1) {
  let cache = patterns.get(ctx);
  if (!cache) patterns.set(ctx, cache = new Map());
  const key = kind + color + gap + weight;
  if (cache.has(key)) return cache.get(key);
  const k = 2, n = gap * k, c = tile(n, n), g = c.getContext('2d');
  g.strokeStyle = g.fillStyle = color; g.lineWidth = weight * k;
  g.beginPath();
  if (kind === '/' || kind === '\\') {
    const flip = kind === '\\';
    for (const o of [-n, 0, n]) {
      g.moveTo(flip ? o : o, flip ? 0 : n); g.lineTo(flip ? o + n : o + n, flip ? n : 0);
    }
    g.stroke();
  } else if (kind === '-') { g.fillRect(0, 0, n, weight * k); }
  else { g.arc(n / 2, n / 2, weight * k * 0.9, 0, TAU); g.fill(); }
  const pattern = ctx.createPattern(c, 'repeat');
  try { pattern.setTransform(new DOMMatrix().scale(1 / k)); } catch { /* older Safari: 2× texture */ }
  cache.set(key, pattern);
  return pattern;
}

// ------------------------------------------------------------------ micro system text
/** Small monospace label — the "system" voice of the poster. */
export function micro(ctx, text, x, y, { size = 9, align = 'left', color = PAPER, alpha = 0.6, weight = 600, baseline = 'alphabetic', rotate = 0 } = {}) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha *= alpha; ctx.fillStyle = color;
  monoFont(ctx, size, weight); ctx.textAlign = align; ctx.textBaseline = baseline;
  if (rotate) { ctx.translate(x, y); ctx.rotate(rotate); ctx.fillText(text, 0, 0); }
  else ctx.fillText(text, x, y);
  ctx.restore();
}

// ------------------------------------------------------------------ cropped display type
/**
 * Large, condensed display type, optionally sliced into horizontal bands that are offset
 * against each other (print mis-registration / glitch cut).
 *
 * o.mode     'fill' | 'stroke' | 'hatch'
 * o.squash   horizontal compression (condensed poster type)
 * o.cuts     number of horizontal cuts; o.shift = max band offset (px); o.seed
 * o.split    {at: 0..1 of cap height, dx} — two halves sliding apart
 * o.clip     [x, y, w, h] — crop window (type is cut by layout, not shrunk)
 */
export function cutText(ctx, text, x, y, size, o = {}) {
  const { align = 'left', mode = 'fill', color = PAPER, alpha = 1, squash = 0.84, lineWidth = 1.25,
    cuts = 0, shift = 0, seed = 0, split = null, clip = null, weight = 900, track = 0 } = o;
  if (alpha <= 0.005 || !text) return 0;
  ctx.save();
  displayFont(ctx, size, weight);
  const w = (measure(ctx, text) + track * (text.length - 1)) * squash;
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  if (clip) { ctx.beginPath(); ctx.rect(...clip); ctx.clip(); }
  ctx.globalAlpha *= alpha;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  if (mode === 'stroke') { ctx.strokeStyle = color; ctx.lineWidth = lineWidth / squash; ctx.lineJoin = 'miter'; }
  else ctx.fillStyle = mode === 'hatch' ? texture(ctx, '/', color, 5, 1) : color;
  const cap = size * 0.74, top = y - cap - size * 0.06, bottom = y + size * 0.06;
  const bands = [];
  if (split) {
    const mid = top + (bottom - top) * split.at;
    bands.push([top - size, mid, -split.dx], [mid, bottom + size, split.dx]);
  } else if (cuts > 0) {
    const edges = [top - size];
    for (let i = 1; i <= cuts; i++) edges.push(top + (bottom - top) * (i - 0.5 + hash(seed, i) * 0.8) / cuts);
    edges.push(bottom + size); edges.sort((a, b) => a - b);
    for (let i = 0; i < edges.length - 1; i++) bands.push([edges[i], edges[i + 1], shift * (hash(seed, i, 7) * 2 - 1)]);
  } else bands.push([top - size, bottom + size, 0]);
  for (const [y0, y1, dx] of bands) {
    ctx.save();
    if (bands.length > 1) { ctx.beginPath(); ctx.rect(-1e4, y0, 2e4, y1 - y0); ctx.clip(); }
    ctx.translate(x0 + dx, y); ctx.scale(squash, 1);
    if (track) {
      let cx = 0;
      for (const ch of text) { mode === 'stroke' ? ctx.strokeText(ch, cx, 0) : ctx.fillText(ch, cx, 0); cx += measure(ctx, ch) + track / squash; }
    } else if (mode === 'stroke') ctx.strokeText(text, 0, 0);
    else ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  ctx.restore();
  return w;
}

// ------------------------------------------------------------------ coordinate furniture
/** Ruler with minor/major ticks. `keep` < 1 drops ticks deterministically (dissolve). */
export function ruler(ctx, x, y, length, { vertical = false, step = 8, major = 5, tick = 3, majorTick = 7, side = 1,
  alpha = 0.4, color = PAPER, labels = false, from = 0, keep = 1, seed = 0, labelEvery = 1 } = {}) {
  if (alpha <= 0.005) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color;
  const n = Math.floor(length / step);
  for (let i = 0; i <= n; i++) {
    if (keep < 1 && hash(seed, i, 3) > keep) continue;
    const big = i % major === 0, len = big ? majorTick : tick, p = i * step;
    if (vertical) ctx.fillRect(side > 0 ? x : x - len, y + p, len, 1);
    else ctx.fillRect(x + p, side > 0 ? y : y - len, 1, len);
    if (labels && big && (i / major) % labelEvery === 0) {
      monoFont(ctx, 7, 500); ctx.textBaseline = 'middle';
      const label = String(from + i / major).padStart(2, '0');
      if (vertical) { ctx.textAlign = side > 0 ? 'left' : 'right'; ctx.fillText(label, x + side * (len + 2), y + p); }
      else { ctx.textAlign = 'left'; ctx.fillText(label, x + p + 2, y + side * (len + 3)); }
    }
  }
  ctx.restore();
}

export function crosshair(ctx, x, y, r, { gap = 3, rot = 0, alpha = 1, color = PAPER, box = 0, width = 1 } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
  ctx.moveTo(-r, 0); ctx.lineTo(-gap, 0); ctx.moveTo(gap, 0); ctx.lineTo(r, 0);
  ctx.moveTo(0, -r); ctx.lineTo(0, -gap); ctx.moveTo(0, gap); ctx.lineTo(0, r);
  if (box) ctx.rect(-box, -box, box * 2, box * 2);
  ctx.stroke(); ctx.restore();
}

/** Printer's registration mark. */
export function registration(ctx, x, y, r, { alpha = 0.5, color = PAPER } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = color; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU);
  ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
  ctx.stroke(); ctx.restore();
}

/** Coordinate marker: + with a micro readout. */
export function marker(ctx, x, y, label, { alpha = 0.7, color = PAPER, size = 4, align = 'left' } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color;
  ctx.fillRect(x - size, y - 0.5, size * 2 + 1, 1); ctx.fillRect(x - 0.5, y - size, 1, size * 2 + 1);
  ctx.restore();
  if (label) micro(ctx, label, x + (align === 'left' ? size + 3 : -size - 3), y - 3, { alpha: alpha * 0.85, color, size: 7, align });
}

/** Corner brackets around a box. */
export function brackets(ctx, x, y, w, h, len = 8, { alpha = 1, color = PAPER, width = 1 } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
  for (const [sx, sy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const px = x + sx * w, py = y + sy * h, dx = sx ? -len : len, dy = sy ? -len : len;
    ctx.moveTo(px + dx, py); ctx.lineTo(px, py); ctx.lineTo(px, py + dy);
  }
  ctx.stroke(); ctx.restore();
}

// ------------------------------------------------------------------ arcs
/** Large arc with optional degree ticks — a "vector ornament" / UI dial fragment. */
export function arc(ctx, cx, cy, r, a0, a1, { width = 1, alpha = 1, color = PAPER, dash = null, ticks = 0, tickLen = 5,
  majorEvery = 0, keep = 1, seed = 0 } = {}) {
  if (alpha <= 0.005 || r <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = color; ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
  if (ticks > 0) {
    ctx.setLineDash([]); ctx.lineWidth = 1; ctx.beginPath();
    const step = ticks * DEG, k0 = Math.ceil(a0 / step);
    for (let k = k0; k * step <= a1; k++) {
      if (keep < 1 && hash(seed, k, 11) > keep) continue;
      const a = k * step, len = majorEvery && k % majorEvery === 0 ? tickLen * 2 : tickLen;
      ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.lineTo(cx + Math.cos(a) * (r - len), cy + Math.sin(a) * (r - len));
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Segmented ring: n arcs with gaps, rotated — a fragment of a circular interface. */
export function segmentRing(ctx, cx, cy, r, n, { rot = 0, fill = 0.72, width = 1, alpha = 1, color = PAPER, keep = 1, seed = 0 } = {}) {
  if (alpha <= 0.005 || r <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
  const span = TAU / n;
  for (let i = 0; i < n; i++) {
    if (keep < 1 && hash(seed, i, 5) > keep) continue;
    const a = rot + i * span;
    ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.arc(cx, cy, r, a, a + span * fill);
  }
  ctx.stroke(); ctx.restore();
}

/** Filled sector (half / quarter disc) in a texture — acid print block, never solid red. */
export function sector(ctx, cx, cy, r, a0, a1, { fill = PAPER, alpha = 1, stroke = null } = {}) {
  if (alpha <= 0.005 || r <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a0, a1); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  ctx.restore();
}

// ------------------------------------------------------------------ blocks & bars
/**
 * Square pixel cluster. Cells turn on when hash < density; `rate` re-seeds per beat-ish
 * step so the cluster mutates on the music, not on the frame clock.
 */
export function pixels(ctx, x, y, cols, rows, cell, { density = 0.5, seed = 0, step = 0, alpha = 1, color = PAPER,
  gap = 1, outline = 0, falloff = 0 } = {}) {
  if (alpha <= 0.005 || density <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = 1;
  const s = cell - gap;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    let p = density;
    if (falloff) p *= 1 - falloff * Math.hypot(i / cols - 0.5, j / rows - 0.5) * 2;
    const h = hash(seed + i * 31, j * 17 + 3, step);
    if (h >= p) continue;
    if (outline && h > p * (1 - outline)) ctx.strokeRect(x + i * cell + 0.5, y + j * cell + 0.5, s - 1, s - 1);
    else ctx.fillRect(x + i * cell, y + j * cell, s, s);
  }
  ctx.restore();
}

/** Diagonal cut bar (parallelogram). fill: colour | CanvasPattern; or stroke only. */
export function slashBar(ctx, x, y, w, h, { slant = h, fill = PAPER, stroke = null, alpha = 1 } = {}) {
  if (alpha <= 0.005 || w <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.beginPath(); ctx.moveTo(x + slant, y); ctx.lineTo(x + w + slant, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  ctx.restore();
}

/**
 * Segmented rectangle frame. Each side is broken into `segs` pieces; `drift` pushes
 * pieces off their line (layout collapse), `keep` removes them (dissolve).
 */
export function frame(ctx, x, y, w, h, { segs = 4, gapFrac = 0.16, drift = 0, keep = 1, seed = 0, alpha = 1, color = PAPER, width = 1 } = {}) {
  if (alpha <= 0.005 || w <= 0 || h <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
  const sides = [[x, y, w, 0, 0, -1], [x + w, y, 0, h, 1, 0], [x + w, y + h, -w, 0, 0, 1], [x, y + h, 0, -h, -1, 0]];
  sides.forEach(([sx, sy, dx, dy, nx, ny], side) => {
    for (let i = 0; i < segs; i++) {
      const id = side * 16 + i;
      if (keep < 1 && hash(seed, id, 9) > keep) continue;
      const g = gapFrac / 2, a = (i + g) / segs, b = (i + 1 - g) / segs;
      const off = drift ? (hash(seed, id, 1) * 2 - 1) * drift : 0, slide = drift ? (hash(seed, id, 2) * 2 - 1) * drift * 0.6 : 0;
      const ox = nx * off + (dx ? Math.sign(dx) * slide : 0), oy = ny * off + (dy ? Math.sign(dy) * slide : 0);
      ctx.moveTo(sx + dx * a + ox, sy + dy * a + oy); ctx.lineTo(sx + dx * b + ox, sy + dy * b + oy);
    }
  });
  ctx.stroke(); ctx.restore();
}

// ------------------------------------------------------------------ canvas-level FX
/**
 * Glitch slices: re-draw horizontal bands of the BG/MID layer canvas with an x offset.
 * bands: [{y, h, dx}] in CSS px. Only ever applied to background/mid layers so hazards stay
 * where the collision code says they are. `canvas` must not be ctx's own canvas.
 */
export function sliceBands(ctx, canvas, dpr, bands) {
  if (!bands.length) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  for (const b of bands) {
    const sy = Math.max(0, Math.round(b.y * dpr)), sh = Math.min(canvas.height - sy, Math.round(b.h * dpr));
    if (sh <= 0) continue;
    ctx.drawImage(canvas, 0, sy, canvas.width, sh, Math.round(b.dx * dpr), sy, canvas.width, sh);
  }
  ctx.restore();
}

/** Shift the layer on one side of a line along the line — the poster is cut by a laser. */
export function cutAlong(ctx, canvas, dpr, x, y, ux, uy, amount) {
  const R = 4000;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath();
  const px = x * dpr, py = y * dpr, nx = -uy, ny = ux;
  ctx.moveTo(px - ux * R, py - uy * R); ctx.lineTo(px + ux * R, py + uy * R);
  ctx.lineTo(px + ux * R + nx * R, py + uy * R + ny * R); ctx.lineTo(px - ux * R + nx * R, py - uy * R + ny * R);
  ctx.closePath(); ctx.clip();
  ctx.drawImage(canvas, Math.round(ux * amount * dpr), Math.round(uy * amount * dpr));
  ctx.restore();
}

/** Short local inversion of a rectangle (difference composite). Callers keep the area small. */
export function invertRect(ctx, x, y, w, h) {
  ctx.save(); ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = PAPER; ctx.fillRect(x, y, w, h); ctx.restore();
}

/** Visible span [s0, s1] of the infinite line p + s·u inside the box (Liang–Barsky). */
export function lineSpan(x, y, ux, uy, W, H, pad = 0) {
  let s0 = -1e5, s1 = 1e5;
  for (const [p, q] of [[-ux, x + pad], [ux, W + pad - x], [-uy, y + pad], [uy, H + pad - y]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) s0 = Math.max(s0, r); else s1 = Math.min(s1, r);
  }
  return s0 < s1 ? [s0, s1] : null;
}
