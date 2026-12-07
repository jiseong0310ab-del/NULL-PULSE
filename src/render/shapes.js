// Heavy graphic objects and colour schemes — the large-scale half of the NULL//PULSE vocabulary.
// motifs.js holds the fine furniture (hairlines, rulers, micro text); this file holds the
// shapes that carry visual weight: thick arcs, broken donuts, circle/square hybrids, colour
// fields, checker shards, arrow clusters, crop marks, halftone and stencils.
import { INK, PAPER, SIGNAL, TAU, clamp, hash } from './motifs.js';

// ------------------------------------------------------------------ schemes
// DARK  = ink ground, paper figures.   PAPER = paper ground, ink figures (BREAKDOWN).
// SIGNAL is not a ground: it is how much hot pink a composition is allowed to spend
// (full-strength outside the arena, deep tint inside — see signalField).
export const SCHEMES = {
  dark: { name: 'dark', bg: INK, fg: PAPER, rgb: '255,255,255', bgRgb: '9,9,11' },
  paper: { name: 'paper', bg: PAPER, fg: INK, rgb: '9,9,11', bgRgb: '255,255,255' },
};
const hexRgb = hex => {
  const v = parseInt(hex.slice(1), 16);
  return `${(v >> 16) & 255},${(v >> 8) & 255},${v & 255}`;
};
/** Resolve a scheme ('dark' | 'paper') using the track's own ink/paper tokens when present. */
export function schemeFor(name, theme) {
  const key = name === 'paper' ? 'paper' : 'dark';
  if (!theme || (theme.ink === INK && theme.paper === PAPER)) return SCHEMES[key];
  const bg = key === 'paper' ? theme.paper : theme.ink;
  const fg = key === 'paper' ? theme.ink : theme.paper;
  return { name: key, bg, fg, rgb: hexRgb(fg), bgRgb: hexRgb(bg) };
}
export const tint = (scheme, a) => `rgba(${scheme.rgb},${clamp(a, 0, 1).toFixed(3)})`;
/** Pink inside the playfield is always a deep tint so it never matches a lethal surface. */
export const DEEP = 0.3;

// ------------------------------------------------------------------ arcs & discs
/** Thick arc band (butt ends). */
export function band(ctx, cx, cy, r, width, a0, a1, color, alpha = 1) {
  if (alpha <= 0.004 || width <= 0 || r <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color;
  const ro = r + width / 2, ri = Math.max(0, r - width / 2);
  ctx.beginPath(); ctx.arc(cx, cy, ro, a0, a1); ctx.arc(cx, cy, ri, a1, a0, true); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** Broken donut: n thick segments, `fill` of each slot drawn, optional missing slot. */
export function donut(ctx, cx, cy, r, width, { n = 1, fill = 1, rot = 0, missing = -1, color = PAPER, alpha = 1, keep = 1, seed = 0 } = {}) {
  const span = TAU / n;
  for (let i = 0; i < n; i++) {
    if (i === missing || (keep < 1 && hash(seed, i, 61) > keep)) continue;
    const a = rot + i * span;
    band(ctx, cx, cy, r, width, a, a + span * fill, color, alpha);
  }
}

export function disc(ctx, cx, cy, r, color, alpha = 1) {
  if (alpha <= 0.004 || r <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); ctx.restore();
}

/** Sector (half / quarter disc). */
export function wedge(ctx, cx, cy, r, a0, a1, color, alpha = 1) {
  if (alpha <= 0.004 || r <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a0, a1); ctx.closePath(); ctx.fill(); ctx.restore();
}

/** Circle + square asymmetric hybrid: a square fused with a disc sitting on one corner (0 TL … 3 BL). */
export function hybrid(ctx, x, y, s, corner, color, alpha = 1, k = 0.5) {
  if (alpha <= 0.004 || s <= 0) return;
  const cx = corner === 1 || corner === 2 ? x + s : x, cy = corner >= 2 ? y + s : y;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.beginPath();
  ctx.rect(x, y, s, s); ctx.moveTo(cx + s * k, cy); ctx.arc(cx, cy, s * k, 0, TAU); ctx.fill('nonzero'); ctx.restore();
}

// ------------------------------------------------------------------ fields
/**
 * An accent colour field (hot pink unless a track theme says otherwise), cut by the arena: full
 * strength in the margins/HUD bands, a deep tint inside the playfield. `path` builds the shape.
 */
export function signalField(ctx, rect, W, H, path, { alpha = 1, inner = DEEP, color = SIGNAL } = {}) {
  if (alpha <= 0.004) return;
  ctx.save(); ctx.fillStyle = color;
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(rect.l, rect.t, rect.w, rect.h); ctx.clip('evenodd');
  ctx.globalAlpha = alpha; ctx.beginPath(); path(ctx); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.fillStyle = color;
  ctx.beginPath(); ctx.rect(rect.l, rect.t, rect.w, rect.h); ctx.clip();
  ctx.globalAlpha = alpha * inner; ctx.beginPath(); path(ctx); ctx.fill();
  ctx.restore();
}

/** Checkerboard shard: a rectangle of alternating cells that re-seeds on `step`. */
export function checker(ctx, x, y, cols, rows, cell, { color = PAPER, alpha = 1, step = 0, seed = 0, holes = 0 } = {}) {
  if (alpha <= 0.004) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if ((i + j + step) % 2) continue;
    if (holes && hash(seed + i, j, step) < holes) continue;
    ctx.fillRect(x + i * cell, y + j * cell, cell, cell);
  }
  ctx.restore();
}

/** Asymmetric arrow cluster: chevrons of decreasing size pointing along `angle`. */
export function arrows(ctx, x, y, n, size, angle, { color = PAPER, alpha = 1, gap = 0.55, decay = 0.78, advance = 0 } = {}) {
  if (alpha <= 0.004) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.translate(x, y); ctx.rotate(angle);
  let px = advance, s = size;
  for (let i = 0; i < n; i++) {
    const w = s * 0.42;
    ctx.beginPath();
    ctx.moveTo(px, -s / 2); ctx.lineTo(px + w, -s / 2); ctx.lineTo(px + w + s * 0.5, 0); ctx.lineTo(px + w, s / 2); ctx.lineTo(px, s / 2); ctx.lineTo(px + s * 0.5, 0);
    ctx.closePath(); ctx.fill();
    px += s * gap + w; s *= decay;
  }
  ctx.restore();
}

/** Giant crop marks at the four corners of a box. */
export function cropMarks(ctx, x, y, w, h, len, { width = 3, color = PAPER, alpha = 1, out = 8 } = {}) {
  if (alpha <= 0.004) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color;
  for (const [cx, sx] of [[x, -1], [x + w, 1]]) for (const [cy, sy] of [[y, -1], [y + h, 1]]) {
    ctx.fillRect(sx < 0 ? cx - out - len : cx + out, cy - width / 2, len, width);
    ctx.fillRect(cx - width / 2, sy < 0 ? cy - out - len : cy + out, width, len);
  }
  ctx.restore();
}

/** Giant crosshair across the whole field with a gap at the centre. */
export function bigCross(ctx, x, y, W, H, gap, { width = 2, color = PAPER, alpha = 1 } = {}) {
  if (alpha <= 0.004) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color;
  ctx.fillRect(0, y - width / 2, x - gap, width); ctx.fillRect(x + gap, y - width / 2, W - x - gap, width);
  ctx.fillRect(x - width / 2, 0, width, y - gap); ctx.fillRect(x - width / 2, y + gap, width, H - y - gap);
  ctx.restore();
}

/** Parallelogram bar. */
export function slab(ctx, x, y, w, h, slant, color, alpha = 1) {
  if (alpha <= 0.004 || w <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x + slant, y); ctx.lineTo(x + w + slant, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill(); ctx.restore();
}

// ------------------------------------------------------------------ halftone (cached)
const tones = new Map();
/**
 * Halftone dot gradient on a w×h box, darkest at the `from` corner (0 TL, 1 TR, 2 BR, 3 BL).
 * Rendered once per (size, colour, corner, dpr) into an offscreen tile.
 */
export function halftone(ctx, x, y, w, h, { cell = 7, color = INK, from = 0, alpha = 1, dpr = 1 } = {}) {
  if (alpha <= 0.004 || w < 4 || h < 4) return;
  const key = [Math.round(w), Math.round(h), cell, color, from, dpr].join('|');
  let tile = tones.get(key);
  if (!tile) {
    if (tones.size > 24) tones.delete(tones.keys().next().value);
    if (typeof document === 'undefined') return;
    tile = document.createElement('canvas');
    tile.width = Math.max(1, Math.round(w * dpr)); tile.height = Math.max(1, Math.round(h * dpr));
    const g = tile.getContext('2d'); g.scale(dpr, dpr); g.fillStyle = color;
    const ox = from === 1 || from === 2 ? w : 0, oy = from >= 2 ? h : 0, max = Math.hypot(w, h);
    for (let j = 0; j * cell < h + cell; j++) for (let i = 0; i * cell < w + cell; i++) {
      const px = i * cell + (j % 2) * cell / 2, py = j * cell;
      const k = 1 - Math.hypot(px - ox, py - oy) / max, r = cell * 0.5 * clamp(k * 1.25 - 0.1, 0, 1);
      if (r < 0.35) continue;
      g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill();
    }
    tones.set(key, tile);
  }
  ctx.save(); ctx.globalAlpha *= alpha; ctx.drawImage(tile, x, y, w, h); ctx.restore();
}

// ------------------------------------------------------------------ mask shapes for transitions
/** Venetian blinds: n horizontal bars, each growing with a stagger. */
export function blindsPath(ctx, W, H, n, u, stag = 0.5) {
  const h = H / n;
  for (let i = 0; i < n; i++) {
    const k = clamp((u - (i / n) * stag) / (1 - stag), 0, 1);
    if (k > 0) ctx.rect(0, i * h, W, h * k + 0.5);
  }
}
/** Diagonal wipe: a band sweeping from top-left to bottom-right. */
export function diagonalPath(ctx, W, H, u) {
  const d = (W + H) * u;
  ctx.moveTo(0, 0); ctx.lineTo(Math.min(d, W + H), 0); ctx.lineTo(0, Math.min(d, W + H)); ctx.closePath();
}
