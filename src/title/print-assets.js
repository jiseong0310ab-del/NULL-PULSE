// Printed matter for the title: independent poster panels (mapped onto paper meshes in 3D) and the
// screen-space graphic layer (registration, typography, slate). All drawn in Canvas 2D with the
// project's own NP GRID lettering and NP Mono, so they stay on-brand and are reproducible in code.
import * as NP from '../render/lettering.js';

export const INK = '#09090B', PAPER = '#FFFFFF', SIGNAL = '#FF1E56';
export const MOTIF = ['F', 'A♭', 'C', '(B♭)'];

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const mono = (px, weight = 500) => `${weight} ${px}px "NP Mono", ui-monospace, Menlo, monospace`;

function makeCanvas(w, h, doc = globalThis.document) {
  if (typeof OffscreenCanvas !== 'undefined' && !doc) return new OffscreenCanvas(w, h);
  const c = doc.createElement('canvas'); c.width = w; c.height = h; return c;
}

/** Uneven ink: a print never lays perfectly flat colour. */
function paperGround(ctx, w, h, seed, color = PAPER) {
  ctx.fillStyle = color; ctx.fillRect(0, 0, w, h);
  const r = rng(seed);
  ctx.save();
  for (let i = 0; i < w * h / 90; i++) {
    ctx.globalAlpha = 0.025 + r() * 0.04;
    ctx.fillStyle = color === PAPER ? '#000' : '#fff';
    ctx.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1);
  }
  ctx.restore();
}

function cropMarks(ctx, w, h, m, len, color, lw = 1.5) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw;
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x - sx * m * 0.6, y); ctx.lineTo(x + sx * len, y); ctx.moveTo(x, y - sy * m * 0.6); ctx.lineTo(x, y + sy * len); ctx.stroke();
  }
  ctx.restore();
}

function regTarget(ctx, x, y, r, color, lw = 1.5) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - r * 1.5, y); ctx.lineTo(x + r * 1.5, y); ctx.moveTo(x, y - r * 1.5); ctx.lineTo(x, y + r * 1.5); ctx.stroke();
  ctx.restore();
}

function halftoneDisc(ctx, cx, cy, R, cell, color, falloff = 1.6) {
  ctx.save(); ctx.fillStyle = color;
  const a = Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
  for (let i = -R / cell - 2; i < R / cell + 2; i++) for (let j = -R / cell - 2; j < R / cell + 2; j++) {
    const u = i * cell, v = j * cell, x = cx + u * ca - v * sa, y = cy + u * sa + v * ca;
    const d = Math.hypot(x - cx, y - cy) / R;
    if (d > 1) continue;
    const rad = cell * 0.55 * (1 - d ** falloff);
    if (rad < 0.4) continue;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function microLines(ctx, x, y, lines, px, color, lead = 1.45) {
  ctx.save(); ctx.fillStyle = color; ctx.font = mono(px); ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * px * lead));
  ctx.restore();
}

/** Poster panel artwork. kind ∈ PANEL_KINDS. Size ~A-series (1:1.414). */
export const PANEL_KINDS = ['halftone', 'registration', 'slash', 'hazard', 'grid', 'rules'];
export function panelCanvas(kind, { w = 512, h = 724, seed = 1, doc } = {}) {
  const c = makeCanvas(w, h, doc), ctx = c.getContext('2d');
  const m = w * 0.07;
  switch (kind) {
    case 'halftone': {
      paperGround(ctx, w, h, seed);
      halftoneDisc(ctx, w * 0.56, h * 0.42, w * 0.46, w / 38, INK, 1.2);
      ctx.fillStyle = SIGNAL; ctx.fillRect(w * 0.1, h * 0.08, w * 0.09, w * 0.09);
      NP.draw(ctx, 'PULSE', m, h * 0.78, { size: h * 0.1, color: INK, mode: 'stencil' });
      microLines(ctx, m, h * 0.92, ['NULL//PULSE — PULSE ORGANISM', 'SIGNAL 255 030 086 / INK 009 009 011'], w * 0.022, INK);
      break;
    }
    case 'registration': {
      paperGround(ctx, w, h, seed);
      cropMarks(ctx, w, h, m, m * 0.9, INK);
      regTarget(ctx, w * 0.5, h * 0.3, w * 0.12, INK, 2);
      regTarget(ctx, w * 0.5 + 3, h * 0.3 + 2, w * 0.12, SIGNAL, 2);
      const bars = [INK, '#3a3a3e', '#76767a', '#b4b4b8', SIGNAL, PAPER];
      bars.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(m + i * (w - 2 * m) / 6, h * 0.55, (w - 2 * m) / 6 - 3, h * 0.05); });
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(m, h * 0.55, w - 2 * m - 3, h * 0.05);
      microLines(ctx, m, h * 0.66, ['TITLE  RE:DESIGN', 'FORM   NULL / FRACTURED CORE', 'STATE  NOT CONNECTED', 'INPUT  SYNCHRONIZE', 'MOTIF  F  A♭  C  (B♭)', 'PLATE  K + SIGNAL'], w * 0.032, INK);
      break;
    }
    case 'slash': {
      paperGround(ctx, w, h, seed, INK);
      const band = (x, color, off = 0) => {
        ctx.fillStyle = color; ctx.beginPath();
        ctx.moveTo(x + w * 0.22 + off, h * 0.1); ctx.lineTo(x + w * 0.38 + off, h * 0.1);
        ctx.lineTo(x + w * 0.16 + off, h * 0.9); ctx.lineTo(x + off, h * 0.9); ctx.closePath(); ctx.fill();
      };
      band(w * 0.12, SIGNAL, 7); band(w * 0.42, SIGNAL, 7);
      band(w * 0.12, PAPER); band(w * 0.42, PAPER);
      microLines(ctx, m, h * 0.93, ['// — THE SPACE BETWEEN'], w * 0.03, PAPER);
      break;
    }
    case 'hazard': {
      paperGround(ctx, w, h, seed, SIGNAL);
      ctx.save(); ctx.beginPath(); ctx.rect(0, h * 0.62, w, h * 0.38); ctx.clip();
      ctx.fillStyle = INK;
      for (let x = -h; x < w + h; x += w * 0.09) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + w * 0.045, h); ctx.lineTo(x + w * 0.045 + h * 0.38, h * 0.62); ctx.lineTo(x + h * 0.38, h * 0.62); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      NP.draw(ctx, 'NULL', m, m, { size: h * 0.2, color: INK, mode: 'fill' });
      microLines(ctx, m, h * 0.5, ['NOT CONNECTED', 'AWAITING INPUT'], w * 0.04, INK);
      break;
    }
    case 'grid': {
      paperGround(ctx, w, h, seed);
      const cols = 6, rows = 9, cw = (w - 2 * m) / cols, ch = (h * 0.8 - m) / rows, r = rng(seed * 7 + 3);
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const v = r();
        const x = m + i * cw, y = m + j * ch;
        if (v < 0.42) { ctx.fillStyle = INK; ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4); }
        else if (v < 0.5) { ctx.fillStyle = SIGNAL; ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4); }
        else if (v < 0.62) { ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(x + 2, y + ch - 2); ctx.lineTo(x + cw - 2, y + 2); ctx.lineTo(x + cw - 2, y + ch - 2); ctx.fill(); }
        else { ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(x + 2.5, y + 2.5, cw - 5, ch - 5); }
      }
      NP.draw(ctx, 'SYNCHRONIZE', m, h * 0.86, { size: h * 0.045, color: INK, mode: 'fill' });
      break;
    }
    case 'rules': {
      paperGround(ctx, w, h, seed);
      const heights = [0.55, 0.72, 0.86, 0.79];
      heights.forEach((hh, i) => {
        const x = m + i * (w - 2 * m) / 4 + w * 0.05;
        ctx.fillStyle = i === 3 ? SIGNAL : INK;
        ctx.fillRect(x, h * (0.9 - hh * 0.7), w * 0.06, h * hh * 0.7);
        ctx.font = mono(w * 0.05, 700); ctx.fillStyle = INK; ctx.fillText(MOTIF[i], x - 2, h * 0.95);
      });
      const r = rng(seed + 9);
      for (let i = 0; i < 46; i++) { ctx.fillStyle = INK; ctx.fillRect(m + i * (w - 2 * m) / 46, m, r() < 0.5 ? 1.5 : 3.5, h * 0.12); }
      microLines(ctx, m, h * 0.2, ['MOTIF S — UNANSWERED SIGNAL'], w * 0.03, INK);
      break;
    }
    default: paperGround(ctx, w, h, seed);
  }
  return c;
}

const SHOT_LABELS = { S01: '01 ABSENCE', S02: '02 FRACTURE', S03: '03 REGISTRATION', S04: '04 RESONANCE', S05: '05 STANDBY', S06: '06 SYNCHRONIZATION' };

/**
 * Screen-space graphic layer. The director decides what is on it; this class only draws, and only
 * when the visible content key changes (texture uploads are the expensive part on phones).
 */
export class GraphicLayer {
  constructor({ doc = globalThis.document, maxDpr = 1.5 } = {}) {
    this.canvas = makeCanvas(2, 2, doc);
    this.ctx = this.canvas.getContext('2d');
    this.maxDpr = maxDpr; this.key = ''; this.w = 1; this.h = 1; this.dpr = 1;
    this.version = 0;
  }
  setSize(w, h, dpr) {
    this.dpr = Math.min(this.maxDpr, dpr); this.w = w; this.h = h;
    this.canvas.width = Math.max(2, Math.round(w * this.dpr)); this.canvas.height = Math.max(2, Math.round(h * this.dpr));
    this.key = '';
  }
  /** @returns {boolean} true when the canvas changed and needs upload */
  draw(g) {
    const key = JSON.stringify(g);
    if (key === this.key) return false;
    this.key = key; this.version++;
    const { ctx, w, h, dpr } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!g || g.opacity <= 0) return true;
    ctx.globalAlpha = g.opacity ?? 1;
    const fg = g.color ?? PAPER, m = 16;
    if (g.grid) {
      ctx.save(); ctx.strokeStyle = fg; ctx.globalAlpha *= 0.14 * g.grid; ctx.lineWidth = 1 / dpr;
      for (let i = 1; i < 6; i++) { const x = Math.round(w * i / 6) + 0.5 / dpr; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let j = 1; j < 12; j++) { const y = Math.round(h * j / 12) + 0.5 / dpr; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      ctx.restore();
    }
    if (g.marks) {
      cropMarks(ctx, w, h, m, 14 * g.marks, fg, 1);
      regTarget(ctx, w - m - 10, h * 0.5, 5, fg, 1);
      regTarget(ctx, m + 10, h * 0.5, 5, fg, 1);
    }
    if (g.slate) {
      microLines(ctx, m + 6, m + 4, [SHOT_LABELS[g.shot] ?? '', g.timecode ?? ''], 9, fg, 1.35);
      ctx.save(); ctx.font = mono(9); ctx.fillStyle = fg; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
      ctx.fillText('NULL//PULSE — TITLE', w - m - 6, m + 4);
      ctx.fillText(g.state ?? 'NOT CONNECTED', w - m - 6, m + 4 + 12);
      ctx.restore();
    }
    if (g.headline) {
      // REGISTRATION: the word assembles module by module, stepped like a press
      const size = Math.min(w * 0.34, h * 0.16);
      const reveal = g.headline.reveal ?? 1, word = g.headline.text;
      const width = NP.measure(word, size, { aspect: 0.72 });
      const x = (w - width) / 2, y = h * (g.headline.y ?? 0.5) - size / 2;
      NP.draw(ctx, word, x, y, {
        size, color: g.headline.color ?? fg, mode: g.headline.mode ?? 'fill',
        part: (gi, pi, p, n) => ((gi * 7 + pi * 3) % 11) / 11 < reveal ? (g.headline.offset ? { dx: ((pi % 3) - 1) * g.headline.offset * size * 0.2, dy: 0 } : {}) : null,
      });
      if (g.headline.caption) microLines(ctx, x, y + size + 10, [g.headline.caption], 9, g.headline.color ?? fg);
    }
    if (g.motif) {
      // the four motif notes as rules along the right edge (S = F–A♭–C–(B♭), the last one unresolved)
      const n = Math.round(4 * g.motif), x0 = w - m - 52, y0 = h * 0.62;
      for (let i = 0; i < 4; i++) {
        const hh = [26, 34, 42, 38][i];
        ctx.fillStyle = i === 3 ? SIGNAL : fg; ctx.globalAlpha = (g.opacity ?? 1) * (i < n ? 1 : 0.18);
        ctx.fillRect(x0 + i * 13, y0 - hh, 5, hh);
      }
      ctx.globalAlpha = g.opacity ?? 1;
      microLines(ctx, x0 - 2, y0 + 6, ['F A♭ C B♭'], 8, fg);
    }
    return true;
  }
}
