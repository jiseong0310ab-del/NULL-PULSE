// Layer 2 — Shared Creative Visual Library & Player Resonance System (NULL//PULSE RF-02~04).
//
// Provides:
//   1. Deterministic, reduced-motion-safe, luminance-bounded artistic primitives & stage composers
//      reusable across Wave 2 and Wave 3 tracks ("Play the motion graphics themselves").
//   2. `ResonanceField`: strictly bounded pool converting normalized `createPlayerFeedbackEvent`
//      inputs into distinct geometric visual resonance per action (`pulse`, `flow`, `trace`/`hold`,
//      `phase`, muted `miss` dissipation) with combo escalation and `reducedMotion` calm mode.
//
// Invariants:
//   - Purely visual; never mutates scoring, audio timing, or collision geometry.
//   - Never draws the lethal hazard combination (solid #FF1E56 fill + 45° ink stripes + double rim).
//   - Sanitizes all inputs so NaN/Infinity never reach Canvas 2D draw calls.

import { createPlayerFeedbackEvent } from '../core/contracts.js';
import * as M from './motifs.js';
import * as S from './shapes.js';
import * as V from './motion.js';
import { contrast } from './theme.js';

const { INK, PAPER, SIGNAL, TAU, clamp, ease, lerp } = M;
const PI = Math.PI;

// ------------------------------------------------------------------ safety & colour utilities

export const safeNum = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);

export const unitHash = (a, b = 0, c = 0) => clamp(Math.abs(M.hash(safeNum(a, 0), safeNum(b, 0), safeNum(c, 0))), 0, 0.99999);

/** Keep decorative playfield alpha strictly bounded against photosensitivity spikes. */
export const boundedAlpha = (a, maxAlpha = 0.42) => clamp(safeNum(a, 0), 0, clamp(safeNum(maxAlpha, 0.42), 0.02, 1));

/** Choose `accent` when contrast against `bg` meets `minContrast`, otherwise fall back to `fg`. */
export function safeAccent(accent, bg = INK, fg = PAPER, minContrast = 3) {
  if (typeof accent !== 'string' || !accent.startsWith('#') || accent.length < 7) return fg;
  if (typeof bg !== 'string' || !bg.startsWith('#') || bg.length < 7) return accent;
  try {
    return contrast(accent, bg) < minContrast ? fg : accent;
  } catch {
    return fg;
  }
}

/** Smooth deterministic attack/sustain/release envelope in [0, 1]. */
export function fadeEnvelope(age, dur, { attack = 0.08, release = 0.55 } = {}) {
  const d = Math.max(1e-4, safeNum(dur, 0.4));
  const u = clamp(safeNum(age, 0) / d, 0, 1);
  const att = attack > 0 ? clamp(u / attack, 0, 1) : 1;
  const relStart = clamp(1 - release, 0.05, 0.98);
  const rel = u <= relStart ? 1 : 1 - ease((u - relStart) / (1 - relStart));
  return clamp(att * rel, 0, 1);
}

/** Resolve palette/scheme inputs into consistent `{ bg, fg, accent, accStroke, second, hazard }`. */
export function resolvePalette(palette = {}, theme = null) {
  const sch = palette?.scheme ?? (palette?.bg && palette?.fg ? palette : S.schemeFor(theme?.ground ?? 'dark', theme));
  const bg = typeof sch?.bg === 'string' ? sch.bg : INK;
  const fg = typeof sch?.fg === 'string' ? sch.fg : PAPER;
  const accent = typeof (palette?.accent ?? theme?.accent) === 'string' ? (palette?.accent ?? theme?.accent) : SIGNAL;
  const second = typeof (palette?.second ?? theme?.second) === 'string' ? (palette?.second ?? theme?.second) : accent;
  const hazard = typeof (palette?.hazard ?? theme?.hazard) === 'string' ? (palette?.hazard ?? theme?.hazard) : SIGNAL;
  return {
    bg,
    fg,
    accent,
    accStroke: safeAccent(accent, bg, fg, 3),
    second,
    hazard,
  };
}

function normRect(rect) {
  const l = safeNum(rect?.l, 0);
  const t = safeNum(rect?.t, 0);
  const w = Math.max(1, safeNum(rect?.w, 366));
  const h = Math.max(1, safeNum(rect?.h, 520));
  return { l, t, w, h, r: l + w, b: t + h, cx: l + w / 2, cy: t + h / 2 };
}

// ------------------------------------------------------------------ shared creative primitives

/**
 * Multi-band translucent atmospheric wash clipped cleanly to `rect`.
 * Alpha is strictly capped (<= 0.28) so ground contrast and hazard legibility remain intact.
 */
export function atmosphericWash(ctx, rect, {
  color = PAPER,
  secondary = null,
  alpha = 0.14,
  angle = -PI / 6,
  bands = 3,
  shift = 0,
  reducedMotion = false,
  low = false,
} = {}) {
  const a = boundedAlpha(alpha, 0.28);
  if (!ctx || a <= 0.004) return;
  const r = normRect(rect);
  const n = low ? Math.min(2, Math.max(1, Math.round(bands))) : clamp(Math.round(safeNum(bands, 3)), 1, 6);
  const span = Math.hypot(r.w, r.h);
  const rot = safeNum(angle, -PI / 6);
  const drift = reducedMotion ? 0 : safeNum(shift, 0);

  ctx.save();
  ctx.beginPath();
  ctx.rect(r.l, r.t, r.w, r.h);
  ctx.clip();
  ctx.translate(r.cx, r.cy);
  ctx.rotate(rot);

  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0 : (i / (n - 1) - 0.5);
    const bandH = span * (0.24 - i * 0.025);
    const yOff = f * span * 0.56 + Math.sin(drift + i * 1.4) * (reducedMotion ? 0 : 12);
    const col = secondary && i % 2 === 1 ? secondary : color;
    ctx.globalAlpha = a * (1 - i * 0.14);
    ctx.fillStyle = col;
    ctx.fillRect(-span, yOff - bandH / 2, span * 2, Math.max(4, bandH));
  }
  ctx.restore();
}

/**
 * Architectural one-point perspective grid receding toward `(vanishX, horizonY)`.
 * Motion freezes cleanly to crisp static geometry when `reducedMotion` is true.
 */
export function perspectiveGrid(ctx, rect, {
  vanishX = null,
  horizonY = null,
  cols = 8,
  rows = 6,
  color = PAPER,
  accent = null,
  alpha = 0.18,
  scroll = 0,
  tilt = 0,
  reducedMotion = false,
  low = false,
} = {}) {
  const a = boundedAlpha(alpha, 0.34);
  if (!ctx || a <= 0.004) return;
  const r = normRect(rect);
  const vx = safeNum(vanishX, r.cx);
  const hy = clamp(safeNum(horizonY, r.t + r.h * 0.34), r.t, r.b);
  const cCount = low ? Math.min(5, Math.max(2, Math.round(cols * 0.6))) : clamp(Math.round(safeNum(cols, 8)), 2, 18);
  const rCount = low ? Math.min(4, Math.max(2, Math.round(rows * 0.6))) : clamp(Math.round(safeNum(rows, 6)), 2, 16);
  const phase = reducedMotion ? 0 : ((safeNum(scroll, 0) % 1) + 1) % 1;
  const tiltAngle = reducedMotion ? 0 : clamp(safeNum(tilt, 0), -0.35, 0.35);

  ctx.save();
  ctx.beginPath();
  ctx.rect(r.l, r.t, r.w, r.h);
  ctx.clip();
  if (tiltAngle !== 0) {
    ctx.translate(vx, hy);
    ctx.rotate(tiltAngle);
    ctx.translate(-vx, -hy);
  }

  // Horizon hairline
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.globalAlpha = a * 1.15;
  ctx.beginPath();
  ctx.moveTo(r.l - r.w * 0.2, hy);
  ctx.lineTo(r.r + r.w * 0.2, hy);
  ctx.stroke();

  // Perspective radial columns toward floor & subtle ceiling
  ctx.globalAlpha = a * 0.85;
  ctx.beginPath();
  for (let i = 0; i <= cCount; i++) {
    const u = i / cCount;
    const bx = r.l - r.w * 0.18 + u * r.w * 1.36;
    ctx.moveTo(vx, hy);
    ctx.lineTo(bx, r.b + r.h * 0.08);
  }
  ctx.stroke();

  // Receding quadratic depth horizontals
  const depthH = Math.max(12, r.b - hy);
  ctx.globalAlpha = a;
  ctx.beginPath();
  for (let j = 0; j < rCount; j++) {
    const u = clamp((j + phase) / rCount, 0.02, 1);
    const y = hy + depthH * (u * u);
    ctx.moveTo(r.l - r.w * 0.1, y);
    ctx.lineTo(r.r + r.w * 0.1, y);
  }
  ctx.stroke();

  if (accent && !low) {
    ctx.fillStyle = accent;
    ctx.globalAlpha = Math.min(0.55, a * 1.6);
    ctx.fillRect(vx - 2, hy - 2, 4, 4);
  }
  ctx.restore();
}

/**
 * Deterministic harmonic oscilloscope / glass ribbon between `(x0, y0)` and `(x1, y1)`.
 * Supports `glass: true` for translucent Vectorheart-style layered ribbons.
 */
export function harmonicOscilloscope(ctx, x0, y0, x1, y1, {
  t = 0,
  amp = 14,
  freq = 2.5,
  harmonics = 2,
  phase = 0,
  width = 1.75,
  glass = false,
  color = PAPER,
  accent = null,
  alpha = 0.45,
  samples = 32,
  reducedMotion = false,
  low = false,
} = {}) {
  const a = boundedAlpha(alpha, 0.7);
  if (!ctx || a <= 0.004) return;
  const sx = safeNum(x0, 0), sy = safeNum(y0, 0), ex = safeNum(x1, 100), ey = safeNum(y1, 0);
  const dx = ex - sx, dy = ey - sy, len = Math.hypot(dx, dy);
  if (len < 2) return;
  const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const n = low ? Math.min(18, Math.max(8, Math.round(samples * 0.55))) : clamp(Math.round(safeNum(samples, 32)), 8, 96);
  const hCount = clamp(Math.round(safeNum(harmonics, 2)), 1, 4);
  const waveAmp = reducedMotion ? safeNum(amp, 14) * 0.22 : safeNum(amp, 14);
  const wPhase = reducedMotion ? 0 : safeNum(phase, 0) + safeNum(t, 0) * 3.2;
  const wFreq = safeNum(freq, 2.5);

  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const env = Math.sin(u * PI);
    let disp = 0;
    for (let h = 1; h <= hCount; h++) {
      disp += Math.sin(u * TAU * wFreq * h + wPhase * (h % 2 ? 1 : -0.7)) / h;
    }
    const offset = disp * waveAmp * env;
    pts.push([sx + dx * u + nx * offset, sy + dy * u + ny * offset]);
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (glass && !low) {
    ctx.globalAlpha = a * 0.42;
    ctx.strokeStyle = accent ?? color;
    ctx.lineWidth = Math.max(4, safeNum(width, 1.75) * 4.5);
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
  }
  ctx.globalAlpha = a;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.75, safeNum(width, 1.75));
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();

  if (accent && !glass) {
    ctx.globalAlpha = a * 0.72;
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(0.75, safeNum(width, 1.75) * 0.65);
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px + nx * 2, py + ny * 2) : ctx.moveTo(px + nx * 2, py + ny * 2)));
    ctx.stroke();
  }
  ctx.restore();
}

export const harmonicRibbon = harmonicOscilloscope;

/**
 * Faceted prismatic shards / glass echoes around `(cx, cy)`.
 * Uses crisp hairline or low-alpha geometric facets (never solid hazard blocks).
 */
export function prismaticShards(ctx, cx, cy, {
  count = 6,
  radius = 48,
  spread = 20,
  rot = 0,
  seed = 1,
  color = PAPER,
  accent = null,
  alpha = 0.36,
  hollow = true,
  reducedMotion = false,
  low = false,
} = {}) {
  const a = boundedAlpha(alpha, 0.5);
  if (!ctx || a <= 0.004) return;
  const x = safeNum(cx, 0), y = safeNum(cy, 0);
  const r = Math.max(2, safeNum(radius, 48));
  const n = low ? Math.min(4, Math.max(2, Math.round(count * 0.6))) : clamp(Math.round(safeNum(count, 6)), 1, 16);
  const baseRot = reducedMotion ? 0 : safeNum(rot, 0);
  const sp = reducedMotion ? safeNum(spread, 20) * 0.35 : safeNum(spread, 20);

  ctx.save();
  ctx.lineJoin = 'miter';
  for (let i = 0; i < n; i++) {
    const ang = baseRot + (i / n) * TAU + (unitHash(seed, i, 1) - 0.5) * 0.35;
    const dist = r + (unitHash(seed, i, 2) - 0.3) * sp;
    const len = 8 + unitHash(seed, i, 3) * 14;
    const w = 3 + unitHash(seed, i, 4) * 5;
    const px = x + Math.cos(ang) * dist;
    const py = y + Math.sin(ang) * dist;
    const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
    const useAccent = accent && i % 3 === 0;

    ctx.beginPath();
    ctx.moveTo(px + ux * len, py + uy * len);
    ctx.lineTo(px + nx * w, py + ny * w);
    ctx.lineTo(px - ux * len * 0.55, py - uy * len * 0.55);
    ctx.lineTo(px - nx * w, py - ny * w);
    ctx.closePath();

    ctx.globalAlpha = a * (0.65 + 0.35 * unitHash(seed, i, 5));
    if (hollow) {
      ctx.strokeStyle = useAccent ? accent : color;
      ctx.lineWidth = useAccent ? 1.5 : 1;
      ctx.stroke();
    } else {
      ctx.fillStyle = useAccent ? accent : color;
      ctx.globalAlpha *= 0.55;
      ctx.fill();
      ctx.globalAlpha = a;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Editorial telemetry ticks & precision meter rule (horizontal or vertical).
 */
export function telemetryTicks(ctx, x, y, w, h, {
  count = 12,
  majorEvery = 4,
  activeIndex = -1,
  progress = null,
  vertical = false,
  label = '',
  align = 'left',
  color = PAPER,
  accent = null,
  alpha = 0.45,
  low = false,
} = {}) {
  const a = boundedAlpha(alpha, 0.8);
  if (!ctx || a <= 0.004) return;
  const rx = safeNum(x, 0), ry = safeNum(y, 0);
  const rw = Math.max(4, safeNum(w, 120)), rh = Math.max(4, safeNum(h, 10));
  const n = low ? Math.min(8, Math.max(2, Math.round(count * 0.6))) : clamp(Math.round(safeNum(count, 12)), 2, 40);
  const maj = Math.max(1, Math.round(safeNum(majorEvery, 4)));
  const act = Number.isFinite(activeIndex) ? Math.round(activeIndex) : -1;
  const prog = progress == null ? null : clamp(safeNum(progress, 0), 0, 1);

  ctx.save();
  for (let i = 0; i < n; i++) {
    const f = i / Math.max(1, n - 1);
    const isMajor = i % maj === 0;
    const isActive = i === act || (prog != null && f <= prog + 1e-6);
    ctx.fillStyle = isActive && accent ? accent : color;
    ctx.globalAlpha = a * (isActive ? 1 : isMajor ? 0.72 : 0.34);
    if (vertical) {
      const ty = ry + f * rh;
      const tw = isMajor ? rw : rw * 0.55;
      ctx.fillRect(align === 'right' ? rx + rw - tw : rx, ty, tw, isActive ? 2 : 1);
    } else {
      const tx = rx + f * rw;
      const th = isMajor ? rh : rh * 0.55;
      ctx.fillRect(tx, align === 'bottom' ? ry + rh - th : ry, isActive ? 2 : 1, th);
    }
  }
  if (label && !low) {
    M.micro(ctx, label, vertical ? rx : rx, vertical ? ry - 5 : ry + rh + 10, {
      size: 7,
      weight: 700,
      alpha: a,
      color,
      align: align === 'right' ? 'right' : 'left',
    });
  }
  ctx.restore();
}

/**
 * Architectural polygonal / orbital phase gate framing a focal radius.
 */
export function phaseGate(ctx, cx, cy, r, {
  sides = 6,
  progress = 1,
  rot = 0,
  innerRatio = 0.78,
  color = PAPER,
  accent = null,
  alpha = 0.5,
  dash = null,
  ticks = true,
  reducedMotion = false,
} = {}) {
  const a = boundedAlpha(alpha, 0.7);
  if (!ctx || a <= 0.004) return;
  const x = safeNum(cx, 0), y = safeNum(cy, 0);
  const rad = Math.max(2, safeNum(r, 40));
  const n = clamp(Math.round(safeNum(sides, 6)), 3, 16);
  const prog = clamp(safeNum(progress, 1), 0, 1);
  const drawn = Math.max(0, Math.min(n, Math.ceil(n * prog)));
  const rIn = rad * clamp(safeNum(innerRatio, 0.78), 0.2, 0.96);
  const angleOffset = reducedMotion ? 0 : safeNum(rot, 0);

  ctx.save();
  ctx.translate(x, y);
  if (angleOffset !== 0) ctx.rotate(angleOffset);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;
  ctx.globalAlpha = a;
  if (dash) ctx.setLineDash(dash);

  for (let i = 0; i < drawn; i++) {
    const a0 = (i / n) * TAU;
    const a1 = ((i + 1) / n) * TAU;
    const frac = i === drawn - 1 && prog < 1 ? clamp(prog * n - i, 0.05, 1) : 1;
    const x0 = Math.cos(a0) * rad, y0 = Math.sin(a0) * rad;
    const x1 = lerp(x0, Math.cos(a1) * rad, frac);
    const y1 = lerp(y0, Math.sin(a1) * rad, frac);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    if (ticks) {
      ctx.setLineDash([]);
      ctx.strokeStyle = accent && i === 0 ? accent : color;
      ctx.globalAlpha = a * 0.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      ctx.lineTo(x0, y0);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.globalAlpha = a;
      if (dash) ctx.setLineDash(dash);
    }
  }
  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * Flash-bounded concentric bloom / resonance rings.
 * Enforces `maxAlpha` ceiling so cumulative resonance never triggers luminance flashes.
 */
export function safeBloomRing(ctx, cx, cy, r, {
  width = 2,
  color = PAPER,
  accent = null,
  bg = null,
  alpha = 0.34,
  maxAlpha = 0.44,
  rings = 2,
  reducedMotion = false,
  low = false,
} = {}) {
  const a = boundedAlpha(alpha, maxAlpha);
  if (!ctx || a <= 0.004) return;
  const x = safeNum(cx, 0), y = safeNum(cy, 0);
  const rad = Math.max(1, safeNum(r, 24));
  const count = low || reducedMotion ? 1 : clamp(Math.round(safeNum(rings, 2)), 1, 4);
  const lw = Math.max(0.75, safeNum(width, 2));

  ctx.save();
  if (bg) {
    ctx.globalAlpha = a * 0.55;
    ctx.strokeStyle = bg;
    ctx.lineWidth = lw + 3;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < count; i++) {
    const rr = rad * (1 + i * 0.24);
    ctx.globalAlpha = a * (1 - i * 0.32);
    ctx.strokeStyle = i === 0 && accent ? accent : color;
    ctx.lineWidth = Math.max(0.75, lw * (1 - i * 0.28));
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Score-driven directional neural propagation cascade along authored normalized node coordinates.
 * Reusable across cybernetic / breakbeat tracks (e.g., TR02 SYNAPTIC ERROR).
 */
export function synapticCascade(ctx, rect, nodes = [], {
  activeIndex = 0,
  progress = 0,
  color = PAPER,
  accent = null,
  alpha = 0.42,
  reducedMotion = false,
  low = false,
} = {}) {
  const a = boundedAlpha(alpha, 0.56);
  if (!ctx || a <= 0.004 || !Array.isArray(nodes) || nodes.length < 2) return;
  const r = normRect(rect);
  const pts = nodes.map(pt => [
    r.l + clamp(safeNum(pt?.x ?? pt?.[0], 0.5), 0.04, 0.96) * r.w,
    r.t + clamp(safeNum(pt?.y ?? pt?.[1], 0.5), 0.04, 0.96) * r.h,
  ]);
  const act = clamp(Math.round(safeNum(activeIndex, 0)), 0, pts.length - 1);
  const prog = reducedMotion ? 1 : clamp(safeNum(progress, 0.5), 0, 1);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';
  // Structural neural conduit hairlines
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const hot = i === act || i === act - 1;
    ctx.globalAlpha = a * (hot ? 0.95 : 0.28);
    ctx.strokeStyle = hot && accent ? accent : color;
    ctx.lineWidth = hot ? 1.8 : 0.9;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Directional signal pulse travelling along the active synapse segment
    if (i === act && !low) {
      const px = lerp(x0, x1, prog), py = lerp(y0, y1, prog);
      const tx = lerp(x0, x1, Math.max(0, prog - 0.22)), ty = lerp(y0, y1, Math.max(0, prog - 0.22));
      ctx.globalAlpha = Math.min(0.7, a * 1.4);
      ctx.strokeStyle = accent ?? color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();
    }
  }
  // Crisp square synapse nodes
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const isCurrent = i === act;
    const sz = isCurrent ? 6 : 3.5;
    ctx.globalAlpha = a * (isCurrent ? 1.2 : 0.6);
    ctx.fillStyle = isCurrent && accent ? accent : color;
    ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
  }
  ctx.restore();
}

/**
 * Architectural odd-meter column & subdivision diagram (e.g., 7/8 = [3, 2, 2], 5/8 = [3, 2]).
 * Reusable across polyrhythmic / asymmetric tracks (TR04 ZERO DIVISION and future chapters).
 */
export function meterColumns(ctx, rect, {
  subdivisions = [3, 2, 2],
  activeStep = 0,
  color = PAPER,
  accent = null,
  alpha = 0.34,
  reducedMotion = false,
  low = false,
} = {}) {
  const a = boundedAlpha(alpha, 0.48);
  if (!ctx || a <= 0.004) return;
  const r = normRect(rect);
  const groups = Array.isArray(subdivisions) && subdivisions.length ? subdivisions.map(g => Math.max(1, Math.round(safeNum(g, 2)))) : [2, 2];
  const total = groups.reduce((s, g) => s + g, 0);
  if (total <= 0) return;
  const step = ((Math.floor(safeNum(activeStep, 0)) % total) + total) % total;

  ctx.save();
  let cursor = 0;
  for (let gi = 0; gi < groups.length; gi++) {
    const len = groups[gi];
    const x0 = r.l + (cursor / total) * r.w;
    const w = (len / total) * r.w;
    const activeInGroup = step >= cursor && step < cursor + len;

    // Group architectural band
    ctx.globalAlpha = a * (activeInGroup ? 0.24 : 0.06);
    ctx.fillStyle = activeInGroup && accent ? accent : color;
    ctx.fillRect(x0 + 1, r.t, Math.max(2, w - 2), r.h);

    // Group divider rule
    if (gi > 0) {
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = accent ?? color;
      ctx.fillRect(x0 - 0.75, r.t, 1.5, r.h);
    }

    // Internal eighth-note ticks
    if (!low) {
      for (let k = 0; k < len; k++) {
        const idx = cursor + k;
        const sx = r.l + (idx / total) * r.w;
        const sw = r.w / total;
        const isNow = idx === step;
        if (k > 0) {
          ctx.globalAlpha = a * 0.25;
          ctx.fillStyle = color;
          ctx.fillRect(sx, r.t + r.h * 0.08, 1, r.h * 0.84);
        }
        if (isNow) {
          const barH = reducedMotion ? 6 : 10;
          ctx.globalAlpha = Math.min(0.65, a * 1.6);
          ctx.fillStyle = k === 0 && accent ? accent : color;
          ctx.fillRect(sx + 2, r.t + 6, Math.max(2, sw - 4), barH);
          ctx.fillRect(sx + 2, r.b - 6 - barH, Math.max(2, sw - 4), barH);
        }
      }
    }
    cursor += len;
  }
  ctx.restore();
}

/**
 * Curved spacetime gravitational contour well + orbital rings around singularity `(cx, cy)`.
 * Purely visual — never alters hitbox coordinates; reusable for TR06 GRAVITY WELL and future spatial chapters.
 */
export function gravitationalField(ctx, rect, cx, cy, {
  pull = 0.5,
  rings = 5,
  spokes = 8,
  phase = 0,
  color = PAPER,
  accent = null,
  alpha = 0.36,
  reducedMotion = false,
  low = false,
} = {}) {
  const a = boundedAlpha(alpha, 0.52);
  if (!ctx || a <= 0.004) return;
  const r = normRect(rect);
  const ox = safeNum(cx, r.cx);
  const oy = safeNum(cy, r.cy);
  const p = clamp(safeNum(pull, 0.5), 0, 1);
  const ringN = low ? Math.min(3, Math.max(2, Math.round(rings * 0.6))) : clamp(Math.round(safeNum(rings, 5)), 2, 9);
  const spokeN = low ? 4 : clamp(Math.round(safeNum(spokes, 8)), 4, 16);
  const maxR = Math.min(r.w, r.h) * (0.46 - p * 0.06);
  const rot = reducedMotion ? 0 : safeNum(phase, 0);

  ctx.save();
  ctx.beginPath();
  ctx.rect(r.l, r.t, r.w, r.h);
  ctx.clip();

  // Nonlinearly compressed orbital contour wells (tighter spacing near the singularity as `pull` rises)
  for (let i = 1; i <= ringN; i++) {
    const u = i / ringN;
    const rad = Math.max(10, maxR * Math.pow(u, 1.15 + p * 0.55));
    const isHorizon = i === 1;
    ctx.globalAlpha = a * (isHorizon ? 1.25 : (1 - u * 0.45));
    ctx.strokeStyle = isHorizon && accent ? accent : color;
    ctx.lineWidth = isHorizon ? 1.8 : 1;
    if (!isHorizon && i % 2 === 0) ctx.setLineDash([4, 6]);
    else ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(ox, oy, rad, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Curved geodesic spokes bending gently into the gravity well
  const twist = (reducedMotion ? 0.14 : 0.24 + p * 0.48);
  for (let k = 0; k < spokeN; k++) {
    const baseA = rot + (k / spokeN) * TAU;
    const r0 = Math.max(12, maxR * 0.16);
    const rMid = maxR * 0.56;
    const r1 = maxR * 1.18;
    const x0 = ox + Math.cos(baseA + twist) * r0;
    const y0 = oy + Math.sin(baseA + twist) * r0;
    const xm = ox + Math.cos(baseA + twist * 0.35) * rMid;
    const ym = oy + Math.sin(baseA + twist * 0.35) * rMid;
    const x1 = ox + Math.cos(baseA) * r1;
    const y1 = oy + Math.sin(baseA) * r1;

    ctx.globalAlpha = a * (k % 2 === 0 ? 0.46 : 0.24);
    ctx.strokeStyle = k === 0 && accent ? accent : color;
    ctx.lineWidth = k === 0 ? 1.25 : 0.9;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.bezierCurveTo(xm, ym, xm, ym, x0, y0);
    ctx.stroke();
  }

  // Singularity core crosshair
  if (accent) {
    ctx.globalAlpha = Math.min(0.75, a * 1.6);
    ctx.fillStyle = accent;
    ctx.fillRect(ox - 2.5, oy - 2.5, 5, 5);
  }
  ctx.restore();
}

/**
 * Declarative stage/backdrop composer usable by Wave 2 `presentation.js` scenes.
 * Automatically honors `st.calm`, `st.motion` (`!reducedMotion`), and `st.low`.
 */
export function composeEditorialStage(ctx, rect, t, st = {}, layers = []) {
  if (!ctx || !Array.isArray(layers) || !layers.length) return;
  const r = normRect(rect);
  const calm = clamp(safeNum(st?.calm, 1), 0.25, 1);
  const reducedMotion = st?.motion === false || Boolean(st?.reduced);
  const low = Boolean(st?.low);
  const pal = resolvePalette({ scheme: st?.scheme, accent: st?.accent });
  const base = { reducedMotion, low, bg: pal.bg };

  for (const layer of layers) {
    if (!layer || !layer.type) continue;
    const alpha = safeNum(layer.alpha, 0.3) * calm;
    if (alpha <= 0.004) continue;
    const color = layer.color ?? pal.fg;
    const accent = layer.accent ?? pal.accStroke;

    switch (layer.type) {
      case 'wash':
        atmosphericWash(ctx, r, { ...base, ...layer, color, secondary: layer.secondary ?? pal.second, alpha });
        break;
      case 'grid':
        perspectiveGrid(ctx, r, { ...base, ...layer, color, accent, alpha });
        break;
      case 'oscilloscope':
      case 'ribbon':
        harmonicOscilloscope(
          ctx,
          safeNum(layer.x0, r.l + 12),
          safeNum(layer.y0, r.cy),
          safeNum(layer.x1, r.r - 12),
          safeNum(layer.y1, r.cy),
          { ...base, ...layer, t, color, accent, alpha },
        );
        break;
      case 'shards':
        prismaticShards(ctx, safeNum(layer.cx, r.cx), safeNum(layer.cy, r.cy), { ...base, ...layer, color, accent, alpha });
        break;
      case 'gate':
        phaseGate(ctx, safeNum(layer.cx, r.cx), safeNum(layer.cy, r.cy), safeNum(layer.r, Math.min(r.w, r.h) * 0.28), { ...base, ...layer, color, accent, alpha });
        break;
      case 'telemetry':
        telemetryTicks(ctx, safeNum(layer.x, r.l + 12), safeNum(layer.y, r.t + 20), safeNum(layer.w, r.w - 24), safeNum(layer.h, 8), { ...base, ...layer, color, accent, alpha });
        break;
      case 'bloom':
        safeBloomRing(ctx, safeNum(layer.cx, r.cx), safeNum(layer.cy, r.cy), safeNum(layer.r, 32), { ...base, ...layer, color, accent, alpha });
        break;
      case 'synaptic':
        synapticCascade(ctx, r, layer.nodes ?? [], { ...base, ...layer, color, accent, alpha });
        break;
      case 'meter':
        meterColumns(ctx, r, { ...base, ...layer, color, accent, alpha });
        break;
      case 'gravity':
        gravitationalField(ctx, r, safeNum(layer.cx, r.cx), safeNum(layer.cy, r.cy), { ...base, ...layer, color, accent, alpha });
        break;
      default:
        break;
    }
  }
}

export const composeStageBackdrop = composeEditorialStage;

// ------------------------------------------------------------------ ResonanceField

const isCanonicalFeedback = ev =>
  Boolean(ev && typeof ev === 'object' && Object.isFrozen(ev) && 'isPositive' in ev && 'px' in ev && 'trackId' in ev);

/**
 * Safely normalize either a canonical `createPlayerFeedbackEvent` or a plain feedback object
 * without clobbering `t`, `combo`, `trackId`, `root`, or optional vector metadata.
 */
export function normalizeResonanceEvent(feedbackEvent = {}, defaults = {}) {
  const src = feedbackEvent && typeof feedbackEvent === 'object' ? feedbackEvent : {};
  const rect = defaults.rect ?? null;
  const tFallback = Number.isFinite(defaults.t) ? defaults.t : 0;
  const resolvedT = Number.isFinite(src.t) ? src.t : tFallback;

  let canonical;
  if (isCanonicalFeedback(src)) {
    canonical = src;
  } else {
    const mergedPlayer = defaults.player ?? (
      Number.isFinite(src.px) && Number.isFinite(src.py) ? { x: src.px, y: src.py } : null
    );
    canonical = createPlayerFeedbackEvent(src, defaults.meta ?? null, {
      trackId: defaults.trackId ?? src.trackId ?? 'lost-signal',
      root: Number.isFinite(defaults.root) ? defaults.root : (Number.isFinite(src.root) ? src.root : 65),
      combo: Number.isFinite(defaults.combo) ? defaults.combo : (Number.isFinite(src.combo) ? src.combo : 0),
      t: resolvedT,
      player: mergedPlayer,
      rect,
    });
  }

  const hasNormCoords = Number.isFinite(src.x) && Number.isFinite(src.y);
  const angle = Number.isFinite(src.angle)
    ? src.angle
    : (Number.isFinite(src.dx) || Number.isFinite(src.dy))
      ? Math.atan2(safeNum(src.dy, 0), safeNum(src.dx, 1))
      : (Number.isFinite(src.vx) || Number.isFinite(src.vy))
        ? Math.atan2(safeNum(src.vy, 0), safeNum(src.vx, 1))
        : null;

  return {
    ...canonical,
    t: resolvedT,
    hasNormCoords,
    angle,
    charge: Number.isFinite(src.charge) ? clamp(src.charge, 0, 1) : null,
    coverage: Number.isFinite(src.coverage) ? clamp(src.coverage, 0, 1) : null,
    hold: Boolean(src.hold || src.sustain || canonical.sustain || canonical.rating === 'HOLD'),
  };
}

/**
 * Bounded pool & geometric renderer for player-triggered visual resonance.
 * Strictly separated from World Motion and Rhythm Scoring.
 */
export class ResonanceField {
  constructor({ maxEvents = 28, reducedMotion = false } = {}) {
    this.maxEvents = clamp(Math.round(safeNum(maxEvents, 28)), 1, 128);
    this.reducedMotion = Boolean(reducedMotion);
    this.clock = 0;
    this.items = [];
    this._seq = 0;
  }

  setReducedMotion(flag) {
    this.reducedMotion = Boolean(flag);
  }

  clear() {
    this.items.length = 0;
    this.clock = 0;
  }

  /** Trigger (enqueue) a normalized or raw player feedback event. */
  trigger(feedbackEvent, ctxOpts = {}) {
    const hasExplicitT = Number.isFinite(feedbackEvent?.t) || Number.isFinite(ctxOpts?.t);
    const norm = normalizeResonanceEvent(feedbackEvent, {
      ...ctxOpts,
      t: hasExplicitT ? (Number.isFinite(feedbackEvent?.t) ? feedbackEvent.t : ctxOpts.t) : this.clock,
    });

    const seq = ++this._seq;
    const action = norm.action ?? 'pulse';
    const rating = norm.rating ?? null;
    const isHit = Boolean(norm.isHit || norm.kind === 'hit');
    const isMiss = Boolean(
      norm.kind === 'miss' || rating === 'MISS' || rating === 'BAD',
    );
    const isRelease = rating === 'RELEASE';
    const isPositive = Boolean(!isHit && !isMiss && !isRelease && (norm.isPositive || rating === 'PERFECT' || rating === 'GREAT' || rating === 'GOOD' || rating === 'HOLD'));
    const isPerfect = rating === 'PERFECT' || rating === 'HOLD' || norm.kind === 'just';
    const isPhase = action === 'phase';
    const isTrace = action === 'trace' || action === 'trace-point' || action === 'hold' || norm.hold;
    const isFlow = action === 'flow';
    const combo = Math.max(0, safeNum(norm.combo, 0));
    const comboTier = clamp(combo / 32, 0, 1);

    let dur = 0.42 + comboTier * 0.1;
    if (isMiss || isRelease) dur = 0.24;
    else if (isHit) dur = 0.30;
    else if (isPhase) dur = 0.56 + comboTier * 0.08;
    else if (isTrace) dur = 0.48 + comboTier * 0.1;
    else if (isFlow) dur = 0.38 + comboTier * 0.08;
    if (this.reducedMotion) dur *= 0.68;

    const start = safeNum(norm.t, this.clock);
    const fallbackAngle = (unitHash(seq, Math.round(norm.x * 100), Math.round(norm.y * 100)) - 0.5) * PI * 0.6 - PI / 2;
    const entry = {
      ...norm,
      seq,
      action,
      start,
      dur,
      until: start + dur,
      elapsed: 0,
      angle: norm.angle ?? fallbackAngle,
      isHit,
      isMiss,
      isRelease,
      isPositive,
      isPerfect,
      isPhase,
      isTrace,
      isFlow,
      combo,
      comboTier,
    };

    while (this.items.length >= this.maxEvents) this.items.shift();
    this.items.push(entry);
    return entry;
  }

  emit(feedbackEvent, ctxOpts = {}) {
    return this.trigger(feedbackEvent, ctxOpts);
  }

  /** Advance internal simulation time (dt in seconds) and expire finished items. */
  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return this.items.length;
    this.clock += dt;
    const keep = [];
    for (const item of this.items) {
      item.elapsed += dt;
      if (item.elapsed < item.dur) keep.push(item);
    }
    this.items = keep;
    return this.items.length;
  }

  /** Prune expired events against song time `t` (or internal clock when `t` is omitted). */
  prune(t) {
    const checkT = Number.isFinite(t) ? t : null;
    this.items = this.items.filter(item => {
      if (item.elapsed >= item.dur) return false;
      if (checkT !== null) return checkT < item.until;
      return this.clock < item.until;
    });
    return this.items.length;
  }

  /** Return active resonance entries at time `t` (or currently live under `update(dt)`). */
  active(t) {
    const hasT = Number.isFinite(t);
    return this.items.filter(item => {
      if (item.elapsed >= item.dur) return false;
      if (hasT) return t >= item.start && t < item.until;
      return true;
    });
  }

  /** Render all active resonance signatures onto `ctx`. */
  draw(ctx, rect, t, palette = {}, opts = {}) {
    if (!ctx || !this.items.length) return;
    const now = Number.isFinite(t) ? t : this.clock;
    const r = normRect(rect);
    const pal = resolvePalette(palette);
    const reduced = Boolean(opts?.reducedMotion ?? opts?.reduced ?? this.reducedMotion);
    const low = Boolean(opts?.low);
    const calm = clamp(safeNum(opts?.calm, 1), 0.25, 1);
    const maxAlpha = clamp(safeNum(opts?.maxAlpha, 0.56), 0.12, 0.72);
    const span = Math.min(r.w, r.h);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const item of this.items) {
      if (item.elapsed >= item.dur || now < item.start || now >= item.until) continue;
      const age = Math.max(now - item.start, item.elapsed);
      const u = clamp(age / Math.max(1e-4, item.dur), 0, 1);
      const env = 1 - ease(u);
      const intensity = clamp(safeNum(item.intensity, 1), 0.5, 1.35);

      let x = item.hasNormCoords || !(Number.isFinite(item.px) && item.px > 0) ? r.l + clamp(safeNum(item.x, 0.5), 0, 1) * r.w : item.px;
      let y = item.hasNormCoords || !(Number.isFinite(item.py) && item.py > 0) ? r.t + clamp(safeNum(item.y, 0.5), 0, 1) * r.h : item.py;
      x = safeNum(x, r.cx);
      y = safeNum(y, r.cy);

      const alphaBase = boundedAlpha(
        (item.isMiss || item.isRelease ? 0.24 : item.isPerfect ? 0.52 : 0.38) *
          (0.85 + 0.2 * item.comboTier) *
          intensity *
          calm *
          (reduced ? 0.62 : 1) *
          env,
        maxAlpha,
      );
      if (alphaBase <= 0.004) continue;

      const color = item.isPerfect || item.cadence ? pal.accStroke : pal.fg;
      const expand = reduced ? 0.25 : V.expoOut(u);

      if (item.isMiss || item.isRelease || item.isHit) {
        // Muted dissipation: small contracting cross/ticks, zero distracting flash
        const rad = (item.isHit ? 16 : 12) + (reduced ? 2 : u * 10);
        ctx.globalAlpha = Math.min(0.24, alphaBase);
        ctx.strokeStyle = item.isHit ? pal.hazard : pal.fg;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(x - rad, y - rad * 0.45);
        ctx.lineTo(x - rad * 0.45, y - rad);
        ctx.moveTo(x + rad, y + rad * 0.45);
        ctx.lineTo(x + rad * 0.45, y + rad);
        ctx.stroke();
        if (!reduced && item.isHit) {
          ctx.beginPath();
          ctx.arc(x, y, 18 * (1 - u * 0.45), 0, TAU);
          ctx.stroke();
        }
        continue;
      }

      if (item.isPhase) {
        // Deep structural shockwave: dual structural rings + orthogonal precision shear lines
        const rad = 18 + expand * (44 + item.comboTier * 14);
        safeBloomRing(ctx, x, y, rad, {
          width: item.isPerfect ? 2.2 : 1.5,
          color: pal.fg,
          accent: pal.accStroke,
          bg: pal.bg,
          alpha: alphaBase,
          maxAlpha,
          rings: low || reduced ? 1 : 2,
          reducedMotion: reduced,
          low,
        });
        if (!low) {
          const cutLen = Math.min(span * 0.36, rad * 1.45);
          ctx.globalAlpha = alphaBase * 0.65;
          ctx.strokeStyle = pal.accStroke;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(x - cutLen, y);
          ctx.lineTo(x - rad * 0.65, y);
          ctx.moveTo(x + rad * 0.65, y);
          ctx.lineTo(x + cutLen, y);
          ctx.moveTo(x, y - cutLen);
          ctx.lineTo(x, y - rad * 0.65);
          ctx.moveTo(x, y + rad * 0.65);
          ctx.lineTo(x, y + cutLen);
          ctx.stroke();
        }
        continue;
      }

      if (item.isFlow) {
        // Streamlined tangent wake: sleek directional diamond + chevron wake
        const ux = Math.cos(item.angle), uy = Math.sin(item.angle);
        const nx = -uy, ny = ux;
        const rad = 13 + expand * (22 + item.comboTier * 8);
        const wakeLen = (reduced ? 12 : 24 + item.comboTier * 12) * (0.5 + 0.5 * env);

        ctx.save();
        ctx.globalAlpha = alphaBase;
        ctx.strokeStyle = color;
        ctx.lineWidth = item.isPerfect ? 2 : 1.4;
        ctx.beginPath();
        ctx.moveTo(x + ux * rad, y + uy * rad);
        ctx.lineTo(x + nx * rad * 0.68, y + ny * rad * 0.68);
        ctx.lineTo(x - ux * rad, y - uy * rad);
        ctx.lineTo(x - nx * rad * 0.68, y - ny * rad * 0.68);
        ctx.closePath();
        ctx.stroke();

        // Tangent directional chevron ahead + wake lines behind
        const chevDist = rad + (reduced ? 4 : 8 * expand);
        const cx = x + ux * chevDist, cy = y + uy * chevDist;
        ctx.beginPath();
        ctx.moveTo(cx - ux * 6 + nx * 6, cy - uy * 6 + ny * 6);
        ctx.lineTo(cx + ux * 3, cy + uy * 3);
        ctx.lineTo(cx - ux * 6 - nx * 6, cy - uy * 6 - ny * 6);
        ctx.stroke();

        if (!low) {
          ctx.globalAlpha = alphaBase * 0.55;
          ctx.strokeStyle = pal.fg;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x - ux * 6 + nx * 5, y - uy * 6 + ny * 5);
          ctx.lineTo(x - ux * (6 + wakeLen) + nx * 2, y - uy * (6 + wakeLen) + ny * 2);
          ctx.moveTo(x - ux * 6 - nx * 5, y - uy * 6 - ny * 5);
          ctx.lineTo(x - ux * (6 + wakeLen) - nx * 2, y - uy * (6 + wakeLen) - ny * 2);
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }

      if (item.isTrace) {
        // Tether lock halo + harmonic progress arc
        const lockR = 16 + expand * (item.hold ? 20 : 14);
        const arcSpan = TAU * (0.45 + 0.45 * (item.coverage ?? (1 - u * 0.35)));
        const startAng = -PI / 2 + (reduced ? 0 : u * 0.8);

        ctx.save();
        ctx.globalAlpha = alphaBase * 0.72;
        ctx.strokeStyle = pal.fg;
        ctx.lineWidth = 1.25;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.arc(x, y, lockR, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.globalAlpha = alphaBase;
        ctx.strokeStyle = pal.accStroke;
        ctx.lineWidth = item.isPerfect ? 2.4 : 1.75;
        ctx.beginPath();
        ctx.arc(x, y, lockR + 4, startAng, startAng + arcSpan);
        ctx.stroke();

        if (!low && (item.combo >= 10 || item.isPerfect)) {
          M.brackets(ctx, x - lockR - 6, y - lockR - 6, (lockR + 6) * 2, (lockR + 6) * 2, 4.5, {
            color: pal.fg,
            width: 1.1,
            alpha: alphaBase * 0.68,
          });
        }
        ctx.restore();
        continue;
      }

      // Default `pulse`: crisp kinetic ring + rotated crosshair ticks + combo escalation
      const ringR = 14 + expand * (26 + item.comboTier * 12);
      safeBloomRing(ctx, x, y, ringR, {
        width: item.isPerfect ? 2 : 1.4,
        color,
        accent: pal.accStroke,
        bg: pal.bg,
        alpha: alphaBase,
        maxAlpha,
        rings: !low && !reduced && (item.combo >= 10 || item.isPerfect) ? 2 : 1,
        reducedMotion: reduced,
        low,
      });

      if (!low) {
        const tickRot = reduced ? 0 : PI / 4 + u * 0.35;
        M.crosshair(ctx, x, y, ringR + 6, {
          gap: Math.max(4, ringR - 2),
          rot: tickRot,
          alpha: alphaBase * 0.75,
          color: item.combo >= 25 ? pal.accStroke : pal.fg,
          width: 1.2,
        });
      }
    }

    ctx.restore();
  }
}
