// MUSIC LIBRARY backdrops: the whole screen behind the album shelf belongs to the selected track.
// Each painter draws the track's space, not a decoration layer:
//
//   LOST SIGNAL     a coordinate grid that tears and falls toward the bottom-left, one huge faint
//                   signal arc whose lost segment (the only pink) drifts away bar by bar
//   SYNAPTIC ERROR  a full-screen neural mesh; every beat fires an activation wave from one node,
//                   overload slabs in the margins follow the bass, a faint Vectorheart lights up
//                   one segment per eighth note
//
// o = { beat, live, bass, enter } — beat: musical position (the preview's, or an idle clock at the
// track tempo); live: 1 while the preview is heard, lower when idle; enter: seconds since the track
// became the selection (entrance). Everything is low alpha: the album art and the text stay on top.
// Frame changes are steps on the beat or slow drifts — never full-screen luminance swings.
import { INK, PAPER, SIGNAL, TAU, clamp, hash, lerp } from './motifs.js';
import * as V from './motion.js';
import { THEMES } from './theme.js';
import { afterlightPlate } from './afterlight-plates.js';

const PI = Math.PI;
// motifs.hash can come out negative (signed xor); fold it into [0, 1)
const h01 = (a, b, c) => Math.abs(hash(a, b, c));

/** Batch many thin lines into one path on a canvas pen (falls back to pen lines elsewhere). */
function strokeLines(p, segs, { stroke = PAPER, width = 1, alpha = 1 } = {}) {
  if (!segs.length) return;
  const c = p.ctx;
  if (!c) { for (const [x1, y1, x2, y2] of segs) p.line(x1, y1, x2, y2, { stroke, width, alpha }); return; }
  c.save(); c.globalAlpha *= alpha; c.strokeStyle = stroke; c.lineWidth = width; c.beginPath();
  for (const [x1, y1, x2, y2] of segs) { c.moveTo(x1, y1); c.lineTo(x2, y2); }
  c.stroke(); c.restore();
}

/** Large NP GRID numeral pushed past the screen edge, split in two slices that slip apart. */
function brokenNumeral(p, text, x, y, size, slip, o) {
  const half = size * 0.5;
  p.group({ clip: [x - size * 3, y - 2, size * 6, half + 2] }, q => q.word(text, x, y, size, o));
  p.group({ clip: [x - size * 3, y + half, size * 6, half + 2] }, q => q.word(text, x + slip, y, size, o));
}

// ------------------------------------------------------------------ TRACK 01 — LOST SIGNAL
export function lostSignalBackdrop(p, W, H, t, o = {}) {
  const beat = o.beat ?? 0, live = o.live ?? 0, bass = o.bass ?? 0;
  const k = V.expoOut(clamp((o.enter ?? 1e9) / 0.9, 0, 1));
  p.rect(0, 0, W, H, { fill: INK });
  const cell = 36, cols = Math.ceil(W / cell) + 1, rows = Math.ceil(H / cell) + 1;
  const bar = Math.floor(beat / 4), step = Math.floor(beat);
  const lines = [], fallen = [];
  // collapse: 0 at the top right, 1 at the bottom left — the coordinate system falls apart there
  const collapse = (u, v) => clamp((v - u) * 1.35 + 0.05, 0, 1);
  for (let i = 0; i < cols * k; i++) {
    for (let j = 0; j < rows; j++) {
      const x = i * cell, y = j * cell, c = collapse(i / cols, j / rows);
      if (h01(i, j, 7) < c * 0.6) continue; // torn away
      // a few segments in the torn zone slip down by a step on the beat (only while the song is heard)
      const slip = c > 0.25 && h01(i, j, step * live | 0) < 0.12 * c ? cell * 0.25 * h01(i, j, 3) : 0;
      const drop = c * c * cell * 0.7 * h01(i, j, 11) + slip;
      (drop > 0.5 ? fallen : lines).push([x, y + drop, x, y + cell * (1 - c * 0.35) + drop]);
      if (h01(i, j, 13) >= c * 0.6) (drop > 0.5 ? fallen : lines).push([x + drop * 0.3, y + drop, x + cell * (1 - c * 0.4) + drop * 0.3, y + drop]);
    }
  }
  strokeLines(p, lines, { alpha: 0.075 });
  strokeLines(p, fallen, { alpha: 0.05 });
  // the signal arc: one huge thin band from the bottom-left corner; segment 19 is the lost piece
  const ox = -W * 0.08, oy = H * 1.04, R = Math.max(W, H) * 0.74, segs = 30, a0 = -PI / 2, a1 = 0, LOST = 19;
  const span = (a1 - a0) / segs, wMax = Math.min(W, H) * 0.075 * (1 + bass * 0.15), grown = Math.ceil(segs * k);
  let lost = null;
  for (let i = 4; i < grown; i++) {
    const w = lerp(2, wMax, V.smooth(i / segs)), s0 = a0 + i * span + 0.004, s1 = a0 + (i + 1) * span - 0.004;
    if (i === LOST) { lost = { s0, s1, w }; continue; }
    p.band(ox, oy, R, w, s0, s1, { fill: PAPER, alpha: 0.07 });
  }
  if (lost) {
    // it drifts one notch further out every bar of the preview, then returns at the loop seam
    const away = R + wMax * (1.2 + 0.35 * ((bar % 8) * live)) + bass * 6;
    p.band(ox, oy, away, lost.w, lost.s0 + span * 0.3, lost.s1 + span * 0.3, { fill: SIGNAL, alpha: 0.6 });
    const mid = (lost.s0 + lost.s1) / 2 + span * 0.3, mx = ox + Math.cos(mid) * (away + lost.w), my = oy + Math.sin(mid) * (away + lost.w);
    const left = mx > W * 0.6; // keep the readout on screen
    p.rect(mx - 3, my - 3, 6, 6, { fill: SIGNAL });
    p.line(mx, my, mx + (left ? -22 : 22), my - 22, { stroke: PAPER, width: 1, alpha: 0.35 });
    const where = live > 0.5 ? `PREVIEW // BAR ${String(bar + 1).padStart(2, '0')}.${(Math.floor(beat) % 4) + 1}` : 'SIGNAL LOST // F5';
    p.micro(where, mx + (left ? -26 : 26), my - 25, { size: 9, fill: PAPER, alpha: 0.55, align: left ? 'right' : 'left' });
  }
  // broken type: the track number, far too large, half off the screen, its lower slice slipped
  const size = Math.min(W, H) * 0.62;
  brokenNumeral(p, '01', W - size * 0.95, H * 0.07, size, -size * 0.06, { fill: PAPER, mode: 'wire', width: 1, alpha: 0.07 * k });
}

// ------------------------------------------------------------------ TRACK 02 — SYNAPTIC ERROR
const meshes = new Map();
/** Jittered node lattice + nearest-neighbour edges, cached per size. */
function mesh(W, H) {
  const key = `${W}x${H}`;
  if (meshes.has(key)) return meshes.get(key);
  const gap = 62, cols = Math.max(3, Math.round(W / gap)), rows = Math.max(3, Math.round(H / gap));
  const nodes = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    nodes.push([(i + (h01(i, j, 41) - 0.5) * 0.7) * W / cols, (j + (h01(i, j, 42) - 0.5) * 0.7) * H / rows]);
  }
  const edges = [], adj = nodes.map(() => []), seen = new Set();
  nodes.forEach(([x, y], n) => {
    const near = nodes.map((b, m) => [Math.hypot(b[0] - x, b[1] - y), m]).filter(([, m]) => m !== n).sort((a, b) => a[0] - b[0]).slice(0, 3);
    for (const [, m] of near) {
      const id = n < m ? `${n}-${m}` : `${m}-${n}`;
      if (seen.has(id)) continue;
      seen.add(id); edges.push([n, m]); adj[n].push(m); adj[m].push(n);
    }
  });
  const m = { nodes, edges, adj, depth: new Map() };
  if (meshes.size > 6) meshes.clear();
  meshes.set(key, m);
  return m;
}
/** BFS depth of every node from `source` (cached). */
function depthFrom(m, source) {
  if (m.depth.has(source)) return m.depth.get(source);
  const d = new Int16Array(m.nodes.length).fill(-1), queue = [source];
  d[source] = 0;
  for (let q = 0; q < queue.length; q++) for (const n of m.adj[queue[q]]) if (d[n] < 0) { d[n] = d[queue[q]] + 1; queue.push(n); }
  if (m.depth.size > 64) m.depth.clear();
  m.depth.set(source, d);
  return d;
}

export function synapticBackdrop(p, W, H, t, o = {}) {
  const ACID = THEMES['synaptic-error'].accent, beat = o.beat ?? 0, live = o.live ?? 0, bass = o.bass ?? 0;
  const k = V.expoOut(clamp((o.enter ?? 1e9) / 0.8, 0, 1));
  p.rect(0, 0, W, H, { fill: INK });
  const m = mesh(Math.round(W), Math.round(H));
  // base mesh: connects in as the track enters
  const base = [];
  m.edges.forEach(([a, b], e) => { if (h01(e, 5) < k) base.push([...m.nodes[a], ...m.nodes[b]]); });
  strokeLines(p, base, { alpha: 0.075 });
  for (const [x, y] of m.nodes) p.rect(x - 1, y - 1, 2, 2, { fill: PAPER, alpha: 0.22 });
  // activation wave: each beat fires from one node; the front travels ~6 edges per beat
  const b = Math.floor(beat), phase = beat - b, front = phase * 6;
  const strength = lerp(0.35, 1, live) * k;
  for (const back of [1, 0]) { // the previous beat's wave fades while the new one starts
    const fire = b - back, source = Math.floor(h01(fire, 77) * m.nodes.length), d = depthFrom(m, source);
    const f = front + back * 6, fade = back ? 1 - phase : 1;
    const lit = [];
    m.edges.forEach(([a, c]) => {
      const da = d[a], dc = d[c];
      if (da < 0 || dc < 0) return;
      const near = Math.max(da, dc);
      if (near <= f && near > f - 2.4) lit.push([...m.nodes[a], ...m.nodes[c]]);
    });
    strokeLines(p, lit, { stroke: ACID, width: 1.5, alpha: 0.42 * strength * fade });
    m.nodes.forEach(([x, y], n) => {
      const dn = d[n];
      if (dn < 0 || dn > f || dn <= f - 1.2) return;
      p.rect(x - 2.5, y - 2.5, 5, 5, { fill: ACID, alpha: 0.75 * strength * fade });
    });
  }
  // the Vectorheart behind the shelf: one segment lights per eighth note
  const hx = W * 0.5, hy = H * 0.42, s = Math.min(W, H) * 0.5 / 17, segs = 28;
  const pt = u => { const a = u * TAU; return [hx + 16 * Math.sin(a) ** 3 * s, hy - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s]; };
  const heart = [], lead = Math.floor(beat * 2) % segs;
  for (let i = 0; i < segs * k; i++) { const [x0, y0] = pt((i + 0.1) / segs), [x1, y1] = pt((i + 0.9) / segs); heart.push([x0, y0, x1, y1]); }
  strokeLines(p, heart, { width: 3, alpha: 0.06 });
  if (k >= 1) for (let back = 0; back < 3; back++) {
    const i = (lead - back + segs) % segs, [x0, y0] = pt((i + 0.1) / segs), [x1, y1] = pt((i + 0.9) / segs);
    p.line(x0, y0, x1, y1, { stroke: ACID, width: 3, alpha: (0.5 - back * 0.15) * strength });
  }
  // overload slabs in both margins: a VU meter of slanted bars, wider with the bass
  const rowsN = 9, top = H * 0.3, gapY = 15;
  for (let r = 0; r < rowsN; r++) {
    const wave = 0.5 + 0.5 * Math.sin(beat * PI + r * 0.9);
    const w = (6 + (bass * 34 + wave * 10 * live) * (1 - r / rowsN * 0.5)) * k;
    const y = top + r * gapY;
    p.poly([[0, y], [w, y], [w - 5, y + 7], [0, y + 7]], { fill: ACID, alpha: 0.5 });
    p.poly([[W, y + 6], [W - w * 0.8, y + 6], [W - w * 0.8 + 5, y + 13], [W, y + 13]], { fill: ACID, alpha: 0.5 });
  }
  // live neuro-oscilloscope telemetry line across lower horizon
  if (k > 0.5) {
    const oy = H * 0.78, amp = (6 + bass * 26 * live) * k, pts = [];
    for (let i = 0; i <= 32; i++) {
      const u = i / 32;
      const pulse = Math.sin(u * PI * 6 + beat * PI * 2) * Math.exp(-((u - 0.5) ** 2) * 7);
      pts.push([u * W, oy + pulse * amp]);
    }
    p.poly(pts, { stroke: ACID, width: 1.4, close: false, alpha: 0.24 + 0.3 * live });
  }
  // broken type: 02, stencil-cut, off the left edge
  const size = Math.min(W, H) * 0.58;
  brokenNumeral(p, '02', -size * 0.42, H - size * 1.08, size, size * 0.05, { fill: PAPER, mode: 'stencil', gap: 4, aspect: 0.66, alpha: 0.06 * k });
}

// ------------------------------------------------------------------ TRACK 03 — AFTERLIGHT
export function afterlightBackdrop(p, W, H, t, o = {}) {
  const TH = THEMES.afterlight, BG = TH.paper, FG = TH.ink, GOLD = TH.accent, SKY = TH.second;
  const beat = o.beat ?? 0, live = o.live ?? 0, bass = o.bass ?? 0;
  const k = V.expoOut(clamp((o.enter ?? 1e9) / 1.0, 0, 1));
  p.rect(0, 0, W, H, { fill: BG });

  // Soft cropped overexposed summer sky plate framing the upper-right gallery space
  const skyW = W * 0.68, skyH = H * 0.44;
  p.photo(afterlightPlate('sky'), W - skyW, 0, skyW, skyH, { crop: [0.05, 0.04, 0.9, 0.88], alpha: 0.34 * k, fallback: SKY });
  // Lower-left quiet horizon mist plate
  p.photo(afterlightPlate('horizon'), 0, H * 0.56, W * 0.62, H * 0.36, { crop: [0.04, 0.2, 0.9, 0.72], alpha: 0.26 * k, fallback: SKY });

  // Faint Swiss grid hairlines
  const cols = 8, segs = [];
  for (let i = 1; i < cols; i++) segs.push([W * i / cols, 0, W * i / cols, H]);
  strokeLines(p, segs, { stroke: FG, width: 1, alpha: 0.045 * k });

  // Long horizon rising gently with the preview bar (never a sudden jump)
  const bar = Math.floor(beat / 4), phase = beat - Math.floor(beat);
  const hy = H * (0.58 - 0.025 * Math.sin(beat * 0.16) * live);
  p.line(0, hy, W, hy, { stroke: FG, width: 1, alpha: 0.24 * k });

  // Pale-blue afterimage bands stacked beneath the horizon, breathing gently in brightness on beat
  const bandCount = 7, activeBand = Math.floor(beat) % bandCount;
  for (let i = 0; i < bandCount; i++) {
    const y = hy + 10 + i * 16;
    const w = W * (0.42 + 0.48 * h01(i, 71)) * k;
    const x = i % 2 ? W - w : 0;
    const glow = i === activeBand ? (1 - phase) * 0.22 * live : 0;
    p.rect(x, y, w, 6, { fill: SKY, alpha: (0.28 + glow) * k });
  }

  // Translucent Vectorheart orbital glass arcs & calm gold sun bands above horizon
  const cx = W * 0.52, R = Math.min(W, H) * 0.34;
  p.arc(cx, hy, R * (1 + bass * 0.04) * k, -PI * 0.94, -PI * 0.06, { stroke: GOLD, width: 1.8, alpha: 0.38 * k });
  p.arc(cx + W * 0.04, hy - 8, R * 1.18 * k, -PI * 0.85, -PI * 0.15, { stroke: FG, width: 1, alpha: 0.14 * k });
  // Four subtle vertical gold motif rules marking B♭ D F E♭
  const heights = [0.06, 0.09, 0.12, 0.1];
  heights.forEach((hf, idx) => {
    const mx = W * (0.14 + idx * 0.24), mh = H * hf * (1 + bass * 0.12) * k;
    p.rect(mx - 1.5, hy - mh, 3, mh, { fill: GOLD, alpha: (idx === Math.floor(beat) % 4 ? 0.55 : 0.28) * k });
  });

  // Preview coordinate readout in crisp Ink, set vertically in the right gutter below the horizon:
  // on the horizon itself it ran into the library's track meta line (Phase VI QA, 390 px portrait)
  const where = live > 0.5 ? `AFTERIMAGE // BAR ${String(bar + 1).padStart(2, '0')}.${(Math.floor(beat) % 4) + 1}` : 'AFTERLIGHT // B♭ MAJOR';
  p.micro(where, W - 14, hy + 14, { size: 8.5, fill: FG, alpha: 0.45 * k, rotate: PI / 2 });

  // Oversized wire "03" softly bleeding off the right margin
  const size = Math.min(W, H) * 0.6;
  brokenNumeral(p, '03', W - size * 0.88, H * 0.08, size, size * 0.035, { fill: FG, mode: 'wire', width: 1, alpha: 0.075 * k });
}

/** Backdrop painter per track id (AFTERLIGHT and later tracks add theirs when they ship). */
export const LIBRARY_BACKDROP = {
  'lost-signal': lostSignalBackdrop,
  'synaptic-error': synapticBackdrop,
  afterlight: afterlightBackdrop,
};
