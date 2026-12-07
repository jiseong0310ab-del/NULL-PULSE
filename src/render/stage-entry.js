// Stage entry: during the count-in the selected album becomes the stage. Driven by the song clock
// (k = 0 at the first count-in beat, 1 one beat before the downbeat), drawn by the arena under the
// HUD so the 3-2-1 count stays on top. Purely visual — the audio timeline is untouched.
//
//   fall (LOST SIGNAL)     a coordinate grid is drawn over the album, then its columns drop out
//                          of the frame in steps — the art breaks into the coordinate system
//   snap (SYNAPTIC ERROR)  seams cut the album into tiles; firing outward from the centre, each
//                          tile collapses into a node and the nodes are joined by vectors
//   drift (fallback)       the album rises and fades
// One-way change from the album to the arena: no flashing (it never returns to bright).
import { CanvasPen } from './pen.js';
import { ALBUM_ART, albumArt } from './posters.js';
import { INK, PAPER, clamp, hash } from './motifs.js';
import * as V from './motion.js';

const h01 = (a, b, c) => Math.abs(hash(a, b, c));

/** Settled album art for the entry, rendered once (S css px at dpr). */
export function entryArt(id, S, dpr = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.max(1, Math.round(S * dpr));
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  (ALBUM_ART[id] ?? albumArt)(new CanvasPen(ctx, dpr), S, 1e9, {});
  c.dpr = dpr;
  return c;
}

function frame(W, H, art) {
  const S = art.width / (art.dpr ?? 1);
  return { S, x0: (W - S) / 2, y0: (H - S) / 2 };
}

function fall(ctx, W, H, k, art, o) {
  const { S, x0, y0 } = frame(W, H, art), px = art.width, n = 10, cell = S / n, src = px / n;
  ctx.globalAlpha = 1 - V.smooth(clamp((k - 0.45) / 0.45, 0, 1));
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  for (let c = 0; c < n; c++) {
    const q = clamp((k - 0.28 - h01(c, 2) * 0.3) / 0.38, 0, 1), step = Math.floor(q * 5) / 5; // stepped drop
    if (step >= 1) continue;
    const dy = step * (H - y0) * (0.55 + h01(c, 3) * 0.5), dx = step * (h01(c, 4) - 0.5) * cell * 0.6;
    ctx.globalAlpha = 1 - step * 0.8;
    ctx.drawImage(art, c * src, 0, src, px, x0 + c * cell + dx, y0 + dy, cell, S);
  }
  // the coordinate grid: draws in over the album, stays while the columns fall, then fades
  const g = clamp(k / 0.3, 0, 1), fade = 1 - clamp((k - 0.7) / 0.3, 0, 1);
  ctx.globalAlpha = 0.55 * fade; ctx.strokeStyle = PAPER; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * cell, y = y0 + i * cell;
    ctx.moveTo(x, y0); ctx.lineTo(x, y0 + S * g);
    ctx.moveTo(x0, y); ctx.lineTo(x0 + S * g, y);
  }
  ctx.stroke();
  ctx.globalAlpha = fade; ctx.fillStyle = o.accent;
  ctx.fillRect(x0 - 3, y0 - 3, 6, 6); ctx.fillRect(x0 + S * g - 3, y0 + S - 3, 6, 6);
}

function snap(ctx, W, H, k, art, o) {
  const { S, x0, y0 } = frame(W, H, art), px = art.width, n = 8, cell = S / n, src = px / n;
  ctx.globalAlpha = 1 - V.smooth(clamp((k - 0.35) / 0.45, 0, 1));
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  const seam = clamp(k / 0.25, 0, 1) * 2, nodes = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const d = Math.hypot(i - (n - 1) / 2, j - (n - 1) / 2) / (n * 0.71); // 0 centre … 1 corner
    const q = V.expoOut(clamp((k - 0.25 - d * 0.3) / 0.3, 0, 1)), sc = 1 - q;
    const cx = x0 + (i + 0.5) * cell, cy = y0 + (j + 0.5) * cell;
    nodes.push([cx, cy, q]);
    if (sc <= 0.02) continue;
    const w = (cell - seam) * sc;
    ctx.globalAlpha = 1;
    ctx.drawImage(art, i * src, j * src, src, src, cx - w / 2, cy - w / 2, w, w);
  }
  // nodes and vectors appear as the tiles collapse, then fade into the arena
  const fade = 1 - clamp((k - 0.78) / 0.22, 0, 1);
  ctx.lineWidth = 1; ctx.strokeStyle = PAPER; ctx.beginPath();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [x, y, q] = nodes[j * n + i];
    if (q < 0.5) continue;
    if (i + 1 < n && nodes[j * n + i + 1][2] >= 0.5 && h01(i, j, 7) < 0.75) { ctx.moveTo(x, y); ctx.lineTo(nodes[j * n + i + 1][0], nodes[j * n + i + 1][1]); }
    if (j + 1 < n && nodes[(j + 1) * n + i][2] >= 0.5 && h01(i, j, 8) < 0.75) { ctx.moveTo(x, y); ctx.lineTo(nodes[(j + 1) * n + i][0], nodes[(j + 1) * n + i][1]); }
  }
  ctx.globalAlpha = 0.45 * fade; ctx.stroke();
  ctx.fillStyle = o.accent;
  for (const [x, y, q] of nodes) if (q > 0.3) { ctx.globalAlpha = fade * Math.min(1, q * 1.4); ctx.fillRect(x - 2.5, y - 2.5, 5, 5); }
}

function drift(ctx, W, H, k, art) {
  const { S, x0, y0 } = frame(W, H, art), e = V.smooth(k);
  ctx.globalAlpha = 1 - e; ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(art, x0, y0 - e * S * 0.15, S, S);
}

const STYLES = { fall, snap, drift };

/** Paint the entry at progress k (0…1) over the arena (ctx already in css px). */
export function drawEntry(ctx, W, H, k, art, { style = 'fall', accent = PAPER } = {}) {
  if (k >= 1) return;
  ctx.save();
  (STYLES[style] ?? drift)(ctx, W, H, clamp(k, 0, 1), art, { accent });
  ctx.restore();
}
