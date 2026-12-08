// RE:SYNC V2 note, warp-tear, and kinetic NP GRID judgement renderer (Art Direction IV — SIGNAL + ECHO).
//
// Shape-first readability (never color-only, never collides with the hot-pink hazard stripe grammar):
//   PULSE        Circular precision reticle · stepped calibration ticks · closing ring · phrase hairline
//   FLOW         Sharp rotated double-diamond prism (◇) · directional ribbon trail · sweep bloom
//   TRACE / HOLD Twin-rail signal conduit · directional chevrons · live illuminated progress fill ·
//                aligned triangular playhead (▶) · gliding pace cursor · radial sustain arc (HOLD)
//   WARP         Origin ghost reticle · dual-tone vector tear · stepped afterimages · landing shockwave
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

function shape(c, x, y, r, diamond = false) {
  c.beginPath();
  if (!diamond) c.arc(x, y, Math.max(0.5, r), 0, TAU);
  else {
    c.moveTo(x, y - r);
    c.lineTo(x + r, y);
    c.lineTo(x, y + r);
    c.lineTo(x - r, y);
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

function drawPhraseGuides(c, rect, notes, fg, bg, accStroke, low) {
  if (low || notes.length < 2) return;
  // Subtle spatial phrasing hairlines: PULSE→PULSE within 0.65s, FLOW→FLOW within 1.1s
  const ordered = [...notes].sort((a, b) => a.at - b.at);
  for (let i = 0; i < ordered.length - 1; i++) {
    const a = ordered[i], b = ordered[i + 1];
    if (a.type.startsWith('trace') || b.type.startsWith('trace')) continue;
    const dt = b.at - a.at;
    const flowPair = a.type === 'flow' && b.type === 'flow' && dt > 0 && dt <= 1.25;
    const pulsePair = a.type === 'pulse' && b.type === 'pulse' && dt > 0 && dt <= 0.68;
    const leadIntoFlow = a.type === 'pulse' && b.type === 'flow' && dt > 0 && dt <= 1.05;
    if (!flowPair && !pulsePair && !leadIntoFlow) continue;
    const [x0, y0] = toPx(rect, a.x, a.y), [x1, y1] = toPx(rect, b.x, b.y);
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
      c.lineWidth = 1.5; c.globalAlpha = flowPair ? 0.7 : 0.45;
      drawChevron(c, (sx + ex) / 2, (sy + ey) / 2, Math.atan2(uy, ux), 4.5);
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
  const pts = g.map(n => toPx(rect, n.x, n.y));
  const sustain = Boolean(g.at(-1).sustain);
  const active = s.trace?.group === g[0].group;
  const head = g[0], end = g.at(-1).at;

  if (sustain) {
    // Stationary HOLD TRACE: concentric radial sustain gauge around the anchor
    const [hx, hy] = pts[0];
    const u = clamp((t - head.at) / Math.max(1e-3, end - head.at), 0, 1);
    const holdR = 25;
    c.save();
    // Ground halo
    c.globalAlpha = 0.82; c.strokeStyle = bg; c.lineWidth = 9;
    c.beginPath(); c.arc(hx, hy, holdR, 0, TAU); c.stroke();
    // Base guide ring
    c.globalAlpha = active ? 0.3 : 0.45; c.strokeStyle = fg; c.lineWidth = 2;
    c.beginPath(); c.arc(hx, hy, holdR, 0, TAU); c.stroke();
    // Remaining sustain arc (depletes clockwise with accent glow when active)
    c.globalAlpha = 1; c.strokeStyle = active ? accStroke : fg; c.lineWidth = active ? 4 : 2.6;
    c.beginPath();
    c.arc(hx, hy, holdR, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.015, active ? 1 - u : 1));
    c.stroke();
    // Gentle resonance pulse while actively sustaining
    if (active && st.motion && !st.low) {
      const p = (t * 2.5) % 1;
      c.globalAlpha = (1 - p) * 0.45; c.strokeStyle = accStroke; c.lineWidth = 1.5;
      c.beginPath(); c.arc(hx, hy, holdR + p * 14, 0, TAU); c.stroke();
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

  // Gliding on-beat pace bead while actively tracing
  if (active) {
    let px, py;
    for (let i = 1; i < g.length; i++) {
      if (t >= g[i - 1].at && t <= g[i].at) {
        const u = (t - g[i - 1].at) / Math.max(1e-3, g[i].at - g[i - 1].at);
        [px, py] = toPx(rect, g[i - 1].x + (g[i].x - g[i - 1].x) * u, g[i - 1].y + (g[i].y - g[i - 1].y) * u);
        break;
      }
    }
    if (px !== undefined) {
      c.globalAlpha = 1;
      shape(c, px, py, 11); c.fillStyle = bg; c.fill();
      c.strokeStyle = accStroke; c.lineWidth = 3; c.stroke();
      shape(c, px, py, 4); c.fillStyle = fg; c.fill();
    }
  }
  c.restore();
}

function drawWarpTear(c, p, t, st, fg, accStroke) {
  const age = t - (p?.warpAt ?? -Infinity);
  const dur = 0.22;
  if (!p || age < 0 || age >= dur || !st.motion || p.warpFromX == null) return;
  const u = age / dur, fade = 1 - ease(u);
  const x0 = p.warpFromX, y0 = p.warpFromY, x1 = p.x, y1 = p.y;
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  c.save();
  // Landing shockwave ring at the new core position
  const shockR = 12 + V.expoOut(u) * 28;
  c.globalAlpha = 0.72 * fade;
  c.strokeStyle = accStroke;
  c.lineWidth = Math.max(1, 2.5 * fade);
  c.beginPath(); c.arc(x1, y1, shockR, 0, TAU); c.stroke();

  if (len >= 6) {
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    // Origin fading ghost reticle
    c.globalAlpha = 0.48 * fade;
    c.strokeStyle = fg; c.lineWidth = 1.5;
    c.beginPath(); c.arc(x0, y0, 10 * (1 - u * 0.4), 0, TAU); c.stroke();
    // Dual-layer kinetic warp tear (main fg beam + subtle accent offset slash)
    c.globalAlpha = 0.78 * fade;
    c.strokeStyle = fg; c.lineWidth = Math.max(1, 2.6 * fade);
    c.beginPath(); c.moveTo(x0 + ux * 10, y0 + uy * 10); c.lineTo(x1 - ux * 12, y1 - uy * 12); c.stroke();
    if (!st.low) {
      c.globalAlpha = 0.65 * fade;
      c.strokeStyle = accStroke; c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x0 + ux * 14 + nx * 3.5, y0 + uy * 14 + ny * 3.5);
      c.lineTo(x1 - ux * 10 + nx * 2, y1 - uy * 10 + ny * 2);
      c.stroke();
      // Stepped translucent echo rings along trajectory
      for (const f of [0.28, 0.56, 0.82]) {
        const ex = x0 + dx * f, ey = y0 + dy * f;
        c.globalAlpha = 0.34 * f * fade;
        c.strokeStyle = f > 0.7 ? accStroke : fg;
        c.lineWidth = 1.25;
        c.beginPath(); c.arc(ex, ey, 5 + f * 4, 0, TAU); c.stroke();
      }
    }
  }
  c.restore();
}

function drawResolved(c, rect, t, s, st, fg, bg, accStroke) {
  const dur = 0.36;
  const p = s.player;
  for (const { n, event, t: when } of (s.resolved ?? []).slice(-4)) {
    const age = t - when;
    if (age < 0 || age >= dur) continue;
    const [x, y] = toPx(rect, n.x, n.y);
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
    }
    c.restore();

    // 2) Kinetic NP GRID judgement word (auto-flips below note if player core overlaps above)
    const size = isPerfect ? 13 : isMiss ? 10 : 11.5;
    const rise = st.motion ? V.expoOut(u) * (isMiss ? -6 : 10) : 4;
    const w = T.measure(rating, size, { aspect: 0.74 });
    let ty = y - 28 - size - rise;
    if (p && Math.abs(p.x - x) < w / 2 + 24 && p.y < y && p.y > ty - 22) ty = y + 24 + rise;
    ty = clamp(ty, rect.t + 6, rect.b - size - 16);
    const tx = clamp(x, rect.l + w / 2 + 8, rect.r - w / 2 - 8);

    // Subtle ground halo behind kinetic type
    c.save();
    c.globalAlpha = 0.72 * fade;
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
      const dir = event.errorMs < 0 ? 'E' : 'L';
      M.micro(c, `${dir}${Math.round(Math.abs(event.errorMs))}`, tx, ty + size + 8, {
        size: 7.5, align: 'center', color: isPerfect ? accStroke : fg, alpha: 0.78 * fade, weight: 800,
      });
    }
  }
}

export function drawResyncNotes(c, rect, t, s, st) {
  const notes = s.notes ?? [];
  const fg = st.scheme.fg, bg = st.scheme.bg;
  const acc = st.accent ?? M.SIGNAL;
  const accStroke = contrast(acc, bg) < 3 ? fg : acc;
  const low = Boolean(st.low);
  const motion = Boolean(st.motion);

  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // 1) Phrase connectors (behind notes & trace conduits)
  drawPhraseGuides(c, rect, notes, fg, bg, accStroke, low);

  // 2) Active or upcoming TRACE / HOLD conduits (supports multiple visible trace groups cleanly)
  const traceGroups = new Set();
  if (s.trace?.group) traceGroups.add(s.trace.group);
  for (const n of notes) if (n.type === 'trace' && n.group) traceGroups.add(n.group);
  const activeGroup = s.trace?.group ?? notes.find(n => n.type === 'trace')?.group;
  for (const groupId of traceGroups) {
    const g = s.track.rhythm.filter(n => n.group === groupId);
    if (g.length >= 2) drawTraceGroup(c, rect, t, s, st, g, fg, bg, acc, accStroke);
  }

  // 3) Individual note reticles (oldest/soonest painted last so imminent note sits on top)
  const beatHold = motion ? Math.floor(st.d?.beatFloat ?? 0) * Math.PI / 8 : 0;
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i];
    if (n.type === 'trace-point' && n.group !== activeGroup) continue;
    const [x, y] = toPx(rect, n.x, n.y);
    const hitR = radius(n.type, rect);
    const r = n.type === 'trace-point' ? 9.5 : n.type === 'flow' ? 15.5 : Math.min(22, hitR * 0.56);
    const dt = Math.abs(t - n.at);
    const ready = dt <= WINDOWS[n.type][3];
    const inPerfect = dt <= WINDOWS[n.type][0];
    const diamond = n.type === 'flow';

    // Ground halo for effortless legibility over busy ECHO art
    c.globalAlpha = ready ? 0.92 : 0.65;
    shape(c, x, y, r + 3.5, diamond);
    c.fillStyle = bg;
    c.fill();

    // Main note body & rim
    c.globalAlpha = ready ? 1 : 0.56 + 0.36 * n.progress;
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

    // Cadence / drop-accent emphasis brackets so phrase peaks read instinctively before arrival
    const isCadence = !low && n.type !== 'trace-point' && (Boolean(n.cadence) || (n.intensity ?? 1) >= 1.08);
    if (isCadence) {
      const br = r + (ready ? 8.5 : 6.5);
      M.brackets(c, x - br, y - br, br * 2, br * 2, 5.5, {
        color: ready ? accStroke : fg,
        width: ready ? 1.8 : 1.2,
        alpha: ready ? 0.92 : 0.42 + 0.35 * n.progress,
      });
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
      const approachR = r + Math.max(0, 1 - n.progress) * 28;
      c.globalAlpha = ready ? 0.95 : 0.42 + 0.5 * n.progress;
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

    // Center glyph: oriented playhead triangle for TRACE head, crisp core dot/diamond otherwise
    c.globalAlpha = 1;
    if (n.type === 'trace') {
      const grp = s.track.rhythm.filter(p => p.group === n.group);
      let ang = 0;
      if (grp.length >= 2 && !grp.at(-1).sustain) {
        const [nx, ny] = toPx(rect, grp[1].x, grp[1].y);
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

  // 4) Warp vector tear & landing shockwave
  drawWarpTear(c, s.player, t, st, fg, accStroke);

  // 5) Kinetic NP GRID judgement typography & hit rings
  drawResolved(c, rect, t, s, st, fg, bg, accStroke);

  c.restore();
}
