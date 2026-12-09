// TRACK 04 — ZERO DIVISION : album cover, library backdrop and result posters ("VECTORHEART MATHEMATICAL FRACTURE").
//
// Painted with the shared pen API (src/render/pen.js) + Layer 2 creative-lib helpers so the same
// module renders live on canvas, in poster tools, and to SVG.
// Swiss palette: Ink ground (#09090B), Paper rules (#FFFFFF), Electric Blue (#2F5BFF).
//
//   album     5-level quadtree spiral into the remainder cell + fractured ÷ across the vertical
//             fault seam + Vectorheart orbital glass arcs, prismatic fracture facets & harmonic trace
//   backdrop  per-beat recursive division (½, ¼, ⅛, 1/16) with perspective depth + wire ÷ phase gate
//   result    ÷ reassembled proportional to SYNC RATE (S = D F A G) inside a Vectorheart phase halo;
//             F scatters into DIV/0 over a fractured grid; Practice renders crisp wire outline only.

import { INK, PAPER, clamp, hash } from '../../render/motifs.js';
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
  prismaticShards,
  telemetryTicks,
  phaseGate,
} from '../../render/creative-lib.js';
import { MANIFEST } from './manifest.js';

const BLUE = MANIFEST.theme.accent;
const PI = Math.PI;
const TAU = PI * 2;
const h01 = (...x) => Math.abs(hash(...x));

/** Quadtree spiral cells into one corner: [x0, y0, x1, y1] per level, deepest last. */
function spiral(x, y, w, h, depth, seed = 0) {
  const order = [[1, 1], [0, 1], [0, 0], [1, 0]];
  let c = [x, y, x + w, y + h];
  const out = [c];
  for (let i = 0; i < depth; i++) {
    const [x0, y0, x1, y1] = c, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, [qx, qy] = order[(seed + i) % 4];
    c = [qx ? mx : x0, qy ? my : y0, qx ? x1 : mx, qy ? y1 : my];
    out.push(c);
  }
  return out;
}

function cuts(p, cells, { stroke = PAPER, width = 1, alpha = 0.4, upto = Infinity, slip = 0 } = {}) {
  for (let i = 0; i < Math.min(cells.length - 1, upto); i++) {
    const [x0, y0, x1, y1] = cells[i], mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const a = boundedAlpha(alpha * (1 - i * 0.09), 0.72);
    const w = Math.max(1, width * (1 - i * 0.12));
    p.line(x0, my + slip, x1, my + slip, { stroke, width: w, alpha: a });
    p.line(mx + slip, y0, mx + slip, y1, { stroke, width: w, alpha: a });
  }
}

/**
 * The ÷: `parts` pieces of four in the order of S (D upper point, F left bar, A right bar,
 * G lower point). `open` parts the two halves of the bar, `slip` drops the right half.
 */
function divide(p, cx, cy, size, { fill = PAPER, dot = BLUE, parts = 4, open = 0, slip = 0, wire = false, width = 1, scatter = 0, seed = 0 } = {}) {
  const bh = size * 0.13, r = size * 0.11, dy = size * 0.36, half = size / 2;
  const sc = i => scatter ? [(h01(seed, i, 1) - 0.5) * size * scatter, (h01(seed, i, 2) - 0.3) * size * scatter] : [0, 0];
  const o = c => (wire ? { stroke: c, width } : { fill: c });
  if (parts >= 1) { const [x, y] = sc(0); p.disc(cx + x, cy - dy + y, r, o(dot)); }
  if (parts >= 2) { const [x, y] = sc(1); p.rect(cx - half - open + x, cy - bh / 2 + y, half, bh, o(fill)); }
  if (parts >= 3) { const [x, y] = sc(2); p.rect(cx + open + x, cy - bh / 2 + slip + y, half, bh, o(fill)); }
  if (parts >= 4) { const [x, y] = sc(3); p.disc(cx + x, cy + dy + y, r, o(dot)); }
}

function cropMarks(p, x, y, w, h, len, { fill = PAPER, width = 1 } = {}) {
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    p.rect(cx, cy, sx * len, sy * width, { fill }); p.rect(cx, cy, sx * width, sy * len, { fill });
  }
}

/** Pen-compatible Vectorheart prismatic fracture facet (works identically in CanvasPen and SvgPen). */
function shardFacet(p, x, y, ang, len, wid, o = {}) {
  const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
  p.poly([
    [x + ux * len, y + uy * len],
    [x + nx * wid, y + ny * wid],
    [x - ux * len * 0.52, y - uy * len * 0.52],
    [x - nx * wid, y - ny * wid],
  ], o);
}

/** Pen-compatible fractured oscilloscope waveform trace across a divisor line. */
function penHarmonicTrace(p, x0, y0, x1, y1, { amp = 8, freq = 3, phase = 0, stroke = BLUE, width = 1.5, alpha = 0.72, steps = 28 } = {}) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const env = Math.sin(u * PI);
    const disp = (Math.sin(u * TAU * freq + phase) + 0.45 * Math.sin(u * TAU * freq * 2 - phase * 0.7)) * amp * env;
    pts.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + disp]);
  }
  p.poly(pts, { stroke, width, alpha: boundedAlpha(alpha, 0.8), close: false });
}

/** Square cover. o: live preview state ({ bass, beat, reducedMotion, low }). */
function album(p, S, t = 1e9, o = {}) {
  const sizeS = Math.max(1, safeNum(S, 640));
  const reduced = Boolean(o.reducedMotion || o.reduced);
  const low = Boolean(o.low);
  const settled = t > 1e8;
  const k = settled || reduced ? 1 : V.expoOut(clamp(safeNum(t, 1) / 1.1, 0, 1));
  const bass = reduced ? 0 : clamp(safeNum(o.bass, 0), 0, 1.5);
  const beat = safeNum(o.beat, 0);
  const lw = Math.max(1, sizeS / 520);
  const pal = resolvePalette({ accent: BLUE }, MANIFEST.theme);

  p.rect(0, 0, sizeS, sizeS, { fill: pal.bg });

  // Subtle Vectorheart atmospheric wash on live canvas without obscuring Swiss grid geometry
  if (p.ctx && !low) {
    atmosphericWash(p.ctx, { l: 0, t: 0, w: sizeS, h: sizeS }, {
      color: BLUE,
      secondary: PAPER,
      alpha: 0.10 * k,
      angle: -PI / 5,
      bands: 3,
      shift: settled || reduced ? 0 : beat * 0.25,
      reducedMotion: reduced,
      low,
    });
  }

  // Swiss 12-column hairline grid
  for (let i = 1; i < 12; i++) p.rect(sizeS * i / 12, 0, 1, sizeS, { fill: PAPER, alpha: 0.05 });

  // Recursive quadtree spiral into the remainder cell
  const cells = spiral(sizeS * 0.04, sizeS * 0.04, sizeS * 0.92, sizeS * 0.92, 5, 0);
  if (k > 0.35) {
    for (const [idx, a] of [[3, 0.11], [4, 0.24]]) {
      const c = cells[idx];
      p.rect(c[0], c[1], c[2] - c[0], c[3] - c[1], { fill: BLUE, alpha: boundedAlpha(a * k, 0.26) });
    }
  }
  cuts(p, cells, { width: lw * 2, alpha: 0.54, upto: Math.ceil(5 * k) });

  // Deepest cell = the remainder
  const d = cells.at(-1);
  if (k >= 1) p.rect(d[0], d[1], d[2] - d[0], d[3] - d[1], { fill: BLUE });

  // Vectorheart orbital glass refraction arcs & prismatic fracture shards split across the central fault
  const cx = sizeS * 0.5, cy = sizeS * 0.5;
  const slip = sizeS * 0.028 * k;
  const ringR = sizeS * 0.36 * (1 + bass * 0.025) * k;

  p.group({ clip: [0, 0, sizeS / 2, sizeS], translate: [0, -slip] }, q => {
    q.arc(cx, cy, ringR, PI * 0.56, PI * 1.44, { stroke: BLUE, width: lw * 2.2, alpha: 0.52 * k });
    q.arc(cx, cy, ringR * 1.14, PI * 0.62, PI * 1.38, { stroke: PAPER, width: lw * 1.1, dash: [lw * 4, lw * 5], alpha: 0.32 * k });
  });
  p.group({ clip: [sizeS / 2, 0, sizeS / 2, sizeS] }, q => {
    q.arc(cx, cy, ringR, -PI * 0.44, PI * 0.44, { stroke: BLUE, width: lw * 2.2, alpha: 0.52 * k });
    q.arc(cx, cy, ringR * 1.14, -PI * 0.38, PI * 0.38, { stroke: PAPER, width: lw * 1.1, dash: [lw * 4, lw * 5], alpha: 0.32 * k });
  });

  // Faceted mathematical fracture shards orbiting the ÷ poles
  for (let i = 0; i < 6; i++) {
    const ang = -PI * 0.38 + i * (PI / 3) + (unitHash(4, i, 1) - 0.5) * 0.22;
    const dist = ringR * (1.06 + unitHash(4, i, 2) * 0.14);
    const px = cx + Math.cos(ang) * dist;
    const py = cy + Math.sin(ang) * dist + (px < cx ? -slip * 0.6 : 0);
    shardFacet(p, px, py, ang, sizeS * (0.022 + unitHash(4, i, 3) * 0.016) * k, sizeS * 0.008, {
      stroke: i % 2 === 0 ? BLUE : PAPER,
      width: lw * 1.25,
      alpha: boundedAlpha((i % 2 === 0 ? 0.62 : 0.38) * k, 0.65),
    });
  }

  // Fractured ÷ along the vertical fault seam
  const size = sizeS * 0.5 * (1 + bass * 0.03);
  p.group({ clip: [0, 0, sizeS / 2, sizeS], translate: [0, -slip] }, q => divide(q, cx, cy, size, { fill: PAPER }));
  p.group({ clip: [sizeS / 2, 0, sizeS / 2, sizeS] }, q => divide(q, cx, cy, size, { fill: PAPER }));

  // Harmonic division trace threading along the divisor seam
  if (!low) {
    penHarmonicTrace(p, sizeS * 0.14, cy, sizeS * 0.86, cy, {
      amp: sizeS * (0.016 + bass * 0.014) * k,
      freq: 3.5,
      phase: settled || reduced ? 0.4 : beat * 0.8,
      stroke: BLUE,
      width: lw * 1.6,
      alpha: 0.55 * k,
    });
  }

  // Vertical fault line + 7/8 (3+2+2) and 5/8 (3+2) fracture meter ticks
  p.rect(sizeS / 2 - lw / 2, 0, lw, sizeS, { fill: PAPER, alpha: 0.72 });
  const ticks = [0, 3, 5, 7, 10, 12];
  for (let i = 0; i < ticks.length; i++) {
    const ty = sizeS * (0.14 + (ticks[i] / 12) * 0.72);
    const major = i === 0 || i === 3;
    const len = sizeS * (major ? 0.028 : 0.015);
    p.rect(sizeS / 2 - len, ty, len * 2, major ? lw * 1.8 : lw, { fill: major ? BLUE : PAPER, alpha: major ? 0.95 : 0.52 });
  }

  // Swiss editorial lettering
  const size1 = sizeS * 0.12;
  p.word('ZERO', sizeS * 0.06, sizeS * 0.055, size1, { fill: PAPER, aspect: 0.66 });
  p.word('DIVISION', sizeS * 0.06, sizeS * 0.055 + size1 + sizeS * 0.018, size1 * 0.78, { fill: PAPER, mode: 'stencil', gap: sizeS * 0.005, aspect: 0.66 });
  p.word('04', sizeS * 0.95, sizeS * 0.78, sizeS * 0.17, { align: 'right', fill: PAPER, mode: 'wire', width: Math.max(1, sizeS / 420) });
  cropMarks(p, sizeS * 0.035, sizeS * 0.035, sizeS * 0.93, sizeS * 0.93, sizeS * 0.035, { fill: PAPER, width: Math.max(1, sizeS / 320) });
  p.micro('NULL//PULSE  TR.04  180 BPM  Dm · D DORIAN  02:02.7', sizeS * 0.06, sizeS * 0.955, { size: sizeS * 0.018, fill: PAPER, alpha: 0.85 });
  p.micro('GLITCH HARDCORE / ARTCORE  ·  4/4 7/8 5/8', sizeS * 0.975, sizeS * 0.5, { size: sizeS * 0.016, fill: PAPER, rotate: PI / 2, alpha: 0.7, align: 'center' });
  p.micro('R = S ÷ 0  ·  7/8 ∥ 5/8', d[2] + sizeS * 0.012, d[3] - sizeS * 0.004, { size: sizeS * 0.015, fill: PAPER, alpha: 0.84 });
}

/** Library backdrop: one division per beat into a corner, reset each bar. o: { beat, live, bass, enter, reducedMotion, low } */
function backdrop(p, W, H, t, o = {}) {
  const beat = safeNum(o.beat, 0);
  const live = clamp(safeNum(o.live, 0), 0, 1);
  const bass = clamp(safeNum(o.bass, 0), 0, 1.5);
  const reduced = Boolean(o.reducedMotion || o.reduced);
  const low = Boolean(o.low);
  const k = reduced ? 1 : V.expoOut(clamp(safeNum(o.enter, 1e9) / 0.8, 0, 1));

  p.rect(0, 0, W, H, { fill: INK });

  if (p.ctx) {
    atmosphericWash(p.ctx, { l: 0, t: 0, w: W, h: H }, {
      color: BLUE,
      secondary: PAPER,
      alpha: (0.06 + 0.04 * live) * k,
      angle: -PI / 7,
      bands: 2,
      shift: reduced ? 0 : beat * 0.15,
      reducedMotion: reduced,
      low,
    });
    if (!low) {
      perspectiveGrid(p.ctx, { l: 0, t: 0, w: W, h: H }, {
        vanishX: W * 0.78,
        horizonY: H * 0.42,
        cols: 8,
        rows: 6,
        color: PAPER,
        accent: BLUE,
        alpha: (0.08 + 0.05 * live) * k,
        scroll: reduced ? 0 : (beat % 4) / 4,
        reducedMotion: reduced,
        low,
      });
    }
  }

  for (let i = 1; i < 8; i++) p.rect(W * i / 8, 0, 1, H, { fill: PAPER, alpha: 0.035 });

  const bar = Math.floor(beat / 4), depth = 1 + Math.floor(beat) % 4, phase = beat - Math.floor(beat);
  const cells = spiral(0, 0, W, H, 5, bar % 4);
  cuts(p, cells, { width: 1.5, alpha: (0.1 + 0.08 * live) * k, upto: 5 });

  // Active beat cut growing from its centre
  const c = cells[depth - 1], [x0, y0, x1, y1] = c, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const g = (reduced ? 1 : V.expoOut(clamp(phase / 0.25, 0, 1))) * k;
  p.line(mx - (mx - x0) * g, my, mx + (x1 - mx) * g, my, { stroke: PAPER, width: 1.5, alpha: boundedAlpha(0.18 + 0.2 * live, 0.38) });
  p.line(mx, my - (my - y0) * g, mx, my + (y1 - my) * g, { stroke: PAPER, width: 1.5, alpha: boundedAlpha(0.18 + 0.2 * live, 0.38) });

  const d = cells[depth];
  const cellFade = reduced ? 0.65 : fadeEnvelope(phase, 1, { attack: 0.06, release: 0.8 });
  p.rect(d[0] + 2, d[1] + 2, Math.max(0, d[2] - d[0] - 4), Math.max(0, d[3] - d[1] - 4), {
    fill: BLUE,
    alpha: boundedAlpha((0.12 + 0.14 * live) * cellFade * k, 0.26),
  });

  // Large wire ÷ on the right framed by Vectorheart orbital arcs & phase calibration gate
  const size = Math.min(W, H) * 0.42;
  const dx = W * 0.78, dy = H * 0.42;
  if (p.ctx && !low) {
    phaseGate(p.ctx, dx, dy, size * 0.62 * (1 + (reduced ? 0 : bass * 0.03)), {
      sides: 8,
      progress: k,
      rot: reduced ? 0 : (bar % 8) * (PI / 8),
      color: PAPER,
      accent: BLUE,
      alpha: boundedAlpha((0.14 + 0.1 * live) * k, 0.26),
      reducedMotion: reduced,
    });
    harmonicOscilloscope(p.ctx, W * 0.06, H * 0.78, W * 0.94, H * 0.78, {
      t: reduced ? 0 : beat * 0.35,
      amp: 6 + bass * 8 * live,
      freq: 3,
      glass: true,
      color: PAPER,
      accent: BLUE,
      alpha: boundedAlpha((0.12 + 0.14 * live) * k, 0.28),
      reducedMotion: reduced,
      low,
    });
  }
  divide(p, dx, dy, size, { fill: PAPER, dot: BLUE, wire: true, width: 1.5, parts: 4 });
  p.arc(dx, dy, size * 0.56, -PI * 0.85, PI * 0.15, { stroke: BLUE, width: 1.25, alpha: boundedAlpha((0.24 + 0.16 * live) * k, 0.4) });
}

/** Result poster composition (upper field of the 4:5 print). */
function result(p, W, H, t, o, [bg, fg, acc], rank, k, settle) {
  const practice = rank === 'P';
  const sync = practice ? 0 : clamp(safeNum(o.syncRate, 0), 0, 1);
  const lw = Math.max(1, W / 540);
  const grow = settle ? 1 : k;
  const accentSafe = safeAccent(acc, bg, fg, 3);

  // The grid: S resolves cleanly to one frame; lower ranks stay subdivided deeper
  const depth = { S: 0, A: 1, B: 2, C: 3, F: 5, P: 2 }[rank] ?? 3;
  const gx = W * 0.06, gy = H * 0.06, gw = W * 0.88, gh = H * 0.5;
  if (rank === 'S') {
    p.rect(gx, gy, gw, gh, { stroke: fg, width: lw * 2, alpha: 0.85 });
  } else {
    p.rect(gx, gy, gw, gh, { stroke: fg, width: lw, alpha: 0.35 });
    const cells = spiral(gx, gy, gw, gh, depth, rank.charCodeAt(0));
    cuts(p, cells, { stroke: fg, width: lw * 1.5, alpha: 0.4, upto: Math.ceil(depth * grow), slip: rank === 'F' ? lw * 4 : 0 });
  }

  // The ÷ reassembled as far as the run stayed in sync
  const parts = rank === 'S' ? 4 : practice ? 4 : rank === 'F' ? 4 : clamp(Math.round(4 * sync), 1, 4);
  const size = W * 0.46, cx = W * 0.5, cy = gy + gh * 0.52;
  const dot = rank === 'S' ? fg : accentSafe;

  // Vectorheart orbital phase ring framing the reassembly
  const haloR = size * 0.62 * grow;
  if (practice) {
    p.arc(cx, cy, haloR, 0, TAU, { stroke: fg, width: lw, dash: [lw * 4, lw * 5], alpha: 0.42 });
    divide(p, cx, cy, size, { fill: fg, dot: fg, wire: true, width: lw * 1.5 });
  } else if (rank === 'F') {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * TAU + unitHash(9, i, 1) * 0.4;
      const r = haloR * (0.75 + unitHash(9, i, 2) * 0.32);
      shardFacet(p, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, ang, W * 0.032 * grow, W * 0.011, {
        stroke: i % 2 ? accentSafe : fg,
        width: lw * 1.2,
        alpha: 0.65 * grow,
      });
    }
    divide(p, cx, cy, size, { fill: fg, dot: accentSafe, scatter: 0.7 * grow, seed: 11 });
    const ts = W * 0.16;
    p.word('DIV/0', cx, gy + gh - ts - W * 0.03, ts, { fill: fg, mode: 'stencil', gap: W * 0.006, aspect: 0.66, align: 'center' });
  } else {
    const shown = settle ? parts : Math.max(1, Math.ceil(parts * grow));
    // Outer Vectorheart orbital arc proportional to completed S parts
    const arcSpan = (shown / 4) * TAU;
    if (rank === 'S') {
      p.arc(cx, cy, haloR, 0, TAU, { stroke: fg, width: lw * 2, alpha: 0.65 * grow });
      p.arc(cx, cy, haloR * 1.1, -PI * 0.85, PI * 0.35, { stroke: fg, width: lw, dash: [lw * 3, lw * 4], alpha: 0.4 * grow });
    } else {
      const slipArc = rank === 'A' ? lw * 5 : rank === 'B' ? W * 0.02 : 0;
      p.arc(cx - slipArc * 0.4, cy, haloR, -PI * 0.5, -PI * 0.5 + arcSpan, { stroke: accentSafe, width: lw * 1.8, alpha: 0.72 * grow });
    }
    if (p.ctx) {
      phaseGate(p.ctx, cx, cy, haloR * 0.88, {
        sides: 4,
        progress: shown / 4,
        rot: PI / 4,
        color: fg,
        accent: accentSafe,
        alpha: boundedAlpha(0.32 * grow, 0.4),
        reducedMotion: settle,
      });
    }

    divide(p, cx, cy, size, {
      fill: fg,
      dot,
      parts: shown,
      open: rank === 'B' ? W * 0.03 : 0,
      slip: rank === 'A' ? W * 0.012 : 0,
    });
    // Missing pieces rendered as crisp outlines where they belong
    for (let i = shown; i < 4; i++) {
      const bh = size * 0.13, r = size * 0.11, dy = size * 0.36, half = size / 2;
      if (i === 0) p.disc(cx, cy - dy, r, { stroke: fg, width: lw, alpha: 0.5 });
      if (i === 1) p.rect(cx - half, cy - bh / 2, half, bh, { stroke: fg, width: lw, alpha: 0.5 });
      if (i === 2) p.rect(cx, cy - bh / 2, half, bh, { stroke: fg, width: lw, alpha: 0.5 });
      if (i === 3) p.disc(cx, cy + dy, r, { stroke: fg, width: lw, alpha: 0.5 });
    }
  }

  // 4-part precision S telemetry ticks + D F A G labels
  const names = ['D', 'F', 'A', 'G'], ms = Math.max(8, H * 0.014);
  if (p.ctx) {
    telemetryTicks(p.ctx, gx + 4, gy + gh + ms * 0.7, W * 0.24, 6, {
      count: 4,
      majorEvery: 1,
      activeIndex: practice || rank === 'F' ? -1 : parts - 1,
      progress: practice || rank === 'F' ? 0 : parts / 4,
      color: fg,
      accent: accentSafe,
      alpha: 0.65,
    });
  }
  names.forEach((n, i) => {
    const active = i < parts && !practice && rank !== 'F';
    p.micro(n, cx - size * 0.3 + i * size * 0.2, cy + size * 0.58, { size: ms * 1.2, fill: fg, align: 'center', alpha: active ? 0.92 : 0.3 });
  });
  p.micro(
    rank === 'F' ? 'x ÷ 0  —  UNDEFINED' : `S ${practice ? 0 : parts}/4  ·  ${rank === 'S' ? 'REASSEMBLED' : 'REMAINDER ' + (4 - parts)}`,
    gx + gw,
    gy + gh + ms * 1.6,
    { size: ms, fill: fg, align: 'right', alpha: 0.84 },
  );
}

export const ART = { album, backdrop, result };
export { divide as divisionSign, spiral };
