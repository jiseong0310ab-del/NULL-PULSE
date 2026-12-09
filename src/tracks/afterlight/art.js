// TRACK 03 — AFTERLIGHT : modular album cover, library backdrop & result poster ("ARCHITECTURAL EMBER LIGHT").
//
// Daylight paper #F7F8F6 · Pale Blue #BCD3E6 · Faded Gold / Dusk Amber #C2A15E · Ink #101418.
// Zero gold text on paper (contrast < 3:1; all typography strictly Ink #101418).
// Uses creative-lib.js primitives + afterlight-plates.js 35mm analog plates + shared Pen API.
import { TAU, clamp, hash, lerp } from '../../render/motifs.js';
import * as V from '../../render/motion.js';
import { THEMES } from '../../render/theme.js';
import { afterlightPlate, preloadAfterlightPlates } from '../../render/afterlight-plates.js';
import {
  safeNum,
  unitHash,
  boundedAlpha,
  safeAccent,
  resolvePalette,
  atmosphericWash,
  perspectiveGrid,
  harmonicOscilloscope,
  prismaticShards,
  telemetryTicks,
  phaseGate,
  safeBloomRing,
} from '../../render/creative-lib.js';

preloadAfterlightPlates();

const PI = Math.PI;
const EMBER = '#D99B4E';
const h01 = (...x) => Math.abs(hash(...x));

function strokeLines(p, segs, { stroke = '#101418', width = 1, alpha = 1 } = {}) {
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

function star4(p, cx, cy, r, o = {}) {
  const k = r * 0.22;
  p.poly([[cx, cy - r], [cx + k, cy - k], [cx + r, cy], [cx + k, cy + k], [cx, cy + r], [cx - k, cy + k], [cx - r, cy], [cx - k, cy - k]], o);
}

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

function drawEmberGate(p, cx, cy, r, { sides = 9, progress = 1, rot = 0, color = '#101418', accent = '#C2A15E', alpha = 0.45, reducedMotion = false } = {}) {
  const a = boundedAlpha(alpha, 0.6);
  if (p.ctx) {
    phaseGate(p.ctx, cx, cy, r, { sides, progress, rot, color, accent, alpha: a, ticks: true, reducedMotion });
    return;
  }
  const n = Math.max(3, Math.round(sides));
  const drawn = Math.ceil(n * clamp(progress, 0, 1));
  const off = reducedMotion ? 0 : rot;
  for (let i = 0; i < drawn; i++) {
    const a0 = off + (i / n) * TAU, a1 = off + ((i + 1) / n) * TAU;
    p.line(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, { stroke: color, width: 1.1, alpha: a });
  }
}

function drawGlassRibbon(p, x0, y0, x1, y1, { t = 0, amp = 10, freq = 2, color = '#BCD3E6', accent = '#C2A15E', alpha = 0.4, reducedMotion = false, low = false } = {}) {
  const a = boundedAlpha(alpha, 0.6);
  if (p.ctx) {
    harmonicOscilloscope(p.ctx, x0, y0, x1, y1, { t, amp, freq, harmonics: 2, glass: true, color, accent, alpha: a, width: 1.6, reducedMotion, low });
    return;
  }
  const n = low ? 12 : 22, pts = [];
  const dx = x1 - x0, dy = y1 - y0, len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len, ny = dx / len;
  const wAmp = reducedMotion ? amp * 0.25 : amp;
  for (let i = 0; i <= n; i++) {
    const u = i / n, env = Math.sin(u * PI);
    const disp = Math.sin(u * TAU * freq + (reducedMotion ? 0 : t * 2.1)) * wAmp * env;
    pts.push([x0 + dx * u + nx * disp, y0 + dy * u + ny * disp]);
  }
  p.poly(pts, { stroke: accent, width: 2.2, close: false, alpha: a * 0.65 });
  p.poly(pts, { stroke: color, width: 1.2, close: false, alpha: a });
}

/** Square album cover (architectural ember light & dusk warm amber afterglow on daylight paper). */
export function album(p, S, t = 1e9, o = {}) {
  const TH = THEMES.afterlight;
  const BG = TH.paper, FG = TH.ink, GOLD = TH.accent, SKY = TH.second;
  const bass = safeNum(o.bass, 0);
  const settled = t > 1e8;
  const k = settled ? 1 : V.expoOut(clamp(t / 1.15, 0, 1));
  const lw = Math.max(1, S / 420);
  const reduced = Boolean(o.reduced);
  const low = Boolean(o.low);

  p.rect(0, 0, S, S, { fill: BG });
  if (p.ctx) {
    atmosphericWash(p.ctx, { l: 0, t: 0, w: S, h: S }, {
      color: EMBER, secondary: SKY, alpha: 0.10, angle: -PI / 10, bands: 3,
      shift: settled || reduced ? 0 : t * 0.35, reducedMotion: reduced, low,
    });
  } else {
    p.rect(0, S * 0.34, S, S * 0.26, { fill: GOLD, alpha: 0.08 });
  }

  // Swiss 12-column hairline grid
  for (let i = 1; i < 12; i++) p.rect(S * i / 12, 0, 1, S, { fill: FG, alpha: 0.045 });
  for (let i = 1; i < 12; i++) p.rect(0, S * i / 12, S, 1, { fill: FG, alpha: 0.035 });

  // Cropped analog summer sky collage frame
  const skyX = S * 0.43, skyY = S * 0.06, skyW = S * 0.51, skyH = S * 0.49;
  p.photo(afterlightPlate('sky'), skyX, skyY, skyW, skyH, { crop: [0.05, 0.04, 0.9, 0.9], alpha: 0.92 * k, fallback: SKY });
  p.rect(skyX, skyY, skyW, skyH, { stroke: FG, width: lw * 0.85, alpha: 0.32 * k });
  p.micro('EXP 03 // SUMMER SKY', skyX + S * 0.015, skyY + S * 0.032, { size: S * 0.015, fill: FG, alpha: 0.72 * k });

  // Second cropped photographic strip: sunlit glass refraction behind motif rules
  const prX = S * 0.06, prY = S * 0.655, prW = S * 0.54, prH = S * 0.175;
  p.photo(afterlightPlate('prism'), prX, prY, prW, prH, { crop: [0.08, 0.18, 0.86, 0.64], alpha: 0.78 * k, fallback: SKY });
  p.rect(prX, prY, prW, prH, { stroke: FG, width: lw * 0.75, alpha: 0.25 * k });

  // Horizon & 9-band segmented Faded Gold sun (top band missing = unfinished memory)
  const hy = S * 0.605, sx = S * 0.45, R = S * 0.245 * (1 + bass * 0.03);
  const echoShift = S * (0.048 + bass * 0.045) * k;
  sunBands(p, sx, hy, R, { bands: 9, drawn: 9 * k, missing: 8, fill: SKY, alpha: 0.42, gap: 0.26, shiftX: echoShift * 2.0, shiftY: -S * 0.01 });
  sunBands(p, sx, hy, R, { bands: 9, drawn: 9 * k, missing: 8, fill: SKY, alpha: 0.72, gap: 0.26, shiftX: echoShift, shiftY: -S * 0.004 });
  sunBands(p, sx, hy, R, { bands: 9, drawn: 9 * k, missing: 8, fill: GOLD, alpha: 0.95, gap: 0.24 });

  // Architectural ember light gate & glass refraction arcs
  drawEmberGate(p, sx, hy - R * 0.35, R * 1.32 * k, {
    sides: 9, progress: k, rot: settled ? 0 : t * 0.12, color: FG, accent: GOLD, alpha: 0.24, reducedMotion: reduced,
  });
  if (p.ctx && !low) {
    prismaticShards(p.ctx, sx + R * 0.78, hy - R * 0.94, {
      count: 6, radius: S * 0.055, spread: S * 0.018, rot: settled ? 0 : t * 0.22, seed: 3, color: FG, accent: GOLD, alpha: 0.24 * k, reducedMotion: reduced, low,
    });
  }
  drawGlassRibbon(p, S * 0.06, hy - S * 0.04, S * 0.92, hy - S * 0.18, {
    t: settled ? 0 : t, amp: S * 0.018 * (1 + bass * 0.4), freq: 1.5, color: SKY, accent: GOLD, alpha: 0.42 * k, reducedMotion: reduced, low,
  });

  p.arc(sx + S * 0.06, hy - S * 0.06, R * 1.38 * k, -PI * 0.92, -PI * 0.08, { stroke: FG, width: lw * 0.9, alpha: 0.28 * k });
  p.arc(sx + S * 0.06, hy - S * 0.06, R * 1.18 * k, -PI * 0.74, PI * 0.05, { stroke: GOLD, width: lw * 1.8, alpha: 0.55 * k });
  p.line(sx - R * 0.35, hy - R * 1.12, sx + R * 1.48, hy - R * 0.12, { stroke: FG, width: lw * 0.8, dash: [3, 5], alpha: 0.35 * k });
  star4(p, sx + R * 0.78, hy - R * 0.94, S * 0.028 * (1 + bass * 0.22) * k, { fill: GOLD, alpha: 0.95 });
  star4(p, sx - R * 0.62, hy - R * 0.72, S * 0.016 * k, { fill: FG, alpha: 0.7 });
  star4(p, S * 0.87, S * 0.15, S * 0.02 * k, { fill: BG, stroke: FG, width: lw * 0.8, alpha: 0.85 });

  // Crisp ink horizon line + precision architectural telemetry ticks
  p.line(S * 0.035, hy, S * 0.965, hy, { stroke: FG, width: lw * 1.25, alpha: 0.9 });
  if (p.ctx) {
    telemetryTicks(p.ctx, S * 0.06, hy - S * 0.012, S * 0.88, S * 0.01, {
      count: 24, majorEvery: 6, progress: k, color: FG, accent: FG, alpha: 0.28 * k, low,
    });
  }

  // 4 vertical Faded Gold motif rules below the horizon (ALL labels strictly Ink #101418)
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
    p.micro(label, mx, hy + mh + S * 0.048, { size: S * 0.017, fill: FG, align: 'center', alpha: 0.9 * k });
  }

  // Swiss editorial typography
  const size = S * 0.165;
  p.word('AFTER', S * 0.06, S * 0.065, size, { fill: FG, aspect: 0.7 });
  p.word('LIGHT', S * 0.06, S * 0.065 + size + S * 0.022, size * 0.9, { fill: FG, mode: 'wire', width: Math.max(1.2, S / 290), aspect: 0.72 });
  p.word('03', S * 0.945, S * 0.725, S * 0.2, { align: 'right', fill: FG, mode: 'wire', width: Math.max(1.1, S / 360) });

  cropMarks(p, S * 0.035, S * 0.035, S * 0.93, S * 0.93, S * 0.035, { fill: FG, width: Math.max(1, S / 340) });
  p.micro('NULL//PULSE  TR.03  146 BPM  B♭ MAJOR  01:45.2', S * 0.06, S * 0.955, { size: S * 0.0175, fill: FG, alpha: 0.88 });
  p.micro('RADIANT NOSTALGIA / EMOTIONAL ARTCORE', S * 0.975, S * 0.5, { size: S * 0.0155, fill: FG, rotate: PI / 2, alpha: 0.7 });
}

/** Library backdrop: warm daylight paper, architectural ember horizon, pale-blue afterimage echoes. */
export function backdrop(p, W, H, t = 1e9, o = {}) {
  const TH = THEMES.afterlight, BG = TH.paper, FG = TH.ink, GOLD = TH.accent, SKY = TH.second;
  const beat = safeNum(o.beat, 0), live = safeNum(o.live, 0), bass = safeNum(o.bass, 0);
  const k = V.expoOut(clamp((o.enter ?? 1e9) / 1.0, 0, 1));
  const reduced = Boolean(o.reduced);
  const low = Boolean(o.low);

  p.rect(0, 0, W, H, { fill: BG });
  if (p.ctx) {
    atmosphericWash(p.ctx, { l: 0, t: 0, w: W, h: H }, {
      color: EMBER, secondary: SKY, alpha: 0.08 + 0.04 * live, angle: -PI / 12, bands: 3, shift: beat * 0.2, reducedMotion: reduced, low,
    });
  }

  const skyW = W * 0.68, skyH = H * 0.44;
  p.photo(afterlightPlate('sky'), W - skyW, 0, skyW, skyH, { crop: [0.05, 0.04, 0.9, 0.88], alpha: 0.34 * k, fallback: SKY });
  p.photo(afterlightPlate('horizon'), 0, H * 0.56, W * 0.62, H * 0.36, { crop: [0.04, 0.2, 0.9, 0.72], alpha: 0.26 * k, fallback: SKY });

  const cols = 8, segs = [];
  for (let i = 1; i < cols; i++) segs.push([W * i / cols, 0, W * i / cols, H]);
  strokeLines(p, segs, { stroke: FG, width: 1, alpha: 0.045 * k });

  const bar = Math.floor(beat / 4), phase = beat - Math.floor(beat);
  const hy = H * (0.58 - (reduced ? 0 : 0.025 * Math.sin(beat * 0.16) * live));
  if (p.ctx) {
    perspectiveGrid(p.ctx, { l: 0, t: hy, w: W, h: H - hy }, {
      vanishX: W * 0.52, horizonY: hy, cols: 6, rows: 4, color: FG, accent: GOLD, alpha: 0.07 * k, scroll: (beat * 0.12) % 1, reducedMotion: reduced, low,
    });
  }
  p.line(0, hy, W, hy, { stroke: FG, width: 1, alpha: 0.24 * k });

  // Pale-blue afterimage bands stacked beneath horizon
  const bandCount = 7, activeBand = Math.floor(beat) % bandCount;
  for (let i = 0; i < bandCount; i++) {
    const y = hy + 10 + i * 16;
    const w = W * (0.42 + 0.48 * h01(i, 71)) * k;
    const x = i % 2 ? W - w : 0;
    const glow = !reduced && i === activeBand ? (1 - phase) * 0.22 * live : 0;
    p.rect(x, y, w, 6, { fill: SKY, alpha: (0.28 + glow) * k });
  }

  // Orbital glass arcs & architectural ember halo above horizon
  const cx = W * 0.52, R = Math.min(W, H) * 0.34;
  p.arc(cx, hy, R * (1 + bass * 0.04) * k, -PI * 0.94, -PI * 0.06, { stroke: GOLD, width: 1.8, alpha: 0.38 * k });
  p.arc(cx + W * 0.04, hy - 8, R * 1.18 * k, -PI * 0.85, -PI * 0.15, { stroke: FG, width: 1, alpha: 0.14 * k });
  drawGlassRibbon(p, W * 0.08, hy - 14, W * 0.92, hy - 42, {
    t: beat, amp: 8 + bass * 10, freq: 1.5, color: SKY, accent: GOLD, alpha: (0.22 + 0.12 * live) * k, reducedMotion: reduced, low,
  });

  // Four vertical gold motif rules marking Bb D F Eb
  const heights = [0.06, 0.09, 0.12, 0.1];
  heights.forEach((hf, idx) => {
    const mx = W * (0.14 + idx * 0.24), mh = H * hf * (1 + bass * 0.12) * k;
    p.rect(mx - 1.5, hy - mh, 3, mh, { fill: GOLD, alpha: (idx === Math.floor(beat) % 4 ? 0.55 : 0.28) * k });
  });

  const where = live > 0.5 ? `AFTERIMAGE // BAR ${String(bar + 1).padStart(2, '0')}.${(Math.floor(beat) % 4) + 1}` : 'AFTERLIGHT // B♭ MAJOR';
  p.micro(where, W - 14, hy + 14, { size: 8.5, fill: FG, alpha: 0.45 * k, rotate: PI / 2 });

  const size = Math.min(W, H) * 0.6;
  brokenNumeral(p, '03', W - size * 0.88, H * 0.08, size, size * 0.035, { fill: FG, mode: 'wire', width: 1, alpha: 0.075 * k });
}

/** Result poster composition (preserves daylight paper, zero gold text, MEMORY nn/18 / RESTORED 18/18). */
export function result(p, W, H, t, o, [bg, fg, acc], rank, k, settle) {
  const TH = THEMES.afterlight, GOLD = TH.accent, SKY = TH.second, LIGHT = TH.paper;
  const units = 18, bands = 9, lw = Math.max(1, W / 540);
  const sync = o.practice ? 0 : clamp(o.syncRate ?? 0, 0, 1);
  const restored = rank === 'S' ? units : o.practice ? 0 : Math.max(rank === 'F' ? 2 : 4, Math.min(units - 1, Math.round(units * sync)));
  const grow = settle ? 1 : k;
  const pal = resolvePalette({ scheme: { bg, fg }, accent: acc }, TH);

  const cx = W * 0.62, hy = H * 0.485, R = W * 0.30;
  const plateName = rank === 'S' ? 'sky' : rank === 'A' ? 'sky' : rank === 'B' ? 'horizon' : 'prism';
  const fx = W * 0.38, fy = H * 0.085, fw = W * 0.56, fh = H * 0.385;

  if (p.ctx && rank !== 'F' && !o.practice) {
    atmosphericWash(p.ctx, { l: W * 0.05, t: H * 0.05, w: W * 0.9, h: H * 0.48 }, {
      color: rank === 'S' ? LIGHT : EMBER, secondary: SKY, alpha: rank === 'S' ? 0.14 : 0.08, angle: -PI / 14, bands: 2, reducedMotion: true,
    });
  }

  if (!o.practice) {
    const dropF = rank === 'F' ? H * 0.04 * grow : 0;
    p.photo(afterlightPlate(plateName), fx, fy + dropF, fw, fh, {
      crop: rank === 'F' ? [0.12, 0.14, 0.78, 0.78] : [0.06, 0.06, 0.88, 0.88],
      alpha: (rank === 'S' ? 0.58 : rank === 'F' ? 0.45 : 0.88) * grow,
      fallback: SKY,
    });
    p.rect(fx, fy + dropF, fw, fh, { stroke: fg, width: lw, alpha: 0.35 * grow });
    if (rank === 'S' || rank === 'A') {
      p.photo(afterlightPlate('prism'), W * 0.48, hy + H * 0.015, W * 0.46, H * 0.095, {
        crop: [0.05, 0.22, 0.9, 0.56], alpha: (rank === 'S' ? 0.55 : 0.75) * grow, fallback: SKY,
      });
      p.rect(W * 0.48, hy + H * 0.015, W * 0.46, H * 0.095, { stroke: fg, width: lw * 0.8, alpha: 0.28 * grow });
    }
  }

  p.line(W * 0.06, hy, W * 0.94, hy, { stroke: fg, width: lw * 1.4, alpha: 0.85 });

  const sunFill = rank === 'S' ? LIGHT : GOLD;
  const echoFill = rank === 'S' ? LIGHT : SKY;
  const fullBands = Math.floor(restored / 2);

  if (o.practice) {
    sunBands(p, cx, hy, R, { bands, drawn: bands * grow, stroke: fg, width: lw, alpha: 0.5 });
  } else if (rank === 'F') {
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
    const shift = W * (rank === 'S' ? 0.032 : 0.055 + (1 - sync) * 0.05) * grow;
    sunBands(p, cx, hy, R, { bands, drawn: Math.max(2, fullBands) * grow, missing: rank === 'S' ? -1 : bands - 1, fill: echoFill, alpha: rank === 'S' ? 0.32 : 0.55, shiftX: shift * 1.7, shiftY: -H * 0.008 });
    sunBands(p, cx, hy, R, { bands, drawn: Math.max(2, fullBands) * grow, missing: rank === 'S' ? -1 : bands - 1, fill: echoFill, alpha: rank === 'S' ? 0.52 : 0.82, shiftX: shift });
    sunBands(p, cx, hy, R, { bands, drawn: fullBands * grow, missing: rank === 'S' ? -1 : bands - 1, fill: sunFill, alpha: rank === 'C' ? 0.45 : 0.96 });
    if (rank !== 'S') {
      for (let i = fullBands; i < bands; i++) {
        const step = R / bands, yMid = Math.min(R * 0.99, (i + 0.5) * step);
        const hw = Math.sqrt(Math.max(0, R * R - yMid * yMid));
        p.rect(cx - hw, hy - (i + 1) * step, hw * 2, step * 0.72, { stroke: fg, width: lw * 0.9, dash: [lw * 3, lw * 4], alpha: 0.38 * grow });
      }
    }
  }

  // Architectural ember gate & orbital glass arcs
  drawEmberGate(p, cx, hy - R * 0.12, R * 1.12 * grow, {
    sides: 9, progress: restored / units, color: fg, accent: pal.accStroke, alpha: 0.25 * grow, reducedMotion: true,
  });
  const arcs = rank === 'S' ? 3 : rank === 'A' ? 2 : 1;
  for (let i = 0; i < arcs; i++) {
    p.arc(cx + W * 0.02 * i, hy - R * 0.12, R * (1.16 + i * 0.16) * grow, -PI * 0.92, -PI * 0.05, {
      stroke: i === 0 ? (rank === 'S' ? LIGHT : GOLD) : fg, width: lw * (i === 0 ? 1.8 : 0.9), alpha: (0.6 - i * 0.14) * grow,
    });
  }
  star4(p, cx + R * 0.76, hy - R * 0.92, W * (rank === 'S' ? 0.036 : 0.024) * grow, { fill: rank === 'S' ? LIGHT : GOLD, alpha: 0.95 });
  if (rank === 'S' || rank === 'A') star4(p, fx + fw * 0.16, fy + fh * 0.22, W * 0.018 * grow, { fill: fg, alpha: 0.75 });

  // 4 motif rules below horizon (Bb D F Eb)
  const rules = [0.055, 0.075, 0.095, 0.082];
  rules.forEach((hf, idx) => {
    const rx = W * (0.48 + idx * 0.115), rh = H * hf * grow;
    const on = idx < Math.ceil((restored / units) * 4);
    p.rect(rx - lw * 1.5, hy + 2, lw * 3, rh, { fill: on ? sunFill : fg, alpha: on ? 0.92 : 0.2 });
  });

  if (o.practice) return;
  const label = rank === 'S' ? `MEMORY RESTORED ${units}/${units}` : `MEMORY ${String(restored).padStart(2, '0')}/${units}`;
  // Strictly Ink fg (never gold text on paper!)
  p.micro(label, W * 0.94, hy - H * 0.014, { size: Math.max(8, H * 0.014), fill: fg, align: 'right', alpha: 0.88 });
}

export const ART = { album, backdrop, result };
export { sunBands, star4 };
