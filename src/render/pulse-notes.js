// PULSE NOTES — Art Direction III.
//
//   SYNC NODE     a segmented square frame contracts onto the node and locks shut on the onset;
//                 it turns a step on every beat, so the count is readable without numbers
//   PHASE BREAK   a cutting vector: the crossing arrow draws itself across the beam from the
//                 side the player stands on, while the beam ruptures around the crossing point
//   SIGNAL CHAIN  the path between links assembles module by module; its tip reaches each link
//                 exactly on that link's beat, so the player can follow the tip
//
// Every judged note resolves visibly (lock, snap, scatter, cut) and sets its rating in kinetic
// NP GRID type beside it. Notes use the scheme foreground over a ground-coloured halo, readable on
// ink and paper alike; the track accent is a small detail colour. The lethal hazard pattern
// (accent fill + ink stripes + double contour) is never used here.
import { toPx, CORE } from '../chart/geometry.js';
import { NODE_RADIUS, HOLD_RADIUS, RESOLVE_SEC, WINDOW } from '../engine/pulse-sync.js';
import * as M from './motifs.js';
import * as T from './lettering.js';
import { expoOut } from './motion.js';
import { contrast } from './theme.js';

const { TAU, clamp, ease, hash } = M;
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const noteName = midi => (midi == null ? '' : NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1));

export const FRAME_FROM = 34;     // px the node frame starts outside its lock position
export const CROSS_REACH = 36;    // px from the beam where the PHASE BREAK vector starts / ends
const LOCK = NODE_RADIUS + 3;     // frame half-size at the onset
const SEGMENTS = 3;               // frame segments per side

/**
 * @param ctx  main canvas context
 * @param s    renderer state: notes (PulseSync.visible), resolved (PulseSync.resolved), player, goal
 * @param st   scene state: scheme, motion, low, spb
 */
export function drawPulseNotes(ctx, rect, t, s, st, accent = M.SIGNAL) {
  const notes = s.notes ?? [], resolved = s.resolved ?? [];
  if (!notes.length && !resolved.length && !s.goal) return;
  const accWeak = contrast(accent, st.scheme.bg) < 3;
  const o = {
    ctx, rect, t, fg: st.scheme.fg, bg: st.scheme.bg, accent,
    accText: accWeak ? st.scheme.fg : accent,
    second: s.track?.theme?.second ?? accent,
    motion: st.motion, low: st.low, spb: st.spb, player: s.player,
  };
  ctx.save();
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  if (s.goal) drawGoal(o, s.goal);
  melodyLine(o, notes);
  chainPaths(o, notes, resolved);
  for (const r of resolved) drawResolved(o, r);
  // later notes underneath: the next note to play is always on top
  for (let i = notes.length - 1; i >= 0; i--) (notes[i].type === 'phase' ? drawPhase : drawNode)(o, notes[i]);
  for (const r of resolved.slice(-3)) judgementType(o, r);
  ctx.restore();
}

// ------------------------------------------------------------------ helpers
/** Stroke the current path on a ground-coloured halo. */
function halo(o, width, color = o.fg, alpha = 1, dash = null) {
  const c = o.ctx;
  c.setLineDash(dash ?? []);
  c.globalAlpha = alpha * 0.7; c.strokeStyle = o.bg; c.lineWidth = width + 3; c.stroke();
  c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = width; c.stroke();
  c.setLineDash([]);
}

/** Beats until the onset (≥ 0). */
const beatsLeft = (o, n) => Math.max(0, (n.at - o.t) / o.spb);

/** Rhythmic hold rotation: turns one step at each beat, then holds. */
function beatTurn(o, n, step = Math.PI / 16, max = 4) {
  if (!o.motion) return 0;
  const k = Math.min(max, beatsLeft(o, n)), whole = Math.floor(k), since = 1 - (k - whole);
  return step * (whole + (k > 0 ? 1 - expoOut(since * 6) : 0));
}

function disc(o, x, y, inverted = false) {
  const c = o.ctx, r = NODE_RADIUS;
  c.globalAlpha = 1;
  c.fillStyle = inverted ? o.fg : o.bg; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.beginPath(); c.arc(x, y, r, 0, TAU); halo(o, 1.5);
}

// ------------------------------------------------------------------ SYNC NODE / HOLD NODE / ECHO LINK
/** Square frame of 4×SEGMENTS segments; `lit` of them solid, clockwise from the top-left. */
function frame(o, x, y, half, rot, lit, alpha) {
  const c = o.ctx, n = 4 * SEGMENTS, gap = Math.min(5, half * 0.16);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  c.save(); c.translate(x, y); c.rotate(rot);
  for (let i = 0; i < n; i++) {
    const side = Math.floor(i / SEGMENTS), j = i % SEGMENTS;
    const [ax, ay] = corners[side], [bx, by] = corners[(side + 1) % 4];
    const u0 = j / SEGMENTS, u1 = (j + 1) / SEGMENTS;
    const g0 = j ? gap / 2 : 0, g1 = j < SEGMENTS - 1 ? gap / 2 : 0, len = 2 * half;
    const x0 = (ax + (bx - ax) * u0) * half, y0 = (ay + (by - ay) * u0) * half;
    const x1 = (ax + (bx - ax) * u1) * half, y1 = (ay + (by - ay) * u1) * half;
    const ux = (x1 - x0) / (len / SEGMENTS), uy = (y1 - y0) / (len / SEGMENTS);
    c.beginPath(); c.moveTo(x0 + ux * g0, y0 + uy * g0); c.lineTo(x1 - ux * g1, y1 - uy * g1);
    const on = i < lit;
    halo(o, on ? 2 : 1, o.fg, alpha * (on ? 1 : 0.45));
  }
  c.restore();
}

function drawHoldActive(o, n) {
  const { ctx, rect, fg } = o;
  const [x, y] = toPx(rect, n.x, n.y);
  const remain = clamp(1 - (n.holdProgress ?? 0), 0, 1);
  // luminous soft interior halo inside HOLD_RADIUS
  ctx.save();
  ctx.globalAlpha = 0.22; ctx.fillStyle = o.accent;
  ctx.beginPath(); ctx.arc(x, y, HOLD_RADIUS, 0, TAU); ctx.fill();
  ctx.restore();
  // outer boundary rail (faint full circle)
  ctx.beginPath(); ctx.arc(x, y, HOLD_RADIUS, 0, TAU);
  halo(o, 1, fg, 0.35, [3, 4]);
  // shrinking sustain arc (thick accent glow + crisp fg rail)
  if (remain > 0.005) {
    const start = -Math.PI / 2 + (1 - remain) * TAU, end = -Math.PI / 2 + TAU;
    ctx.beginPath(); ctx.arc(x, y, HOLD_RADIUS - 2, start, end);
    halo(o, 4.5, o.accent, 0.92);
    ctx.beginPath(); ctx.arc(x, y, HOLD_RADIUS + 1.5, start, end);
    halo(o, 1.5, fg, 0.95);
  }
  // centre anchor disc
  disc(o, x, y, false);
  ctx.globalAlpha = 0.9; ctx.fillStyle = o.accent;
  ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y); ctx.closePath(); ctx.fill();
  if (!o.low) {
    const beatsRem = Math.max(0, ((n.endAt ?? o.t) - o.t) / o.spb);
    M.micro(ctx, `HOLD ${beatsRem.toFixed(1)}B`, x, y - HOLD_RADIUS - 7, { size: 7, weight: 800, align: 'center', alpha: 0.95, color: o.accText });
  }
}

function drawNode(o, n) {
  if (n.type === 'hold' && n.holding) { drawHoldActive(o, n); return; }
  const { ctx, rect, t, fg } = o;
  const [x, y] = toPx(rect, n.x, n.y), u = n.progress, appear = clamp(u / 0.15, 0, 1);
  const half = LOCK + FRAME_FROM * (1 - u), first = n.type === 'chain' && !n.previous;
  if (n.type === 'node' || n.type === 'hold' || first) frame(o, x, y, half, beatTurn(o, n), Math.floor(u * 4 * SEGMENTS + 1e-6), appear);
  // HOLD NODE preview ring: clearly marks the wider sustain boundary before entry
  if (n.type === 'hold') {
    ctx.beginPath(); ctx.arc(x, y, HOLD_RADIUS, 0, TAU);
    halo(o, 1.5, fg, 0.72 * appear, [4, 3]);
    ctx.beginPath(); ctx.arc(x, y, HOLD_RADIUS - 3, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(u, 0.08, 1));
    halo(o, 2.5, o.accent, 0.65 * appear);
  }
  // ECHO LINK reflection ring: translucent echo halo around bell-canon chain links
  if (n.type === 'chain' && n.echo) {
    ctx.beginPath(); ctx.arc(x, y, NODE_RADIUS + 5.5, 0, TAU);
    halo(o, 1.25, fg, 0.52 * appear, [2, 3]);
    ctx.globalAlpha = 0.28 * appear; ctx.fillStyle = o.second;
    ctx.beginPath(); ctx.arc(x, y, NODE_RADIUS + 4, 0, TAU); ctx.fill();
  }
  const now = n.late > 0;
  disc(o, x, y, now && Math.floor(t * 30) % 2 === 0);
  // centre mark: crosshair for node, diamond for hold, square for chain
  ctx.globalAlpha = appear;
  ctx.strokeStyle = now ? o.bg : fg; ctx.lineWidth = 1.25;
  ctx.beginPath();
  if (n.type === 'chain') {
    ctx.rect(x - 4.5, y - 4.5, 9, 9);
  } else if (n.type === 'hold') {
    ctx.moveTo(x, y - 5.5); ctx.lineTo(x + 5.5, y); ctx.lineTo(x, y + 5.5); ctx.lineTo(x - 5.5, y); ctx.closePath();
  } else { ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y); ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5); }
  ctx.stroke();
  if (u > 0.72 || now) { ctx.fillStyle = o.accent; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); }
  if (o.low) return;
  // editorial readout: pitch / beats to go (hold: duration, chain: link index or E-index)
  const k = beatsLeft(o, n), count = now ? 'NOW' : k < 0.25 ? '·' : String(Math.ceil(k - 0.25));
  const label = n.type === 'chain'
    ? `${n.echo ? 'E' : 'L'}${String(n.link ?? '').padStart(2, '0')}/${String(n.links ?? '').padStart(2, '0')}`
    : n.type === 'hold'
      ? `${noteName(n.midi)} · HOLD ${n.len ?? 2}B`
      : noteName(n.midi);
  M.micro(o.ctx, label, x - half, y - half - 4, { size: 7, weight: 700, alpha: 0.85 * appear, color: fg });
  M.micro(o.ctx, count, x + half, y - half - 4, { size: 7, weight: 700, align: 'right', alpha: 0.85 * appear, color: k < 1 ? o.accText : fg });
}

/** The melody, made visible: a hairline through the upcoming nodes in playing order. */
function melodyLine(o, notes) {
  const c = o.ctx, list = notes.filter(n => (n.type === 'node' || n.type === 'hold') && !n.holding);
  if (list.length < 2) return;
  c.beginPath();
  list.forEach((n, i) => { const [x, y] = toPx(o.rect, n.x, n.y); i ? c.lineTo(x, y) : c.moveTo(x, y); });
  halo(o, 1, o.fg, 0.28, [1, 4]);
}

// ------------------------------------------------------------------ SIGNAL CHAIN
function chainPaths(o, notes, resolved) {
  const c = o.ctx, byId = new Map();
  for (const r of resolved) byId.set(r.n.id, { n: r.n, done: r.event });
  for (const n of notes) byId.set(n.id, { n });
  for (const n of notes) {
    if (n.type !== 'chain' || !n.previous) continue;
    const prev = byId.get(n.previous);
    if (!prev) continue;
    const [ax, ay] = toPx(o.rect, prev.n.x, prev.n.y), [bx, by] = toPx(o.rect, n.x, n.y);
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    if (len < 1) continue;
    const ux = dx / len, uy = dy / len, r = NODE_RADIUS + 2;
    const span = Math.max(0, len - 2 * r), sx = ax + ux * r, sy = ay + uy * r;
    // ghost route
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + ux * span, sy + uy * span);
    halo(o, 1, o.fg, 0.4 * clamp(n.progress / 0.15, 0, 1), [2, 3]);
    // assembled modules: the tip arrives at this link on its beat
    const f = clamp((o.t - prev.n.at) / Math.max(1e-3, n.at - prev.n.at), 0, 1);
    if (f <= 0) continue;
    // modules of 4 px with 2 px joints, laid from the previous link toward this one
    const tip = o.motion ? span * f : Math.round(span * f / 6) * 6;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + ux * tip, sy + uy * tip);
    halo(o, 3, o.fg, 1, [4, 2]);
    c.globalAlpha = 1; c.fillStyle = o.accent;
    c.fillRect(sx + ux * tip - 2.5, sy + uy * tip - 2.5, 5, 5);
  }
}

// ------------------------------------------------------------------ PHASE BREAK
/** Which side of the beam (±1) the player is on; 0 when unknown. */
function playerSide(o, x, y, a) {
  const p = o.player;
  if (!p) return 0;
  return -(p.x - x) * Math.sin(a) + (p.y - y) * Math.cos(a) < 0 ? -1 : 1;
}

function drawPhase(o, n) {
  const { ctx, rect, fg } = o;
  const [x, y] = toPx(rect, n.x, n.y), a = (n.angle ?? 0) * Math.PI / 180;
  const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, u = n.progress, appear = clamp(u / 0.15, 0, 1);
  const k = beatsLeft(o, n), side = playerSide(o, x, y, a) || 1, both = !o.player;
  // rupture: the beam breaks open around the crossing point (zig-zag across its axis)
  const reach = 18 + 30 * ease(u), amp = 2 + 5 * u, teeth = 7;
  ctx.beginPath();
  for (let i = 0; i <= teeth; i++) {
    const along = -reach + (2 * reach * i) / teeth, off = (i % 2 ? 1 : -1) * amp * (i && i < teeth ? 1 : 0);
    const px = x + ux * along + nx * off, py = y + uy * along + ny * off;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  halo(o, 1.5, fg, appear);
  // cutting vector from the player's side across the beam, drawn as the accent approaches
  const sx = x + nx * side * CROSS_REACH, sy = y + ny * side * CROSS_REACH;
  const ex = x - nx * side * CROSS_REACH, ey = y - ny * side * CROSS_REACH;
  const draw = ease(clamp(u * 1.15, 0, 1)), cx = sx + (ex - sx) * draw, cy = sy + (ey - sy) * draw;
  const w = 3.5, wx = ux * w, wy = uy * w, dirX = -nx * side, dirY = -ny * side;
  ctx.beginPath();
  ctx.moveTo(sx + wx, sy + wy); ctx.lineTo(cx + wx, cy + wy); ctx.lineTo(cx - wx, cy - wy); ctx.lineTo(sx - wx, sy - wy); ctx.closePath();
  ctx.globalAlpha = 0.7 * appear; ctx.fillStyle = o.bg; ctx.fill();
  if (k < 1) { ctx.globalAlpha = appear; ctx.fillStyle = fg; ctx.fill(); }
  halo(o, 1.25, fg, appear);
  // arrow head at the far side
  ctx.beginPath();
  ctx.moveTo(ex - dirX * 9 + ux * 7, ey - dirY * 9 + uy * 7); ctx.lineTo(ex, ey); ctx.lineTo(ex - dirX * 9 - ux * 7, ey - dirY * 9 - uy * 7);
  halo(o, 2, k < 1 ? o.accText : fg, appear * draw);
  if (both) {
    ctx.beginPath();
    ctx.moveTo(sx + dirX * 9 + ux * 7, sy + dirY * 9 + uy * 7); ctx.lineTo(sx, sy); ctx.lineTo(sx + dirX * 9 - ux * 7, sy + dirY * 9 - uy * 7);
    halo(o, 2, fg, appear * draw);
  }
  // three chevrons light up on the last three beats
  for (let i = 0; i < 3; i++) {
    const q = 0.22 + i * 0.2, px = sx + (ex - sx) * q, py = sy + (ey - sy) * q, lit = k <= 3 - i;
    ctx.beginPath();
    ctx.moveTo(px - dirX * 4 + ux * 9, py - dirY * 4 + uy * 9); ctx.lineTo(px + dirX * 2, py + dirY * 2); ctx.lineTo(px - dirX * 4 - ux * 9, py - dirY * 4 - uy * 9);
    halo(o, lit ? 2 : 1, lit && k < 1 ? o.accText : fg, appear * (lit ? 1 : 0.4));
  }
  // where to stand: a dashed core ghost on the near side
  if (!both) {
    const gx = x + nx * side * 24, gy = y + ny * side * 24;
    ctx.beginPath(); ctx.arc(gx, gy, CORE + 4, 0, TAU);
    halo(o, 1, fg, 0.55 * appear, [2, 2]);
  }
  if (o.low) return;
  const lx = x + ux * (reach + 16) + nx * side * 8, ly = y + uy * (reach + 16) + ny * side * 8;
  M.micro(ctx, k < 0.25 ? 'BREAK' : `BREAK ${Math.ceil(k - 0.25)}`, lx, ly + 3, { size: 8, weight: 800, align: 'center', alpha: appear, color: k < 1 ? o.accText : fg });
}

// ------------------------------------------------------------------ resolution
function drawResolved(o, r) {
  const { ctx, rect, t } = o, n = r.n, e = r.event, age = t - r.t;
  if (age < 0) return;
  const k = clamp(age / RESOLVE_SEC, 0, 1), fade = 1 - k, [x, y] = toPx(rect, n.x, n.y);
  const miss = e.rating === 'MISS', perfect = e.rating === 'PERFECT';
  if (e.rating === 'HOLD') {
    const rOuter = HOLD_RADIUS + (o.motion ? 24 * expoOut(age / 0.28) : 6);
    const rInner = HOLD_RADIUS + (o.motion ? 12 * expoOut(age / 0.22) : 2);
    ctx.beginPath(); ctx.arc(x, y, rOuter, 0, TAU);
    halo(o, 3, o.accent, fade);
    ctx.beginPath(); ctx.arc(x, y, rInner, 0, TAU);
    halo(o, 1.5, o.fg, fade);
    return;
  }
  if (e.rating === 'RELEASE') {
    const rOut = HOLD_RADIUS + (o.motion ? 10 * ease(k) : 3);
    ctx.beginPath(); ctx.arc(x, y, rOut, 0, TAU);
    halo(o, 1.25, o.fg, 0.7 * fade, [4, 5]);
    return;
  }
  if (n.type === 'phase') {
    const a = (n.angle ?? 0) * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
    if (miss) {
      ctx.beginPath(); ctx.moveTo(x - ux * 30, y - uy * 30); ctx.lineTo(x + ux * 30, y + uy * 30);
      halo(o, 1, o.fg, 0.6 * fade, [3, 3]);
      return;
    }
    // the cut: a long slash across the beam with a mis-registered accent plate
    const L = (CROSS_REACH + 40) * (o.motion ? expoOut(age / 0.08) : 1), off = o.motion ? 3 * fade : 0;
    for (const [col, w, d] of [[o.accent, 4, off], [o.fg, 2, 0]]) {
      ctx.beginPath();
      ctx.moveTo(x - nx * L + ux * d, y - ny * L + uy * d); ctx.lineTo(x + nx * L + ux * d, y + ny * L + uy * d);
      halo(o, w, col, fade);
    }
    // the beam splits: two short offset stubs either side of the cut
    const gap = 8 + 16 * ease(k);
    ctx.beginPath();
    for (const sg of [-1, 1]) { ctx.moveTo(x + ux * sg * gap, y + uy * sg * gap); ctx.lineTo(x + ux * sg * (gap + 22), y + uy * sg * (gap + 22)); }
    halo(o, 2, o.fg, fade);
    return;
  }
  if (miss) {
    // the frame comes apart: each segment drifts off on its own vector
    const n4 = 4 * SEGMENTS;
    for (let i = 0; i < n4; i++) {
      const side = Math.floor(i / SEGMENTS), j = i % SEGMENTS;
      const along = (j + 0.5) / SEGMENTS * 2 - 1, half = LOCK;
      const [bx, by] = [[along * half, -half], [half, along * half], [-along * half, half], [-half, -along * half]][side];
      const da = hash(i, 9) * TAU, drift = o.motion ? 18 * ease(k) : 0;
      const px = x + bx + Math.cos(da) * drift, py = y + by + Math.sin(da) * drift + (o.motion ? 26 * k * k : 0);
      const horizontal = side % 2 === 0, l = (2 * half) / SEGMENTS * 0.7;
      ctx.beginPath();
      if (horizontal) { ctx.moveTo(px - l / 2, py); ctx.lineTo(px + l / 2, py); } else { ctx.moveTo(px, py - l / 2); ctx.lineTo(px, py + l / 2); }
      halo(o, 1.5, o.fg, 0.8 * fade);
    }
    ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + 6, y - 6); ctx.lineTo(x - 6, y + 6);
    halo(o, 1.5, o.fg, fade);
    return;
  }
  // locked: the frame snaps shut, then rings outward
  const grow = o.motion ? 20 * expoOut(age / 0.25) : 6, half = LOCK + grow;
  if (perfect && age < 0.07) { ctx.globalAlpha = 1; ctx.fillStyle = o.fg; ctx.fillRect(x - LOCK, y - LOCK, LOCK * 2, LOCK * 2); }
  ctx.beginPath(); ctx.rect(x - half, y - half, half * 2, half * 2);
  halo(o, e.rating === 'GOOD' ? 1 : 2, o.fg, fade, e.rating === 'GOOD' ? [3, 3] : null);
  if (perfect || e.link) {
    ctx.globalAlpha = fade; ctx.fillStyle = o.accent;
    const fly = o.motion ? 10 * expoOut(age / 0.2) : 0, q = 4;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ctx.fillRect(x + sx * (half + fly) - q / 2, y + sy * (half + fly) - q / 2, q, q);
  }
}

// ------------------------------------------------------------------ kinetic judgement type
// PERFECT & HOLD assemble over a mis-registered accent plate; GREAT slides in as a stencil;
// GOOD & RELEASE are crisp wire outlines; MISS falls apart. BREAK is cut along its own slit.
function judgementType(o, r) {
  const { ctx, rect, t } = o, e = r.event, n = r.n, age = t - r.t;
  if (age < 0 || age >= RESOLVE_SEC) return;
  const k = age / RESOLVE_SEC, out = 1 - ease(Math.max(0, k - 0.6) / 0.4);
  const rating = e.rating, phase = n.type === 'phase' && rating !== 'MISS';
  const word = phase ? 'BREAK' : rating, size = phase || rating === 'PERFECT' || rating === 'HOLD' ? 17 : 14;
  const w = T.measure(word, size);
  const [nx, ny] = toPx(rect, n.x, n.y);
  const x = clamp(nx - w / 2, rect.l + 2, rect.r - w - 2);
  // above the note, or below it when the player is standing where the word would go
  const p = o.player, rise = o.motion ? 10 * ease(k) : 0;
  let y = ny - NODE_RADIUS - 30 - size - rise;
  if (p && Math.abs(p.x - nx) < w / 2 + 24 && p.y < ny && p.y > y - 24) y = ny + NODE_RADIUS + 18 + rise;
  y = clamp(y, rect.t + 4, rect.b - size - 20);
  const motion = o.motion, assemble = motion ? expoOut(age / 0.09) : 1;
  const base = { size, aspect: 0.72, alpha: out };
  // halo for any ground
  T.draw(ctx, word, x, y, { ...base, mode: 'wire', lineWidth: 3, color: o.bg, alpha: out * 0.7 });
  if (rating === 'PERFECT' || rating === 'HOLD' || phase) {
    T.draw(ctx, word, x + 2, y + 2, { ...base, color: o.accent, alpha: out * 0.9 });
    T.draw(ctx, word, x, y, { ...base, color: o.fg, slit: phase ? 2 : 0, slitAt: 0.52,
      part: motion && assemble < 1 ? (gi, pi) => ({ dx: (hash(gi, pi) - 0.5) * 26 * (1 - assemble), dy: (hash(gi, pi, 5) - 0.5) * 18 * (1 - assemble) }) : null });
  } else if (rating === 'GREAT') {
    T.draw(ctx, word, x - (motion ? 12 * (1 - assemble) : 0), y, { ...base, mode: 'stencil', color: o.fg });
  } else if (rating === 'GOOD' || rating === 'RELEASE') {
    T.draw(ctx, word, x, y, { ...base, mode: 'wire', lineWidth: 1.25, color: o.fg });
  } else {
    T.draw(ctx, word, x, y, { ...base, color: o.fg, alpha: out * 0.85,
      part: motion ? (gi, pi) => ({ dy: (8 + hash(gi, pi) * 30) * k * k, r: (hash(gi, pi, 2) - 0.5) * k }) : null });
  }
  if (o.low) return;
  // timing readout: detail + a ±130 ms scale with the error marked
  const detail = e.errorMs == null ? e.reason ?? '' : Math.abs(e.errorMs) < 0.5 ? 'ON TIME' : (e.errorMs < 0 ? 'EARLY ' : 'LATE ') + Math.round(Math.abs(e.errorMs)) + 'ms';
  const sy = y + size + 9, cx = x + w / 2;
  M.micro(ctx, (e.link ? 'LINK · ' : '') + detail, cx, sy, { size: 7, weight: 700, align: 'center', alpha: out, color: o.fg });
  if (e.errorMs != null) {
    const half = 24, mx = cx + clamp(e.errorMs / (WINDOW * 1000), -1, 1) * half;
    ctx.globalAlpha = out * 0.7; ctx.fillStyle = o.fg;
    ctx.fillRect(cx - half, sy + 4, half * 2, 1); ctx.fillRect(cx - 0.5, sy + 2, 1, 5);
    ctx.globalAlpha = out; ctx.fillStyle = o.accText; ctx.fillRect(mx - 1.5, sy + 1.5, 3, 6);
  }
}

// ------------------------------------------------------------------ tutorial goal
function drawGoal(o, goal) {
  const { ctx, rect, t } = o, [x, y] = toPx(rect, goal.x, goal.y), R = 30;
  const beat = o.motion ? (1 - ((t / o.spb) % 1 + 1) % 1) ** 3 : 0, h = R + 4 + beat * 4;
  ctx.beginPath(); ctx.arc(x, y, R, 0, TAU);
  halo(o, 1, o.fg, 0.8, [3, 4]);
  ctx.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    ctx.moveTo(x + sx * h, y + sy * (h - 9)); ctx.lineTo(x + sx * h, y + sy * h); ctx.lineTo(x + sx * (h - 9), y + sy * h);
  }
  halo(o, 2, o.fg, 1);
  ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6);
  halo(o, 1.25, o.accent, 1);
  if (goal.label) M.micro(ctx, goal.label, x, y + h + 12, { size: 8, weight: 800, align: 'center', alpha: 0.9, color: o.fg });
}
