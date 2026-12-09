// TRACK 02 — SYNAPTIC ERROR : modular album cover, library backdrop & result poster ("NEURAL OVERLOAD").
//
// Ink (#09090B) · Paper (#FFFFFF) · Acid Overload (#B6FF2E) · Brand Hazard (#FF1E56).
// Built with the shared Pen API (src/render/pen.js) + creative-lib.js primitives so album jackets,
// library backdrops, SVG exports, and result posters share one unified neural aesthetic.
import { INK, PAPER, TAU, clamp, hash, lerp } from '../../render/motifs.js';
import * as V from '../../render/motion.js';
import { THEMES } from '../../render/theme.js';
import {
  safeNum,
  unitHash,
  boundedAlpha,
  safeAccent,
  atmosphericWash,
  perspectiveGrid,
  harmonicOscilloscope,
  telemetryTicks,
  phaseGate,
  safeBloomRing,
} from '../../render/creative-lib.js';

const PI = Math.PI;
const ACID = THEMES['synaptic-error'].accent;
const h01 = (...x) => Math.abs(hash(...x));

/** Segmented Vectorheart outline as pen strokes; `drawn` of `segs` segments. */
export function vectorHeart(p, cx, cy, size, { segs = 28, drawn = segs, width = 3, fill = PAPER, nodes = true, gap = 0.2, alpha = 1 } = {}) {
  const s = size / 17;
  const pt = u => {
    const a = u * TAU;
    return [
      cx + 16 * Math.sin(a) ** 3 * s,
      cy - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s,
    ];
  };
  for (let i = 0; i < Math.min(segs, Math.floor(drawn)); i++) {
    const [x0, y0] = pt((i + gap / 2) / segs);
    const [x1, y1] = pt((i + 1 - gap / 2) / segs);
    p.line(x0, y0, x1, y1, { stroke: fill, width, alpha });
    if (nodes) {
      const [nx, ny] = pt(i / segs);
      p.rect(nx - width * 0.7, ny - width * 0.7, width * 1.4, width * 1.4, { fill, alpha });
    }
  }
  return pt;
}

function cropMarks(p, x, y, w, h, len, o) {
  for (const [cx, sx] of [[x, -1], [x + w, 1]]) {
    for (const [cy, sy] of [[y, -1], [y + h, 1]]) {
      p.rect(sx < 0 ? cx - len : cx, cy - o.width / 2, len, o.width, o);
      p.rect(cx - o.width / 2, sy < 0 ? cy - len : cy, o.width, len, o);
    }
  }
}

function drawNeuralMesh(p, x0, y0, w, h, cols, rows, {
  k = 1,
  seed = 31,
  fg = PAPER,
  accent = ACID,
  fireRatio = 0.22,
  lineAlpha = 0.32,
  fireAlpha = 0.58,
  baseWidth = 1,
  bass = 0,
} = {}) {
  const nodes = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const fx = cols > 1 ? i / (cols - 1) : 0.5;
      const fy = rows > 1 ? j / (rows - 1) : 0.5;
      nodes.push([
        x0 + w * (fx + (h01(i, j, seed) - 0.5) * (0.48 / Math.max(1, cols))),
        y0 + h * (fy + (h01(i, j, seed + 1) - 0.5) * (0.48 / Math.max(1, rows))),
      ]);
    }
  }
  nodes.forEach(([x, y], n) => {
    const near = nodes
      .map((b, m) => [Math.hypot(b[0] - x, b[1] - y), m])
      .filter(([, m]) => m !== n)
      .sort((a, b) => a[0] - b[0])
      .slice(0, 2);
    const firing = h01(n, seed + 5) < fireRatio;
    for (const [, m] of near) {
      if (h01(n, m, 3) < k) {
        p.line(x, y, nodes[m][0], nodes[m][1], {
          stroke: firing ? accent : fg,
          width: baseWidth * (firing ? 1.35 : 0.9),
          alpha: firing ? fireAlpha * (0.85 + 0.15 * bass) : lineAlpha,
        });
      }
    }
    const ns = baseWidth * (firing ? 5.2 + bass * 2.2 : 3.8);
    p.rect(x - ns / 2, y - ns / 2, ns, ns, { fill: firing ? accent : fg, alpha: firing ? 0.94 : 0.65 });
  });
  return nodes;
}

/** Square album cover (Pen API, animated at live t). */
function album(p, S, t = 1e9, o = {}) {
  const bass = safeNum(o.bass, 0);
  const motion = o.reducedMotion ? false : true;
  const k = motion ? V.expoOut(clamp(t / 1.1, 0, 1)) : 1;
  const beatPulse = motion ? Math.sin(t * 2.583) * 0.5 + 0.5 : 0.5;
  const lw = Math.max(1, S / 520);

  p.rect(0, 0, S, S, { fill: INK });
  if (p.ctx) {
    atmosphericWash(p.ctx, { l: 0, t: 0, w: S, h: S }, {
      colors: [ACID, '#38BDF8', INK],
      alpha: 0.12 + 0.04 * bass,
      angle: PI * 0.18,
      reducedMotion: !motion,
    });
    perspectiveGrid(p.ctx, { l: 0, t: 0, w: S, h: S }, {
      cols: 12,
      rows: 10,
      horizon: 0.34,
      color: PAPER,
      accent: ACID,
      alpha: 0.16,
      scroll: motion ? t * 0.18 : 0,
      reducedMotion: !motion,
      low: Boolean(o.low),
    });
  } else {
    for (let i = 1; i < 12; i++) p.rect((S * i) / 12, 0, 1, S, { fill: PAPER, alpha: 0.06 });
  }

  // Acid overload slab across lower third + oscilloscope fracture
  const slabW = S * 1.1 * (motion ? V.backOut(clamp(t / 0.7, 0, 1), 1.3) : 1);
  const sy = S * 0.6;
  const sh = S * 0.17 * (1 + bass * 0.08);
  p.poly(
    [
      [-S * 0.05, sy + sh * 0.25],
      [slabW - S * 0.05, sy],
      [slabW - S * 0.05, sy + sh],
      [-S * 0.05, sy + sh * 1.2],
    ],
    { fill: ACID, alpha: 0.96 },
  );
  p.group({ clip: [0, sy - 2, S, sh * 1.3] }, q => {
    q.dots(S * 0.45, sy - 2, S * 0.55, sh * 1.3, { cell: S * 0.018, fill: INK, from: 1, alpha: 0.48 });
    const wave = [];
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      const wx = u * S;
      const spike = (i % 5 === 2 ? 1 : i % 3 === 0 ? -0.75 : 0.25) * (0.55 + bass * 0.9) * sh * 0.42;
      wave.push([wx, sy + sh * (0.56 - u * 0.12) + spike * k]);
    }
    q.poly(wave, { stroke: INK, width: Math.max(1.6, S / 260), close: false, alpha: 0.92 });
  });

  // Neural mesh over the field
  drawNeuralMesh(p, S * 0.1, S * 0.12, S * 0.8, S * 0.75, 6, 6, {
    k,
    seed: 31,
    fg: PAPER,
    accent: ACID,
    baseWidth: Math.max(1, S / 560),
    bass,
  });

  // Vectorheart centerpiece + synaptic discharge entry dip
  const hx = S * 0.42;
  const hy = S * 0.48;
  const segs = 28;
  const hs = S * 0.27 * (1 + bass * 0.04);
  const pt = vectorHeart(p, hx, hy, hs, { segs, drawn: segs * k, width: Math.max(2, S * 0.012) });
  const [dx, dy] = pt(0);
  if (p.ctx) {
    safeBloomRing(p.ctx, dx, dy, S * (0.068 + bass * 0.025) * k, {
      color: ACID, accent: PAPER, bg: INK, alpha: 0.34, maxAlpha: 0.4, rings: 2, reducedMotion: !motion, low: Boolean(o.low),
    });
  } else {
    p.arc(dx, dy, S * (0.06 + bass * 0.025) * k, -PI * 0.85, PI * 0.35, { stroke: ACID, width: Math.max(1.2, S / 360), alpha: 0.78 });
    p.arc(dx, dy, S * 0.095 * k, PI * 0.1, PI * 1.1, { stroke: PAPER, width: Math.max(1, S / 520), alpha: 0.36, dash: [3, 5] });
  }
  p.rect(dx - S * 0.018, dy - S * 0.018, S * 0.036, S * 0.036, { fill: ACID });
  p.micro('C#5 E5 G#5 -> C#6', dx + S * 0.03, dy + S * 0.006, { size: S * 0.017, fill: PAPER });

  // Editorial telemetry + NP typography
  const size = S * 0.13;
  p.word('SYNAPTIC', S * 0.06, S * 0.05, size, { fill: PAPER, aspect: 0.66 });
  p.word('ERROR', S * 0.06, S * 0.05 + size + S * 0.02, size * 0.86, { fill: PAPER, mode: 'stencil', gap: S * 0.005, aspect: 0.66 });
  p.word('02', S * 0.95, S * 0.79, S * 0.17, { align: 'right', fill: PAPER, mode: 'wire', width: Math.max(1, S / 420) });
  cropMarks(p, S * 0.035, S * 0.035, S * 0.93, S * 0.93, S * 0.035, { fill: PAPER, width: Math.max(1, S / 320) });
  if (p.ctx && !o.low) {
    telemetryTicks(p.ctx, S * 0.06, S * 0.915, S * 0.36, S * 0.012, {
      count: 14, majorEvery: 7, progress: clamp(0.45 + 0.55 * beatPulse, 0, 1), color: PAPER, accent: ACID, alpha: 0.5, low: Boolean(o.low),
    });
  }
  p.micro('NULL//PULSE  TR.02  155 BPM  C#m -> Dm  01:45.3', S * 0.06, S * 0.955, { size: S * 0.018, fill: PAPER, alpha: 0.85 });
  p.micro('NEURO / GLITCH DRUM & BASS  ·  OVERLOAD', S * 0.975, S * 0.5, { size: S * 0.016, fill: PAPER, rotate: PI / 2, alpha: 0.7 });
}

/** Library full-bleed backdrop for TR.02. */
function backdrop(p, W, H, t = 0, o = {}) {
  const bass = safeNum(o.bass, 0);
  const beat = safeNum(o.beat, 0);
  const motion = !o.reducedMotion;
  const lw = Math.max(1, W / 960);

  p.rect(0, 0, W, H, { fill: INK });
  if (p.ctx) {
    atmosphericWash(p.ctx, { l: 0, t: 0, w: W, h: H }, {
      colors: [ACID, '#1D4ED8', INK],
      alpha: 0.14 + 0.04 * bass,
      angle: PI * 0.12,
      reducedMotion: !motion,
    });
    perspectiveGrid(p.ctx, { l: 0, t: 0, w: W, h: H }, {
      cols: 14,
      rows: 10,
      horizon: 0.42,
      color: PAPER,
      accent: ACID,
      alpha: 0.12,
      scroll: motion ? beat * 0.22 : 0,
      reducedMotion: !motion,
      low: Boolean(o.low),
    });
  }

  // Slanted acid overload band on the right-lower shoulder
  const sy = H * 0.58;
  const sh = H * 0.11 * (1 + 0.08 * bass);
  p.poly([[W * 0.38, sy + sh * 0.3], [W * 1.02, sy - sh * 0.15], [W * 1.02, sy + sh], [W * 0.36, sy + sh * 1.35]], {
    fill: ACID, alpha: 0.18 + 0.06 * bass,
  });

  drawNeuralMesh(p, W * 0.46, H * 0.14, W * 0.46, H * 0.64, 6, 5, {
    k: 1,
    seed: 53,
    fg: PAPER,
    accent: ACID,
    fireRatio: 0.28,
    lineAlpha: 0.2,
    fireAlpha: 0.42,
    baseWidth: lw * 1.1,
    bass,
  });

  // Large ghosted Vectorheart silhouette on the focal axis
  const hx = W * 0.69;
  const hy = H * 0.48;
  const pt = vectorHeart(p, hx, hy, Math.min(W, H) * 0.26 * (1 + bass * 0.03), {
    segs: 28, drawn: 28, width: lw * 2.2, fill: PAPER, nodes: false, gap: 0.22, alpha: 0.32,
  });
  const [dx, dy] = pt(0);
  if (p.ctx) {
    phaseGate(p.ctx, dx, dy, Math.min(W, H) * 0.09, {
      sides: 6, progress: 1, rot: motion ? t * 0.22 : 0, color: ACID, accent: PAPER, alpha: 0.34, reducedMotion: !motion,
    });
    harmonicOscilloscope(p.ctx, W * 0.08, sy + sh * 0.6, W * 0.92, sy + sh * 0.25, {
      t: motion ? t : 0, phase: beat * 0.6, amp: sh * 0.22 * (1 + bass), cycles: 5, harmonics: 3, color: ACID, alpha: 0.34, width: lw * 1.4, reducedMotion: !motion, low: Boolean(o.low),
    });
  }
  p.micro('SYNAPTIC ERROR // OVERLOAD TELEMETRY', W * 0.94, H * 0.88, { size: Math.max(9, H * 0.013), fill: PAPER, align: 'right', alpha: 0.48 });
}

/**
 * Result poster figure for TR.02 — preserves exact `SYNAPSE nn/28` and `SYNAPSE 00/28` contracts.
 */
function result(p, W, H, t, o, [bg, fg, acc], rank, k, settle) {
  const segs = 28;
  const sync = o.practice ? 0.5 : clamp(safeNum(o.syncRate, 0), 0, 1);
  const drawn = Math.max(rank === 'F' ? 0 : 3, Math.round(segs * sync));
  const broken = rank === 'F' || rank === 'P';
  const strokeAcc = safeAccent(acc, bg, fg, 3);
  const lw = Math.max(1, W / 540);

  if (rank === 'A') {
    const sy = H * 0.36;
    const sh = H * 0.12;
    p.poly([[-W * 0.05, sy + sh * 0.3], [W * 1.05 * k, sy], [W * 1.05 * k, sy + sh], [-W * 0.05, sy + sh * 1.25]], { fill: acc });
    p.group({ clip: [0, sy - 2, W, sh * 1.4] }, q => q.dots(W * 0.5, sy - 2, W * 0.5, sh * 1.4, { cell: W * 0.02, fill: INK, from: 1, alpha: 0.45 }));
  }
  if (rank === 'B') p.dots(0, H * 0.3, W * 0.55, H * 0.3, { cell: W * 0.02, fill: INK, from: 3, alpha: 0.4 });

  // Neural mesh over upper field (5 x 5)
  const nodes = [];
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 5; i++) {
      nodes.push([
        W * (0.1 + 0.2 * i + (h01(i, j, 41) - 0.5) * 0.1),
        H * (0.08 + 0.12 * j + (h01(i, j, 42) - 0.5) * 0.06),
      ]);
    }
  }
  nodes.forEach(([x, y], n) => {
    const near = nodes
      .map((b, m) => [Math.hypot(b[0] - x, b[1] - y), m])
      .filter(([, m]) => m !== n)
      .sort((a, b) => a[0] - b[0])
      .slice(0, 2);
    for (const [, m] of near) {
      if (h01(n, m, 7) > k) continue;
      const [bx, by] = nodes[m];
      if (broken && h01(n, m, 9) < 0.45) {
        p.line(x, y, lerp(x, bx, 0.33), lerp(y, by, 0.33) + lw * 3, { stroke: fg, width: lw, alpha: 0.3 });
        continue;
      }
      p.line(x, y, bx, by, { stroke: fg, width: lw, alpha: rank === 'S' ? 0.42 : 0.28 });
    }
    const lit = h01(n, 5) < sync;
    const r = lw * 2.5;
    p.rect(x - r, y - r, r * 2, r * 2, { fill: lit && rank !== 'S' ? acc : fg, alpha: lit ? 1 : 0.55 });
    if (lit && bg === PAPER) p.rect(x - r, y - r, r * 2, r * 2, { stroke: INK, width: lw });
  });

  // Vectorheart progress
  const hx = W * 0.6;
  const hy = H * 0.33;
  const hs = W * 0.3;
  const width = Math.max(2, W * (rank === 'S' ? 0.016 : rank === 'B' || rank === 'C' ? 0.006 : 0.011));
  const shown = settle ? drawn : drawn * k;

  if (!broken) {
    const pt = vectorHeart(p, hx, hy, hs, { segs, drawn: shown, width, fill: fg, nodes: rank !== 'C', gap: rank === 'C' ? 0.45 : 0.2 });
    const [dx, dy] = pt(0);
    const sq = W * 0.034;
    if (p.ctx) {
      safeBloomRing(p.ctx, dx, dy, sq * 1.4, {
        color: fg, accent: strokeAcc, bg, alpha: 0.28 * k, maxAlpha: 0.34, rings: 1, reducedMotion: true,
      });
    }
    p.rect(dx - sq / 2, dy - sq / 2, sq, sq, { fill: rank === 'S' ? INK : acc });
    if (bg === PAPER) p.rect(dx - sq / 2, dy - sq / 2, sq, sq, { stroke: INK, width: lw * 1.5 });
    if (drawn < segs) {
      const [ex, ey] = pt(drawn / segs);
      p.rect(ex - sq * 0.3, ey - sq * 0.3, sq * 0.6, sq * 0.6, { stroke: fg, width: lw });
    }
  } else {
    const pt = vectorHeart(p, hx, hy, hs, { segs, drawn: 0 });
    for (let i = 0; i < segs; i++) {
      const fall = (h01(i, 13) * 0.5 + (i % 4 === 1 ? 0.5 : 0)) * H * 0.16 * (settle ? 1 : k);
      const slip = (h01(i, 14) - 0.5) * W * 0.03;
      const [x0, y0] = pt((i + 0.1) / segs);
      const [x1, y1] = pt((i + 0.9) / segs);
      p.line(x0 + slip, y0 + fall, x1 + slip, y1 + fall + (h01(i, 15) - 0.5) * W * 0.02, {
        stroke: i % 4 === 1 ? strokeAcc : fg, width, alpha: 0.85,
      });
    }
  }

  p.micro(`SYNAPSE ${String(o.practice ? 0 : drawn).padStart(2, '0')}/${segs}`, hx + hs * 0.95, hy + hs * 0.95, {
    size: Math.max(8, H * 0.014), fill: fg, align: 'right', alpha: boundedAlpha(0.84 + unitHash(drawn, 1) * 0.02, 0.9),
  });
}

export const ART = { album, backdrop, result };
