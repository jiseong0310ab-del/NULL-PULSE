// RE:SYNC V2 note, warp-tear, and kinetic NP GRID judgement renderer (Art Direction IV — SIGNAL + ECHO).
//
// Shape-first readability (never color-only, never collides with the hot-pink hazard stripe grammar):
//   PULSE        Circular precision reticle · stepped calibration ticks · closing ring · phrase hairline
//   FLOW         Sharp rotated double-diamond prism (◇) · velocity/tangent-aligned chevrons · kinetic tail
//   TRACE / HOLD Twin-rail signal conduit · tactile lock-on halo · tether aura · crisp active progress ring ·
//                aligned triangular playhead (▶) · gliding pace cursor · radial sustain arc (HOLD)
//   WARP / TEAR  Velocity-tapered spatial cleave blade · precision warp telegraph · landing ring
//   JUDGEMENT    NP GRID kinetic rating word + resolution ring + EARLY/LATE micro readout
import { toPx } from '../chart/geometry.js';
import { radius, WINDOWS } from '../engine/rhythm/timing.js';
import * as M from './motifs.js';
import * as T from './lettering.js';
import * as V from './motion.js';
import { contrast } from './theme.js';

const { TAU, clamp, ease, hash } = M;
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const pitchLabel = m => (Number.isFinite(m) ? NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1) : '');
const safeNum = (v, fb = 0) => (Number.isFinite(v) ? v : fb);

function shape(c, x, y, r, diamond = false) {
  const rad = Math.max(0.5, safeNum(r, 1));
  c.beginPath();
  if (!diamond) c.arc(x, y, rad, 0, TAU);
  else {
    c.moveTo(x, y - rad);
    c.lineTo(x + rad, y);
    c.lineTo(x, y + rad);
    c.lineTo(x - rad, y);
    c.closePath();
  }
}

function drawChevron(c, x, y, ang, size) {
  const cx = Math.cos(ang), sy = Math.sin(ang);
  const nx = -sy, ny = cx;
  c.beginPath();
  c.moveTo(x - cx * size + nx * size * 0.85, y - sy * size + ny * size * 0.85);
  c.lineTo(x + cx * size * 0.5, y + sy * size * 0.5);
  c.lineTo(x - cx * size - nx * size * 0.85, y - sy * size - ny * size * 0.85);
  c.stroke();
}

/**
 * Compute normalized velocity/tangent vector `{ ux, uy, ang }` for a FLOW note
 * from adjacent notes in the musical phrase (or explicit angle / player heading fallback).
 */
export function computeFlowTangent(n, orderedNotes, rect, player = null) {
  if (Number.isFinite(n?.angle)) {
    return { ux: Math.cos(n.angle), uy: Math.sin(n.angle), ang: n.angle };
  }
  const [nx, ny] = toPx(rect, safeNum(n?.x, 0.5), safeNum(n?.y, 0.5));
  let idx = orderedNotes.findIndex(item => item === n || (item?.id != null && item.id === n?.id));
  if (idx < 0) idx = orderedNotes.findIndex(item => Math.abs((item?.at ?? 0) - (n?.at ?? 0)) < 1e-6);

  let prev = null;
  let next = null;
  if (idx >= 0) {
    for (let i = idx - 1; i >= 0; i--) {
      const cand = orderedNotes[i];
      if (!cand || n.at - cand.at > 1.6) break;
      if (cand.type === 'flow' || !prev) prev = cand;
      if (cand.type === 'flow') break;
    }
    for (let i = idx + 1; i < orderedNotes.length; i++) {
      const cand = orderedNotes[i];
      if (!cand || cand.at - n.at > 1.6) break;
      if (cand.type === 'flow' || !next) next = cand;
      if (cand.type === 'flow') break;
    }
  }

  let vx = 0, vy = 0;
  if (prev) {
    const [px, py] = toPx(rect, safeNum(prev.x, 0.5), safeNum(prev.y, 0.5));
    const dx = nx - px, dy = ny - py, d = Math.hypot(dx, dy);
    if (d > 4) { vx += (dx / d) * 0.45; vy += (dy / d) * 0.45; }
  }
  if (next) {
    const [qx, qy] = toPx(rect, safeNum(next.x, 0.5), safeNum(next.y, 0.5));
    const dx = qx - nx, dy = qy - ny, d = Math.hypot(dx, dy);
    if (d > 4) { vx += (dx / d) * 0.55; vy += (dy / d) * 0.55; }
  }
  let mag = Math.hypot(vx, vy);
  if (mag < 1e-3 && player && Number.isFinite(player.x) && Number.isFinite(player.y)) {
    const dx = nx - player.x, dy = ny - player.y, d = Math.hypot(dx, dy);
    if (d > 10) { vx = dx / d; vy = dy / d; mag = 1; }
  }
  if (mag < 1e-3) {
    const cx = rect.l + rect.w / 2, cy = rect.t + rect.h / 2;
    const dx = cx - nx, dy = cy - ny, d = Math.hypot(dx, dy);
    if (d > 10) { vx = dx / d; vy = dy / d; mag = 1; }
    else { vx = 0; vy = -1; mag = 1; }
  }
  const ux = vx / mag, uy = vy / mag;
  return { ux, uy, ang: Math.atan2(uy, ux) };
}

/**
 * Render sleek velocity-tapered kinetic tail + tangent-aligned directional chevrons for FLOW notes.
 * Keeps the exact hit center `(x, y)` unobstructed for crisp aim readability.
 */
function drawFlowDirectionGrammar(c, x, y, r, n, tangent, t, st, fg, bg, accStroke) {
  const { ux, uy, ang } = tangent;
  const nx = -uy, ny = ux;
  const prog = clamp(safeNum(n.progress, 1), 0, 1);
  const dt = Math.abs(t - n.at);
  const ready = dt <= WINDOWS.flow[3];
  const low = Boolean(st.low);
  const motion = Boolean(st.motion);

  // 1) Sleek kinetic tail behind the FLOW diamond (-ux, -uy)
  const tailLen = (low ? 15 : 22 + 16 * prog) * (ready ? 1.15 : 0.88);
  const halfW = r * 0.44;
  const baseX = x - ux * (r * 0.45), baseY = y - uy * (r * 0.45);
  const tipX = x - ux * (r + tailLen), tipY = y - uy * (r + tailLen);

  c.save();
  // Ground halo behind tail for effortless legibility over busy backdrops
  c.beginPath();
  c.moveTo(baseX + nx * halfW, baseY + ny * halfW);
  c.lineTo(tipX, tipY);
  c.lineTo(baseX - nx * halfW, baseY - ny * halfW);
  c.closePath();
  c.fillStyle = bg;
  c.globalAlpha = ready ? 0.56 : 0.36;
  c.fill();

  c.fillStyle = ready ? accStroke : fg;
  c.globalAlpha = ready ? 0.34 : 0.16 + 0.14 * prog;
  c.fill();

  // Central kinetic spine + flanking slipstream hairlines
  c.strokeStyle = ready ? accStroke : fg;
  c.lineWidth = ready ? 1.6 : 1.15;
  c.globalAlpha = ready ? 0.78 : 0.38 + 0.25 * prog;
  c.beginPath();
  c.moveTo(x - ux * (r * 0.7), y - uy * (r * 0.7));
  c.lineTo(tipX, tipY);
  c.stroke();

  if (!low) {
    const flankLen = tailLen * 0.68;
    c.lineWidth = 1;
    c.globalAlpha = ready ? 0.52 : 0.26;
    c.beginPath();
    for (const sgn of [-1, 1]) {
      const fx0 = baseX + nx * (r * 0.68 * sgn), fy0 = baseY + ny * (r * 0.68 * sgn);
      c.moveTo(fx0, fy0);
      c.lineTo(fx0 - ux * flankLen, fy0 - uy * flankLen);
    }
    c.stroke();
  }

  // 2) Tangent-aligned directional chevrons ahead of the diamond (+ux, +uy)
  const glide = motion && ready ? ((t * 2.8) % 1) * 3.2 : 0;
  const chevCount = low ? 1 : 2;
  for (let i = 0; i < chevCount; i++) {
    const dist = r + 6.5 + i * 6.5 + glide * (1 - i * 0.3);
    const cx = x + ux * dist, cy = y + uy * dist;
    const sz = i === 0 ? 4.8 : 3.6;
    const alpha = (i === 0 ? 0.92 : 0.56) * (ready ? 1 : 0.52 + 0.35 * prog);
    c.strokeStyle = bg;
    c.lineWidth = 3.6;
    c.globalAlpha = alpha * 0.72;
    drawChevron(c, cx, cy, ang, sz);
    c.strokeStyle = ready || i === 0 ? accStroke : fg;
    c.lineWidth = i === 0 ? 1.85 : 1.35;
    c.globalAlpha = alpha;
    drawChevron(c, cx, cy, ang, sz);
  }
  c.restore();
}

/**
 * Draw tapered spatial cleave polygon between `(x0, y0)` and `(x1, y1)`.
 * Used for both warp-tear motion FX and precision warp telegraphs (zero strobing).
 */
function drawTaperedCleave(c, x0, y0, x1, y1, {
  width = 6,
  fg = '#FFFFFF',
  bg = '#09090B',
  accent = '#FF1E56',
  alpha = 0.72,
  low = false,
} = {}) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  if (len < 6 || alpha <= 0.004) return;
  const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const w = Math.max(1.5, safeNum(width, 6));
  // Flare reaches peak around 72% along velocity vector, then cleaves cleanly to tip
  const mx = x0 + dx * 0.72, my = y0 + dy * 0.72;

  c.save();
  // Ground halo contour for high contrast
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(mx + nx * w, my + ny * w);
  c.lineTo(x1, y1);
  c.lineTo(mx - nx * w, my - ny * w);
  c.closePath();
  c.strokeStyle = bg;
  c.lineWidth = 3.2;
  c.globalAlpha = alpha * 0.55;
  c.stroke();

  // Translucent tapered cleave body
  c.fillStyle = fg;
  c.globalAlpha = alpha * 0.36;
  c.fill();

  // Crisp centerline filament
  c.strokeStyle = fg;
  c.lineWidth = Math.max(1, w * 0.32);
  c.globalAlpha = alpha * 0.9;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();

  // Offset tapered accent cleave edge
  if (!low) {
    c.strokeStyle = accent;
    c.lineWidth = Math.max(1, w * 0.22);
    c.globalAlpha = alpha * 0.82;
    c.beginPath();
    c.moveTo(x0 + nx * 1.5, y0 + ny * 1.5);
    c.lineTo(mx + nx * (w * 0.85), my + ny * (w * 0.85));
    c.lineTo(x1, y1);
    c.stroke();
  }
  c.restore();
}

/**
 * Tactile lock-on halo + tether aura used by HOLD anchors, TRACE heads, and active pace beads.
 */
function drawLockOnHalo(c, x, y, r, {
  active = false,
  progress = 1,
  t = 0,
  motion = true,
  low = false,
  fg = '#FFFFFF',
  bg = '#09090B',
  accent = '#FF1E56',
} = {}) {
  const lockGap = active ? 3.5 : 8 - 4.5 * clamp(progress, 0, 1);
  const collarR = r + lockGap;
  const rot = motion && !active ? ((t * 0.6) % TAU) : 0;

  c.save();
  // Soft bounded tether aura (kept well below solid hazard fill opacity)
  if (active && !low) {
    c.globalAlpha = 0.14;
    c.fillStyle = accent;
    c.beginPath();
    c.arc(x, y, Math.max(2, r - 1), 0, TAU);
    c.fill();
  }

  // 4 segmented caliper lock arcs with ground halo
  const segSpan = TAU * 0.13;
  for (let i = 0; i < 4; i++) {
    const a0 = rot + i * (TAU / 4) - segSpan / 2 + Math.PI / 4;
    const a1 = a0 + segSpan;
    c.beginPath();
    c.arc(x, y, collarR, a0, a1);
    c.strokeStyle = bg;
    c.lineWidth = 4;
    c.globalAlpha = active ? 0.82 : 0.56;
    c.stroke();

    c.strokeStyle = active ? accent : fg;
    c.lineWidth = active ? 2 : 1.4;
    c.globalAlpha = active ? 0.94 : 0.45 + 0.4 * progress;
    c.stroke();
  }
  c.restore();
}

/** Draw subtle tether link between active player core and locked trace/hold anchor. */
function drawTetherLink(c, player, tx, ty, fg, bg, accStroke) {
  if (!player || !Number.isFinite(player.x) || !Number.isFinite(player.y)) return;
  const dx = tx - player.x, dy = ty - player.y, dist = Math.hypot(dx, dy);
  if (dist <= 5 || dist > 420) return;
  c.save();
  c.strokeStyle = bg;
  c.lineWidth = 3.5;
  c.globalAlpha = 0.55;
  c.beginPath();
  c.moveTo(player.x, player.y);
  c.lineTo(tx, ty);
  c.stroke();

  c.strokeStyle = accStroke;
  c.lineWidth = 1.4;
  c.globalAlpha = 0.72;
  c.setLineDash([3, 4]);
  c.beginPath();
  c.moveTo(player.x, player.y);
  c.lineTo(tx, ty);
  c.stroke();
  c.setLineDash([]);
  c.restore();
}

function drawPhraseGuides(c, rect, notes, fg, bg, accStroke, low, motion) {
  if (low || notes.length < 2) return;
  // Subtle spatial phrasing hairlines: PULSE→PULSE within 0.65s, FLOW→FLOW within 1.25s, warp leap telegraphs
  const ordered = [...notes].sort((a, b) => a.at - b.at);
  for (let i = 0; i < ordered.length - 1; i++) {
    const a = ordered[i], b = ordered[i + 1];
    if (a.type.startsWith('trace') || b.type.startsWith('trace')) continue;
    const dt = b.at - a.at;
    const flowPair = a.type === 'flow' && b.type === 'flow' && dt > 0 && dt <= 1.25;
    const pulsePair = a.type === 'pulse' && b.type === 'pulse' && dt > 0 && dt <= 0.68;
    const leadIntoFlow = a.type === 'pulse' && b.type === 'flow' && dt > 0 && dt <= 1.05;
    const isWarpLeap = (a.type === 'pulse' || b.type === 'pulse') && dt > 0 && dt <= 0.85 && (Boolean(b.warp || b.tear || b.phase) || false);
    if (!flowPair && !pulsePair && !leadIntoFlow && !isWarpLeap) continue;
    const [x0, y0] = toPx(rect, safeNum(a.x, 0.5), safeNum(a.y, 0.5));
    const [x1, y1] = toPx(rect, safeNum(b.x, 0.5), safeNum(b.y, 0.5));
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 24) continue;
    const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
    const pad = 18;
    const sx = x0 + ux * pad, sy = y0 + uy * pad, ex = x1 - ux * pad, ey = y1 - uy * pad;
    c.save();
    if (flowPair || leadIntoFlow) {
      // Flowing ribbon guide with mid-segment chevron
      c.strokeStyle = bg; c.lineWidth = 4; c.globalAlpha = 0.55;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
      c.strokeStyle = flowPair ? accStroke : fg; c.lineWidth = 1.5; c.globalAlpha = flowPair ? 0.55 : 0.34;
      c.setLineDash(flowPair ? [] : [4, 5]);
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
      c.setLineDash([]);
      c.lineWidth = 1.5; c.globalAlpha = flowPair ? 0.72 : 0.45;
      drawChevron(c, (sx + ex) / 2, (sy + ey) / 2, Math.atan2(uy, ux), 4.5);
    } else if (len >= 96 || b.warp || b.tear || b.phase) {
      // Tapered spatial cleave precision telegraph for long warp jumps (calm, non-strobing)
      drawTaperedCleave(c, sx, sy, ex, ey, {
        width: motion ? 4.2 : 2.6,
        fg,
        bg,
        accent: accStroke,
        alpha: 0.38,
        low,
      });
    } else {
      c.strokeStyle = fg; c.lineWidth = 1; c.globalAlpha = 0.22;
      c.setLineDash([2, 5]);
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  }
}

function drawTraceGroup(c, rect, t, s, st, g, fg, bg, acc, accStroke) {
  const pts = g.map(n => toPx(rect, safeNum(n.x, 0.5), safeNum(n.y, 0.5)));
  const sustain = Boolean(g.at(-1).sustain);
  const active = s.trace?.group === g[0].group;
  const head = g[0], end = g.at(-1).at;

  if (sustain) {
    // Stationary HOLD TRACE: tactile lock-on halo + tether aura + crisp radial progress ring
    const [hx, hy] = pts[0];
    const u = clamp((t - head.at) / Math.max(1e-3, end - head.at), 0, 1);
    const holdR = 25;
    c.save();

    // Tactile lock-on collar & bounded tether aura
    drawLockOnHalo(c, hx, hy, holdR + 2, {
      active,
      progress: active ? 1 - u : clamp(head.progress ?? 0.8, 0, 1),
      t,
      motion: Boolean(st.motion),
      low: Boolean(st.low),
      fg,
      bg,
      accent: accStroke,
    });
    if (active) drawTetherLink(c, s.player, hx, hy, fg, bg, accStroke);

    // Ground halo
    c.globalAlpha = 0.82; c.strokeStyle = bg; c.lineWidth = 9;
    c.beginPath(); c.arc(hx, hy, holdR, 0, TAU); c.stroke();

    // Base guide ring + cardinal calibration ticks
    c.globalAlpha = active ? 0.32 : 0.45; c.strokeStyle = fg; c.lineWidth = 2;
    c.beginPath(); c.arc(hx, hy, holdR, 0, TAU); c.stroke();
    if (!st.low) {
      c.globalAlpha = active ? 0.65 : 0.42;
      c.lineWidth = 1.25;
      c.beginPath();
      for (let q = 0; q < 4; q++) {
        const a = -Math.PI / 2 + q * (Math.PI / 2);
        c.moveTo(hx + Math.cos(a) * (holdR - 3), hy + Math.sin(a) * (holdR - 3));
        c.lineTo(hx + Math.cos(a) * (holdR + 3), hy + Math.sin(a) * (holdR + 3));
      }
      c.stroke();
    }

    // Crisp active progress / remaining sustain arc + live leading pip
    const arcEnd = -Math.PI / 2 + TAU * Math.max(0.015, active ? 1 - u : 1);
    c.globalAlpha = 1; c.strokeStyle = active ? accStroke : fg; c.lineWidth = active ? 4 : 2.6;
    c.beginPath();
    c.arc(hx, hy, holdR, -Math.PI / 2, arcEnd);
    c.stroke();

    if (active) {
      const tipX = hx + Math.cos(arcEnd) * holdR, tipY = hy + Math.sin(arcEnd) * holdR;
      shape(c, tipX, tipY, 3.6);
      c.fillStyle = fg;
      c.fill();
    }

    // Gentle non-strobing expansion wave while actively sustaining (disabled under reducedMotion)
    if (active && st.motion && !st.low) {
      const p = (t * 2.1) % 1;
      c.globalAlpha = (1 - p) * 0.38; c.strokeStyle = accStroke; c.lineWidth = 1.4;
      c.beginPath(); c.arc(hx, hy, holdR + p * 12, 0, TAU); c.stroke();
    }
    M.micro(c, active ? 'HOLDING' : 'HOLD', hx, hy + holdR + 13, { size: 8, align: 'center', color: active ? accStroke : fg, weight: 800, alpha: 0.92 });
    c.restore();
    return;
  }

  // Moving TRACE polyline conduit
  c.save();
  // Ground halo
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = bg; c.lineWidth = 15; c.globalAlpha = 0.88; c.stroke();
  // Outer architectural channel
  c.strokeStyle = fg; c.lineWidth = 7; c.globalAlpha = active ? 0.24 : 0.16; c.stroke();
  // Center precision rail
  c.strokeStyle = fg; c.lineWidth = 2; c.globalAlpha = active ? 0.8 : 0.56; c.stroke();

  // Illuminated accent progress fill behind current musical time while active
  if (active && t >= head.at) {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < g.length; i++) {
      if (t >= g[i].at) {
        c.lineTo(pts[i][0], pts[i][1]);
      } else {
        const u = clamp((t - g[i - 1].at) / Math.max(1e-3, g[i].at - g[i - 1].at), 0, 1);
        c.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u);
        break;
      }
    }
    c.strokeStyle = accStroke; c.lineWidth = 4; c.globalAlpha = 0.95; c.stroke();
  }

  // Directional chevrons along segments so travel direction reads at a glance
  if (!st.low) {
    c.strokeStyle = active ? accStroke : fg;
    c.lineWidth = 1.5;
    c.globalAlpha = active ? 0.78 : 0.45;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 36) continue;
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const steps = len > 110 ? [0.35, 0.68] : [0.5];
      for (const f of steps) drawChevron(c, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, ang, 4.5);
    }
  }

  // Gliding on-beat pace bead + tactile lock-on halo + crisp group progress ring while actively tracing
  if (active) {
    let px, py;
    for (let i = 1; i < g.length; i++) {
      if (t >= g[i - 1].at && t <= g[i].at) {
        const u = (t - g[i - 1].at) / Math.max(1e-3, g[i].at - g[i - 1].at);
        [px, py] = toPx(rect, g[i - 1].x + (g[i].x - g[i - 1].x) * u, g[i - 1].y + (g[i].y - g[i - 1].y) * u);
        break;
      }
    }
    if (px === undefined && t > end && pts.length) [px, py] = pts.at(-1);
    if (px !== undefined) {
      const groupProg = clamp((t - head.at) / Math.max(1e-3, end - head.at), 0, 1);
      drawTetherLink(c, s.player, px, py, fg, bg, accStroke);
      drawLockOnHalo(c, px, py, 13, {
        active: true,
        progress: groupProg,
        t,
        motion: Boolean(st.motion),
        low: Boolean(st.low),
        fg,
        bg,
        accent: accStroke,
      });

      // Crisp radial active progress ring on the pace bead
      c.globalAlpha = 0.85;
      shape(c, px, py, 11); c.fillStyle = bg; c.fill();
      c.strokeStyle = fg; c.lineWidth = 1.25; c.globalAlpha = 0.35; c.stroke();

      c.globalAlpha = 0.98;
      c.strokeStyle = accStroke;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(px, py, 11, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.03, groupProg));
      c.stroke();

      shape(c, px, py, 4.2); c.fillStyle = fg; c.fill();
    }
  }
  c.restore();
}

/**
 * Render tapered warp tear geometry (velocity-tapered spatial cleave + landing ring).
 * Honors `reducedMotion` (`!st.motion`) cleanly with calm non-strobing precision vector only.
 */
export function drawWarpTear(c, p, t, st, fg, accStroke, bg = M.INK) {
  const age = t - (p?.warpAt ?? -Infinity);
  const motion = Boolean(st?.motion);
  const dur = motion ? 0.24 : 0.16;
  if (!p || age < 0 || age >= dur || p.warpFromX == null || p.warpFromY == null) return;
  const x0 = p.warpFromX, y0 = p.warpFromY, x1 = p.x, y1 = p.y;
  if (![x0, y0, x1, y1].every(Number.isFinite)) return;
  const u = clamp(age / dur, 0, 1), fade = 1 - ease(u);
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);

  c.save();
  if (!motion) {
    // Reduced-motion calm mode: no expanding shockwave, no flicker; single calm precision vector + landing ring
    c.globalAlpha = 0.30 * fade;
    c.strokeStyle = accStroke;
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(x1, y1, 16, 0, TAU);
    c.stroke();
    if (len >= 6) {
      drawTaperedCleave(c, x0, y0, x1, y1, {
        width: 2.5,
        fg,
        bg,
        accent: accStroke,
        alpha: 0.32 * fade,
        low: true,
      });
    }
    c.restore();
    return;
  }

  // Smooth landing precision ring (bounded alpha, zero strobe)
  const shockR = 12 + V.expoOut(u) * 26;
  c.globalAlpha = 0.64 * fade;
  c.strokeStyle = accStroke;
  c.lineWidth = Math.max(1, 2.4 * fade);
  c.beginPath();
  c.arc(x1, y1, shockR, 0, TAU);
  c.stroke();

  if (len >= 6) {
    const ux = dx / len, uy = dy / len;
    const ang = Math.atan2(uy, ux);

    // Origin fading ghost reticle
    c.globalAlpha = 0.44 * fade;
    c.strokeStyle = fg;
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(x0, y0, 10 * (1 - u * 0.4), 0, TAU);
    c.stroke();

    // Velocity-tapered spatial cleave blade from origin toward landing core
    const cleaveHalf = (4.8 + Math.min(4.5, len * 0.018)) * fade;
    drawTaperedCleave(
      c,
      x0 + ux * 8,
      y0 + uy * 8,
      x1 - ux * 10,
      y1 - uy * 10,
      {
        width: cleaveHalf,
        fg,
        bg,
        accent: accStroke,
        alpha: 0.78 * fade,
        low: Boolean(st.low),
      },
    );

    if (!st.low) {
      // Tapered directional wake chevrons along trajectory
      for (const f of [0.34, 0.66]) {
        const cx = x0 + dx * f, cy = y0 + dy * f;
        c.globalAlpha = 0.52 * f * fade;
        c.strokeStyle = f > 0.5 ? accStroke : fg;
        c.lineWidth = 1.5;
        drawChevron(c, cx, cy, ang, 4.5);
      }
    }
  }
  c.restore();
}

// Keep the feedback arc anchored to the hit, rotating it inward rather than moving
// the apparent hit position. Try the original sweep first; corners may need a shorter sweep.
function clearanceArc(rect, x, y, r, lineWidth) {
  const pad = lineWidth / 2 + 1;
  const directions = [-0.5, -0.25, -0.75, 0.5, 0.25, 0.75, 0, 1];
  for (const half of [0.28 * Math.PI, 0.20 * Math.PI]) {
    for (const direction of directions) {
      const a = direction * Math.PI - half, b = direction * Math.PI + half;
      // Endpoints and cardinal extrema give exact arc bounds.
      const angles = [a, b];
      for (let k = -3; k <= 3; k++) {
        const angle = k * Math.PI / 2;
        if (angle > a && angle < b) angles.push(angle);
      }
      if (angles.every(angle => {
        const px = x + Math.cos(angle) * r, py = y + Math.sin(angle) * r;
        return px >= rect.l + pad && px <= rect.r - pad && py >= rect.t + pad && py <= rect.b - pad;
      })) return [a, b];
    }
  }
  return null; // on a degenerate field, the ordinary resolution ring remains
}

function drawResolved(c, rect, t, s, st, fg, bg, accStroke) {
  const dur = 0.36;
  const p = s.player;
  const labels = [];
  for (const { n, event, t: when } of (s.resolved ?? []).slice(-4)) {
    const age = t - when;
    if (age < 0 || age >= dur) continue;
    const [x, y] = toPx(rect, safeNum(n.x, 0.5), safeNum(n.y, 0.5));
    const u = age / dur, fade = 1 - ease(clamp((u - 0.35) / 0.65, 0, 1));
    const rating = event.rating;
    const diamond = n.type === 'flow';
    const isPerfect = rating === 'PERFECT';
    const isMiss = rating === 'MISS' || rating === 'BAD';

    // 1) Crisp geometric resolution ring at the note position
    c.save();
    if (isMiss) {
      const spread = st.motion ? 6 + u * 12 : 8;
      c.globalAlpha = 0.72 * fade;
      c.strokeStyle = fg; c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x - spread - 4, y - 3); c.lineTo(x - spread + 4, y + 3);
      c.moveTo(x + spread - 4, y + 3); c.lineTo(x + spread + 4, y - 3);
      c.stroke();
    } else {
      const expand = st.motion ? V.expoOut(u) * (isPerfect ? 26 : 18) : 14;
      const baseR = n.type === 'trace-point' ? 10 : 15;
      c.globalAlpha = (isPerfect ? 0.92 : 0.68) * fade;
      c.strokeStyle = isPerfect ? accStroke : fg;
      c.lineWidth = isPerfect ? 2.2 : 1.5;
      if (rating === 'GOOD') c.setLineDash([3, 4]);
      shape(c, x, y, baseR + expand, diamond); c.stroke();
      c.setLineDash([]);
      if (isPerfect && !st.low) {
        const br = baseR + 4 + expand * 0.65;
        M.brackets(c, x - br, y - br, br * 2, br * 2, 5, { color: fg, width: 1.4, alpha: 0.75 * fade });
      }
      // Mobile finger-clearance confirmation arc outside thumb contact radius
      if (!st.low && (isPerfect || rating === 'GREAT')) {
        const clearR = baseR + 22 + (st.motion ? expand * 0.45 : 6);
        c.globalAlpha = (isPerfect ? 0.66 : 0.44) * fade;
        c.strokeStyle = isPerfect ? accStroke : fg;
        c.lineWidth = isPerfect ? 1.8 : 1.25;
        const arc = clearanceArc(rect, x, y, clearR, c.lineWidth);
        if (arc) {
          c.beginPath();
          c.arc(x, y, clearR, ...arc);
          c.stroke();
        }
      }
    }
    c.restore();

    // 2) Kinetic NP GRID judgement word (elevated above fingertip; flips below if player core overlaps above)
    const size = isPerfect ? 13 : isMiss ? 10 : 11.5;
    const rise = st.motion ? V.expoOut(u) * (isMiss ? -6 : 11) : 4;
    const w = T.measure(rating, size, { aspect: 0.74 });
    const above = y - 34 - size - rise, below = y + 28 + rise;
    const minY = rect.t + 8, maxY = rect.b - size - 18;
    // Leave room for the animated glyph/shadow and the timing tag as well as the word.
    const halfW = Math.max(w / 2 + 12, 25);
    const tx = clamp(x, rect.l + halfW, rect.r - halfW);
    const playerAbove = p && Math.abs(p.x - x) < w / 2 + 24 && p.y < y && p.y > above - 22;
    const preferBelow = above < minY || playerAbove;
    const preferred = preferBelow ? below : above;
    // A shared lane step accommodates different rating sizes and their timing tags.
    const lane = 48;
    const candidates = preferBelow
      ? [below, above, below + lane, above - lane, below + 2 * lane, above - 2 * lane, below + 3 * lane, above - 3 * lane]
      : [above, below, above - lane, below + lane, above - 2 * lane, below + 2 * lane, above - 3 * lane, below + 3 * lane];
    const bounds = yy => ({ l: tx - halfW, r: tx + halfW, t: yy - 7, b: yy + size + 15 });
    const overlaps = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
    const ty = candidates.find(yy => yy >= minY && yy <= maxY &&
      !labels.some(box => overlaps(bounds(yy), box))) ?? clamp(preferred, minY, maxY);
    labels.push(bounds(ty));

    // Subtle ground halo behind kinetic type
    c.save();
    c.globalAlpha = 0.78 * fade;
    c.fillStyle = bg;
    c.fillRect(tx - w / 2 - 4, ty - 2, w + 8, size + 4);
    c.restore();

    if (isPerfect) {
      const pop = st.motion && age < 0.08 ? 1 - age / 0.08 : 0;
      const part = pop ? (gi, pi) => ({ dx: (hash(gi, pi) - 0.5) * 14 * pop, dy: (hash(pi, gi) - 0.5) * 10 * pop }) : null;
      if (!st.low) T.draw(c, rating, tx + 2, ty + 1.5, { size, aspect: 0.74, align: 'center', color: accStroke, alpha: 0.82 * fade, part });
      T.draw(c, rating, tx, ty, { size, aspect: 0.74, align: 'center', color: fg, alpha: fade, part });
    } else if (rating === 'GREAT') {
      T.draw(c, rating, tx, ty, { size, aspect: 0.74, align: 'center', color: fg, mode: 'stencil', gap: 1.5, alpha: 0.92 * fade });
    } else if (rating === 'GOOD') {
      T.draw(c, rating, tx, ty, { size, aspect: 0.74, align: 'center', color: fg, mode: 'wire', lineWidth: 1.2, alpha: 0.85 * fade });
    } else {
      const drop = st.motion ? u * 8 : 0;
      T.draw(c, rating, tx, ty + drop, { size, aspect: 0.74, align: 'center', color: rating === 'BAD' ? accStroke : fg, mode: 'wire', lineWidth: 1.1, alpha: 0.75 * fade });
    }

    // Precision timing micro-tag (EARLY / LATE NNms) on non-low mode
    if (!st.low && event.errorMs != null && Math.abs(event.errorMs) >= 1) {
      const isEarly = event.errorMs < 0;
      const ms = Math.round(Math.abs(event.errorMs));
      const tag = isEarly ? `‹ E${ms}` : `L${ms} ›`;
      M.micro(c, tag, tx, ty + size + 8, {
        size: 7.5, align: 'center', color: isPerfect ? accStroke : fg, alpha: 0.82 * fade, weight: 800,
      });
    }
  }
}

const noteIndexCache = new WeakMap();

// Full chart arrays are stable for a session; visible() reuses a mutable frame array.
function getNoteIndex(allNotes, cacheable) {
  if (!Array.isArray(allNotes)) return { ordered: [], byGroup: new Map() };
  const cached = cacheable ? noteIndexCache.get(allNotes) : null;
  if (cached && cached.len === allNotes.length) return cached;
  const ordered = [...allNotes].sort((a, b) => a.at - b.at);
  const byGroup = new Map();
  for (const n of ordered) {
    if (!n?.group) continue;
    let list = byGroup.get(n.group);
    if (!list) { list = []; byGroup.set(n.group, list); }
    list.push(n);
  }
  const entry = { len: allNotes.length, ordered, byGroup };
  if (cacheable) noteIndexCache.set(allNotes, entry);
  return entry;
}

export function drawResyncNotes(c, rect, t, s, st) {
  const notes = s.notes ?? [];
  const chartNotes = s.track?.rhythm;
  const hasChart = Array.isArray(chartNotes) && chartNotes.length > 0 && chartNotes !== notes;
  const { ordered: orderedFlowNotes, byGroup } = getNoteIndex(hasChart ? chartNotes : notes, hasChart);
  const fg = st.scheme.fg, bg = st.scheme.bg;
  const acc = st.accent ?? M.SIGNAL;
  const accStroke = contrast(acc, bg) < 3 ? fg : acc;
  const low = Boolean(st.low);
  const motion = Boolean(st.motion);

  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // 1) Phrase connectors & warp cleave telegraphs (behind notes & trace conduits)
  drawPhraseGuides(c, rect, notes, fg, bg, accStroke, low, motion);

  // 2) Active or upcoming TRACE / HOLD conduits (supports multiple visible trace groups cleanly)
  const traceGroups = new Set();
  if (s.trace?.group) traceGroups.add(s.trace.group);
  for (const n of notes) if (n.type === 'trace' && n.group) traceGroups.add(n.group);
  const activeGroup = s.trace?.group ?? notes.find(n => n.type === 'trace')?.group;
  for (const groupId of traceGroups) {
    const g = byGroup.get(groupId);
    if (g && g.length >= 2) drawTraceGroup(c, rect, t, s, st, g, fg, bg, acc, accStroke);
  }

  // 3) Individual note reticles (oldest/soonest painted last so imminent note sits on top)
  const beatHold = motion ? Math.floor(st.d?.beatFloat ?? 0) * Math.PI / 8 : 0;
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i];
    if (n.type === 'trace-point' && n.group !== activeGroup) continue;
    const [x, y] = toPx(rect, safeNum(n.x, 0.5), safeNum(n.y, 0.5));
    const hitR = radius(n.type, rect);
    const r = n.type === 'trace-point' ? 9.5 : n.type === 'flow' ? 15.5 : Math.min(22, hitR * 0.56);
    const dt = Math.abs(t - n.at);
    const win = WINDOWS[n.type] ?? WINDOWS.pulse;
    const ready = dt <= win[3];
    const inPerfect = dt <= win[0];
    const diamond = n.type === 'flow';

    // FLOW kinetic tail & tangent-aligned directional chevrons (behind diamond reticle)
    if (n.type === 'flow') {
      const tangent = computeFlowTangent(n, orderedFlowNotes, rect, s.player);
      drawFlowDirectionGrammar(c, x, y, r, n, tangent, t, st, fg, bg, accStroke);
    }

    // Tactile lock-on halo on approaching TRACE head (before trace group becomes active)
    if (n.type === 'trace' && n.group !== s.trace?.group) {
      drawLockOnHalo(c, x, y, r + 4, {
        active: false,
        progress: clamp(safeNum(n.progress, 0.5), 0, 1),
        t,
        motion,
        low,
        fg,
        bg,
        accent: accStroke,
      });
    }

    // Ground halo for effortless legibility over busy ECHO art
    c.globalAlpha = ready ? 0.92 : 0.65;
    shape(c, x, y, r + 3.5, diamond);
    c.fillStyle = bg;
    c.fill();

    // Main note body & rim
    c.globalAlpha = ready ? 1 : 0.56 + 0.36 * clamp(safeNum(n.progress, 0), 0, 1);
    shape(c, x, y, r, diamond);
    c.fillStyle = bg;
    c.fill();
    c.strokeStyle = inPerfect ? accStroke : fg;
    c.lineWidth = inPerfect ? 3 : 2.3;
    c.stroke();

    // Inner double-frame for FLOW diamond so it is unmistakable from circular PULSE
    if (diamond) {
      shape(c, x, y, r * 0.62, true);
      c.strokeStyle = ready ? accStroke : fg;
      c.lineWidth = 1.2;
      c.globalAlpha = ready ? 0.9 : 0.45;
      c.stroke();
    }

    // Cadence / warp / phase / tear emphasis brackets & tapered spatial cleave wing ticks
    const isWarpAccent = Boolean(n.warp || n.tear || n.phase);
    const isCadence = !low && n.type !== 'trace-point' && (Boolean(n.cadence) || (n.intensity ?? 1) >= 1.08 || isWarpAccent);
    if (isCadence) {
      const br = r + (ready ? 8.5 : 6.5);
      M.brackets(c, x - br, y - br, br * 2, br * 2, 5.5, {
        color: ready ? accStroke : fg,
        width: ready ? 1.8 : 1.2,
        alpha: ready ? 0.92 : 0.42 + 0.35 * clamp(safeNum(n.progress, 0), 0, 1),
      });
      if (isWarpAccent) {
        const wing = r + (motion && ready ? 13 : 10);
        c.save();
        c.globalAlpha = ready ? 0.78 : 0.44;
        c.strokeStyle = accStroke;
        c.lineWidth = 1.6;
        drawChevron(c, x + wing, y, 0, 4);
        drawChevron(c, x - wing, y, Math.PI, 4);
        c.restore();
      }
    }

    // Stepped cardinal calibration ticks around PULSE notes
    if (n.type === 'pulse' && !low) {
      c.save();
      c.translate(x, y);
      c.rotate(beatHold);
      c.strokeStyle = ready ? accStroke : fg;
      c.lineWidth = 1.5;
      c.globalAlpha = ready ? 0.95 : 0.48;
      c.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2;
        c.moveTo(Math.cos(a) * (r + 2), Math.sin(a) * (r + 2));
        c.lineTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6));
      }
      c.stroke();
      c.restore();
    }

    // Closing approach ring (PULSE / FLOW / TRACE head)
    if (n.type !== 'trace-point') {
      const approachR = r + Math.max(0, 1 - clamp(safeNum(n.progress, 0), 0, 1)) * 28;
      c.globalAlpha = ready ? 0.95 : 0.42 + 0.5 * clamp(safeNum(n.progress, 0), 0, 1);
      shape(c, x, y, approachR, diamond);
      c.strokeStyle = inPerfect ? accStroke : fg;
      c.lineWidth = inPerfect ? 2 : 1.35;
      c.stroke();
      // Subtle dashed touch-acceptance zone when ready
      if (ready && n.type !== 'flow') {
        shape(c, x, y, hitR);
        c.globalAlpha = 0.28;
        c.strokeStyle = accStroke;
        c.lineWidth = 1;
        c.setLineDash([3, 4]);
        c.stroke();
        c.setLineDash([]);
      }
    }

    // Exact hit-center glyph: oriented playhead triangle for TRACE head, crisp core dot/diamond otherwise
    c.globalAlpha = 1;
    if (n.type === 'trace') {
      const grp = byGroup.get(n.group) ?? [];
      let ang = 0;
      if (grp.length >= 2 && !grp.at(-1).sustain) {
        const [nx, ny] = toPx(rect, safeNum(grp[1].x, 0.5), safeNum(grp[1].y, 0.5));
        if (Math.hypot(nx - x, ny - y) > 2) ang = Math.atan2(ny - y, nx - x);
      }
      c.save();
      c.translate(x, y);
      c.rotate(ang);
      c.beginPath();
      c.moveTo(-4.5, -5.5); c.lineTo(6.5, 0); c.lineTo(-4.5, 5.5); c.closePath();
      c.fillStyle = ready ? accStroke : fg;
      c.fill();
      c.restore();
    } else {
      shape(c, x, y, n.type === 'trace-point' ? 3.2 : 4.2, diamond);
      c.fillStyle = inPerfect ? accStroke : fg;
      c.fill();
    }

    // Subtle pitch micro-tag linking sight to musical melody (non-low, PULSE/TRACE head only)
    if (!low && n.midi && (n.type === 'pulse' || n.type === 'trace')) {
      const lbl = pitchLabel(n.midi);
      if (lbl) M.micro(c, lbl, x - r - 3, y - r + 2, { size: 7, align: 'right', color: isCadence && ready ? accStroke : fg, alpha: ready ? 0.78 : 0.4, weight: 700 });
    }
  }

  // 4) Warp vector tear & landing ring
  drawWarpTear(c, s.player, t, st, fg, accStroke, bg);

  // 5) Kinetic NP GRID judgement typography & hit rings
  drawResolved(c, rect, t, s, st, fg, bg, accStroke);

  c.restore();
}
