// TRACK 02 — SYNAPTIC ERROR : art direction "NEURAL OVERLOAD".
//
// One space, seven states. The field is a neural mesh (nodes + edges, deterministic per field
// size). The breakbeat fires it, the melody draws a Vectorheart through it, the arps run along its
// edges, and the overload is measured in the margins. Each section changes the *structure*, not
// the colour:
//
//   INTRO   SYNAPSE SCAN      nodes are found one by one with the piano; edges are hairlines
//   BUILD   CHARGE            the mesh closes bar by bar; arps travel along edges; the heart
//                             outline is assembled segment by segment; the pre-drop gap freezes
//   DROP A  OVERLOAD          every kick sends a wave through the mesh from the two-step node;
//                             the heart pumps; overload meters climb in the margins
//   SWITCH  HALFTIME          paper ground: heavy ink slabs fall on the half-speed kick, the mesh
//                             becomes thick and slow
//   BREAK   AFTERIMAGE        the mesh is a field of afterimage dots; one large heart breathes
//                             with the piano's long notes
//   DROP B  CASCADE (+1)      the mesh doubles: a second layer, rotated, carries the counter-melody
//   OUTRO   TAPE STOP         motion slows with the tape, stops, then four nodes for S in D minor
//
// Acid green (the track accent, st.accent) is a deep tint or a 3–5 px detail inside the field;
// full strength only in the margins. Hazards stay hot pink (TrackVisualTheme).
import * as M from '../../render/motifs.js';
import * as S from '../../render/shapes.js';
import * as T from '../../render/lettering.js';
import * as V from '../../render/motion.js';
import { phaseGate, safeBloomRing, boundedAlpha, safeAccent, safeNum } from '../../render/creative-lib.js';
import { buildScore } from './score.js';

const { TAU, clamp, ease, lerp } = M;
// motifs.hash spans (−1, 1); this file wants [0, 1)
const hash = (a, b = 0, c = 0) => Math.abs(M.hash(a, b, c));
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const noteName = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);

// ------------------------------------------------------------------ score → song time
const scores = new WeakMap();
function music(tempo) {
  let m = scores.get(tempo);
  if (!m) {
    const at = pos => tempo.beatToSec(pos / 4), sc = buildScore(), D = sc.drums;
    const times = list => list.map(x => at(x.pos)).sort((a, b) => a - b);
    m = {
      notes: sc.melody.map(n => ({ t: at(n.pos), end: at(n.pos + n.len), midi: n.midi, name: noteName(n.midi) })),
      counter: sc.counter.map(n => ({ t: at(n.pos), end: at(n.pos + n.len), midi: n.midi })),
      kicks: times(D.kick), snares: times(D.snare.filter(x => !x.roll && !x.ghost)), ghosts: times(D.snare.filter(x => x.ghost)),
      rolls: times(D.snare.filter(x => x.roll)), crashes: times(D.crash),
      arps: times(sc.arp.filter(a => a.accent)), at: (bar, step = 0) => tempo.posToSec(bar, step),
    };
    m.noteTimes = m.notes.map(n => n.t);
    m.counterTimes = m.counter.map(n => n.t);
    scores.set(tempo, m);
  }
  return m;
}

// ------------------------------------------------------------------ the mesh
const meshes = new Map();
/** Jittered grid of nodes + edges to the nearest neighbours; cached per field size. */
function meshFor(rect) {
  const key = `${rect.w}x${rect.h}`;
  let mesh = meshes.get(key);
  if (mesh) return mesh;
  const cols = 5, rows = Math.max(6, Math.round(cols * rect.h / rect.w)), nodes = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const u = (i + 0.5 + (hash(i, j, 1) - 0.5) * 0.7) / cols, v = (j + 0.5 + (hash(i, j, 2) - 0.5) * 0.7) / rows;
    nodes.push({ x: rect.l + u * rect.w, y: rect.t + v * rect.h, u, v, i: nodes.length, order: hash(i, j, 3) });
  }
  const edges = [], seen = new Set();
  for (const a of nodes) {
    const near = nodes.filter(b => b !== a).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y)).slice(0, 3);
    for (const b of near) {
      const k = a.i < b.i ? `${a.i}-${b.i}` : `${b.i}-${a.i}`;
      if (!seen.has(k)) { seen.add(k); edges.push({ a, b, len: Math.hypot(b.x - a.x, b.y - a.y), order: hash(a.i, b.i, 4) }); }
    }
  }
  mesh = { nodes, edges, cols, rows };
  if (meshes.size > 8) meshes.clear();
  meshes.set(key, mesh);
  return mesh;
}
const nearestNode = (mesh, x, y) => mesh.nodes.reduce((best, n) => Math.hypot(n.x - x, n.y - y) < Math.hypot(best.x - x, best.y - y) ? n : best);
// the two-step anchors of the chart (A) in arena space — kicks fire from here
const ANCHORS = [[0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7]];

/** Hairline mesh. `found` (0..1) reveals edges in a fixed order, `wave` lights edges near a front. */
function drawMesh(k, mesh, { found = 1, alpha = 0.3, width = 1, wave = null, rot = 0, color = k.fg, dash = null }) {
  const { ctx } = k;
  ctx.save();
  if (rot) { ctx.translate(k.cx, k.cy); ctx.rotate(rot); ctx.translate(-k.cx, -k.cy); }
  ctx.strokeStyle = color; ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  for (const e of mesh.edges) {
    if (e.order > found) continue;
    let a = alpha;
    if (wave) {
      const d = (Math.hypot(e.a.x - wave.x, e.a.y - wave.y) + Math.hypot(e.b.x - wave.x, e.b.y - wave.y)) / 2;
      a += wave.amp * Math.max(0, 1 - Math.abs(d - wave.r) / 46);
    }
    ctx.globalAlpha = clamp(a * k.calm, 0, 1);
    ctx.beginPath(); ctx.moveTo(e.a.x, e.a.y); ctx.lineTo(e.b.x, e.b.y); ctx.stroke();
  }
  ctx.restore();
}
function drawNodes(k, mesh, { found = 1, size = 3, alpha = 0.7, fire = null, color = k.fg }) {
  const { ctx } = k;
  ctx.save(); ctx.fillStyle = color;
  for (const n of mesh.nodes) {
    if (n.order > found) continue;
    const f = fire ? fire(n) : 0, s = size + f * 5;
    ctx.globalAlpha = clamp((alpha + f * 0.5) * k.calm, 0, 1);
    ctx.fillRect(Math.round(n.x - s / 2), Math.round(n.y - s / 2), Math.round(s), Math.round(s));
    if (f > 0.4 && k.rich) { ctx.globalAlpha = f * 0.8 * k.calm; ctx.fillStyle = k.st.accent; ctx.fillRect(Math.round(n.x + s / 2 + 1), Math.round(n.y - s / 2), 3, 3); ctx.fillStyle = color; }
  }
  ctx.restore();
}
/** Kick wave from the two-step anchor nearest the beat. */
function kickWave(k, amp = 0.55) {
  const age = k.kick.age;
  if (!(age >= 0 && age < 0.5)) return null;
  const i = Math.max(0, k.kick.i) % 4, [u, v] = ANCHORS[i];
  return { x: k.rect.l + u * k.rect.w, y: k.rect.t + v * k.rect.h, r: age * k.span * 2.2, amp: amp * (1 - age / 0.5) * (k.motion ? 1 : 0.5) };
}

// ------------------------------------------------------------------ Vectorheart
/** Heart outline as N vector segments; `drawn` segments are visible (assembled by the melody). */
function heart(k, cx, cy, size, { drawn = 32, segs = 32, alpha = 1, width = 3, color = k.fg, nodes = true, gap = 0.18, pump = 0 }) {
  const { ctx } = k, s = size * (1 + pump) / 17;
  const pt = u => { const a = u * TAU; return [cx + 16 * Math.sin(a) ** 3 * s, cy - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s]; };
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.globalAlpha = alpha;
  for (let i = 0; i < Math.min(segs, Math.floor(drawn)); i++) {
    const [x0, y0] = pt((i + gap / 2) / segs), [x1, y1] = pt((i + 1 - gap / 2) / segs);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    if (nodes) { const [nx, ny] = pt(i / segs); ctx.fillRect(Math.round(nx - 2), Math.round(ny - 2), 4, 4); }
  }
  ctx.restore();
  return pt;
}

// ------------------------------------------------------------------ helpers
function readout(k, lines, x, y, { align = 'left', alpha = 0.7, color = k.fg } = {}) {
  lines.forEach((line, i) => M.micro(k.ctx, line, x, y + i * 11, { size: 7, align, alpha: alpha * k.calm, color, weight: 700 }));
}
function textEvent(k, text) {
  for (const e of k.effects) {
    if (e.type !== 'text' || e.text !== text) continue;
    const u = k.t - e.tHit, dur = (e.dur || 2) * k.spb;
    if (u >= 0 && u <= dur) return { u, life: u / dur, e };
  }
  return null;
}
const assemble = (u, seed, spread = 70) => (gi, pi) => {
  const order = hash(seed + gi * 13, pi, 5), q = clamp((u - order * 0.55) / 0.45, 0, 1);
  if (q <= 0) return null;
  const b = V.backOut(q, 2.2), j = 1 - b;
  return { dx: (hash(seed, gi, pi) - 0.5) * spread * j, dy: (hash(seed + 1, gi, pi) - 0.5) * spread * j, s: 0.35 + 0.65 * b };
};
/** Every chart text event drawn in NP GRID, composed by style. */
function chartType(k) {
  const { ctx, rect, t, fg, calm, spb } = k;
  for (const e of k.effects) {
    if (e.type !== 'text' || e.tHit > t) continue;
    const u = t - e.tHit, dur = (e.dur || 2) * spb;
    if (u > dur) continue;
    const life = u / dur, fade = life < 0.85 ? 1 : 1 - (life - 0.85) / 0.15;
    if (e.style === 'type' || e.style === 'scroll') {
      M.micro(ctx, e.text.slice(0, Math.floor(u * 26)), rect.l + 20, rect.t + 24, { size: 11, weight: 800, alpha: 0.95 * fade, color: fg });
      continue;
    }
    const size = T.fit(e.text, rect.h * (e.style === 'huge' ? 0.26 : 0.17), rect.w * 0.92, { aspect: 0.66 });
    const y = e.style === 'huge' ? k.cy - size / 2 : rect.t + rect.h * (e.style === 'fade' ? 0.62 : 0.1);
    const mode = e.style === 'split' || e.style === 'glitch' ? 'stencil' : e.style === 'fade' ? 'wire' : 'fill';
    const part = k.motion ? (e.style === 'glitch' || e.style === 'split'
      ? (gi, pi) => ({ dx: (hash(gi, pi, Math.floor(u * 30)) - 0.5) * 18 * (1 - life) })
      : assemble(u / spb, e.text.length)) : null;
    T.draw(ctx, e.text, k.cx, y, { size, aspect: 0.66, align: 'center', color: fg, alpha: (e.style === 'fade' ? 0.5 : 0.85) * fade * calm, mode, gap: 3, lineWidth: 1.5, part });
  }
}
/** Overload meters: two level columns in the margins, full-strength accent (outside the field). */
function meters(k, level) {
  const { ctx, rect, H } = k, cells = 18, ch = (rect.h - 20) / cells;
  for (const [x, seed] of [[3, 1], [k.W - 9, 2]]) {
    const lit = Math.round(cells * clamp(level * (0.82 + 0.18 * hash(seed, Math.floor(k.t * 12))), 0, 1));
    for (let c = 0; c < cells; c++) {
      ctx.globalAlpha = c < lit ? 0.95 : 0.15;
      ctx.fillStyle = c < lit ? k.st.accent : k.fg;
      ctx.fillRect(x, rect.b - 10 - (c + 1) * ch + 1, 6, ch - 2);
    }
  }
  ctx.globalAlpha = 1;
  M.micro(ctx, `OVR ${(level * 100).toFixed(0).padStart(3, '0')}%`, 12, Math.min(H - 4, rect.b + 12), { size: 7, weight: 800, alpha: 0.8, color: k.fg });
}
/** Melody drawn as a path of nodes (pitch → height) — the last notes of the window. */
function notePath(k, list, times, from, { count = 10, alpha = 0.9, color = k.fg, label = true }) {
  const { ctx, rect, t } = k, i1 = V.hits(times, t).i;
  if (i1 < 0) return;
  const i0 = Math.max(V.hits(times, from - 1e-6).i + 1, i1 - count + 1);
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.globalAlpha = alpha * k.calm;
  let prev = null;
  for (let i = i0; i <= i1; i++) {
    const n = list[i], x = rect.l + rect.w * (0.1 + 0.8 * (i - i0 + (count - (i1 - i0 + 1))) / Math.max(1, count - 1));
    const y = rect.t + rect.h * clamp(0.5 - (n.midi - 81) * 0.022, 0.12, 0.88);
    if (prev) { ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(x, y); ctx.stroke(); }
    const grow = k.motion ? V.backOut(clamp((t - n.t) / 0.18, 0, 1), 2) : 1, sz = 4 + 4 * grow;
    ctx.fillStyle = i === i1 ? k.st.accent : color;
    ctx.fillRect(Math.round(x - sz / 2), Math.round(y - sz / 2), Math.round(sz), Math.round(sz));
    if (label && i === i1 && n.name) M.micro(ctx, n.name, x + 8, y - 6, { size: 8, weight: 800, alpha: alpha * k.calm, color });
    prev = [x, y];
  }
  ctx.restore();
}

// ------------------------------------------------------------------ scenes
const SCENES = {
  intro(k) {
    const { rect, t, m, sec, barIn, fg } = k, mesh = meshFor(rect);
    const found = clamp(V.hits(m.noteTimes, t).i / 30, 0.04, 0.5);
    drawMesh(k, mesh, { found, alpha: 0.16, dash: [1, 4] });
    drawNodes(k, mesh, { found, size: 3, alpha: 0.55, fire: n => (barIn >= 4 && k.kick.age < 0.2 ? (1 - k.kick.age / 0.2) * (hash(n.i, k.kick.i) > 0.7 ? 1 : 0) : 0) });
    notePath(k, m.notes, m.noteTimes, sec.start, { count: 8, alpha: 0.85 });
    M.crosshair(k.ctx, k.cx, k.cy, 16, { gap: 5, alpha: 0.55 * k.calm, box: 2.5, color: fg });
    readout(k, [`SYNAPSE SCAN ${String(barIn + 1).padStart(2, '0')}/08`, `NODES ${Math.round(found * mesh.nodes.length)}/${mesh.nodes.length}`, 'MOTIF S  C# / E / G# / F#', barIn >= 4 ? 'BREAK  LP 420Hz' : 'BREAK  ----'], rect.l + 20, rect.t + 34);
    chartType(k);
  },

  build(k) {
    const { ctx, rect, t, m, barIn, span, fg } = k, mesh = meshFor(rect);
    const frozen = t >= m.at(16, 14), tt = frozen ? m.at(16, 14) : t;
    drawMesh(k, mesh, { found: 0.5 + 0.5 * clamp(barIn / 7, 0, 1), alpha: 0.2 + 0.03 * barIn });
    // arps travel along edges: one pulse per accent, on a deterministic edge
    const a = V.hits(m.arps, tt);
    for (let j = a.i; j >= 0 && tt - m.arps[j] < 0.35; j--) {
      const e = mesh.edges[Math.floor(hash(j, 5) * mesh.edges.length)], u = clamp((tt - m.arps[j]) / 0.3, 0, 1);
      const x = lerp(e.a.x, e.b.x, u), y = lerp(e.a.y, e.b.y, u);
      ctx.save(); ctx.globalAlpha = (1 - u) * k.calm; ctx.fillStyle = k.st.accent; ctx.fillRect(Math.round(x - 3), Math.round(y - 3), 6, 6); ctx.restore();
    }
    drawNodes(k, mesh, { size: 3, alpha: 0.6, fire: n => (k.kick.age < 0.15 ? (1 - k.kick.age / 0.15) * (hash(n.i, k.kick.i) > 0.6 ? 1 : 0) : 0) });
    // the heart is assembled: one segment per melody note of the build
    const n0 = V.hits(m.noteTimes, m.at(9) - 1e-6).i, drawn = V.hits(m.noteTimes, tt).i - n0;
    heart(k, k.cx, k.cy + span * 0.04, span * 0.3, { drawn, alpha: 0.85 * k.calm, width: 3, color: fg });
    if (frozen) {
      // pre-drop gap: the field holds still; a single accent bar marks the cut
      ctx.save(); ctx.fillStyle = k.st.accent; ctx.globalAlpha = 0.9; ctx.fillRect(rect.l, k.cy - 2, rect.w, 4); ctx.restore();
    }
    readout(k, [`OVERLOAD ${String(Math.round(clamp(barIn / 7, 0, 1) * 100)).padStart(3, '0')}%`, `REESE LP ${Math.round(260 + 1100 * clamp((barIn - 2) / 5.75, 0, 1))}Hz`, `HEART ${Math.max(0, drawn)}/32`], rect.l + 20, rect.t + 34);
    meters(k, 0.15 + 0.6 * clamp(barIn / 7, 0, 1));
    chartType(k);
  },

  'drop-a'(k) { drop(k, { layer2: false }); },
  'drop-b'(k) { drop(k, { layer2: true }); },

  switch(k) {
    const { ctx, rect, t, m, span, fg, barIn } = k, mesh = meshFor(rect);
    // heavy, slow: thick ink mesh, slabs fall on the half-speed kick
    drawMesh(k, mesh, { alpha: 0.22, width: 3 });
    const kk = k.kick;
    for (let j = kk.i; j >= 0 && t - m.kicks[j] < 1.2; j--) {
      const age = t - m.kicks[j], u = k.motion ? V.expoOut(clamp(age / 0.22, 0, 1)) : 1, fade = 1 - age / 1.2;
      const left = j % 2 === 0, w = rect.w * 0.34, x = left ? rect.l + rect.w * 0.08 : rect.r - rect.w * 0.08 - w;
      const y = rect.t + rect.h * (0.12 + 0.6 * hash(j, 8)) - (1 - u) * rect.h * 0.2;
      S.slab(ctx, x, y, w, rect.h * 0.08, 14, fg, 0.85 * fade * k.calm);
    }
    // the halftime snare: one heavy ring collapses into the centre node
    const sn = k.snare;
    if (sn.age >= 0 && sn.age < 0.6) M.arc(ctx, k.cx, k.cy, span * 0.42 * (1 - sn.age / 0.6), 0, TAU, { width: 6, alpha: 0.6 * k.calm, color: fg, dash: [10, 6] });
    S.halftone(ctx, rect.l, rect.b - rect.h * 0.22, rect.w, rect.h * 0.22, { cell: 9, color: fg, alpha: 0.18 * k.calm, from: 0.2, dpr: k.st.dpr });
    readout(k, ['HALFTIME  155 / 2', `BAR ${String(33 + barIn).padStart(2, '0')}  KICK 1 · SNARE 3`, 'REESE WOBBLE 3+3+2'], rect.l + 20, rect.t + 34);
    chartType(k);
  },

  break(k) {
    const { ctx, rect, t, m, span, fg, sec } = k, mesh = meshFor(rect);
    // afterimage: nodes only, faded, drifting very slowly
    ctx.save();
    for (const n of mesh.nodes) {
      const drift = k.motion ? Math.sin(t * 0.6 + n.i) * 3 : 0;
      ctx.globalAlpha = 0.25 * k.calm; ctx.fillStyle = fg; ctx.fillRect(Math.round(n.x + drift), Math.round(n.y), 2, 2);
    }
    ctx.restore();
    // one large heart breathes with the long piano notes
    const note = V.hits(m.noteTimes, t), breath = k.motion ? 0.04 * Math.exp(-Math.max(0, note.age) * 1.5) : 0;
    heart(k, k.cx, k.cy, span * 0.36, { alpha: 0.5 * k.calm, width: 2, color: fg, nodes: false, gap: 0.35, pump: breath });
    // the stretched motif: the current long note in wire letters
    const n = m.notes[Math.max(0, note.i)];
    if (n && n.t >= sec.start) {
      const size = T.fit('C#5', rect.h * 0.12, rect.w * 0.4);
      T.draw(ctx, n.name, k.cx, rect.b - size - 18, { size, align: 'center', color: fg, mode: 'wire', lineWidth: 1.5, alpha: 0.7 * k.calm });
    }
    readout(k, ['AFTERIMAGE', 'S x2  AUGMENTED', t >= m.at(47) ? 'PIVOT  A7 → D MINOR' : 'C# MINOR'], rect.l + 20, rect.t + 34);
    chartType(k);
  },

  outro(k) {
    const { ctx, rect, t, m, span, fg } = k, mesh = meshFor(rect);
    const stopA = m.at(66), stopB = m.at(66, 12), coda = m.at(67);
    if (t < stopA) { drop(k, { layer2: true, outro: true }); return; }
    if (t < stopB) {
      // tape stop: the last frame of the drop slows to nothing and sinks
      const u = (t - stopA) / (stopB - stopA), slow = (1 - u) ** 2;
      ctx.save(); ctx.translate(0, k.motion ? u * u * span * 0.2 : 0);
      drawMesh(k, mesh, { alpha: 0.35 * slow + 0.05 });
      heart(k, k.cx, k.cy, span * 0.3, { alpha: 0.8 * slow, width: 3, color: fg });
      ctx.restore();
      readout(k, ['TAPE STOP', `RATE ${(slow * 100).toFixed(0).padStart(3, '0')}%`], rect.l + 20, rect.t + 34);
      return;
    }
    if (t < coda) { readout(k, ['NO SIGNAL'], rect.l + 20, rect.t + 34, { alpha: 0.5 }); return; }
    // coda: S in D minor — four nodes, one per note, and nothing else
    const list = m.notes.filter(n => n.t >= coda);
    list.forEach((n, i) => {
      if (t < n.t) return;
      const x = rect.l + rect.w * (0.2 + i * 0.2), y = rect.t + rect.h * clamp(0.5 - (n.midi - 74) * 0.03, 0.2, 0.8);
      const g = k.motion ? V.backOut(clamp((t - n.t) / 0.25, 0, 1), 2) : 1;
      ctx.save(); ctx.fillStyle = i === list.length - 1 ? k.st.accent : fg; ctx.globalAlpha = k.calm;
      ctx.fillRect(Math.round(x - 5 * g), Math.round(y - 5 * g), Math.round(10 * g), Math.round(10 * g)); ctx.restore();
      M.micro(ctx, n.name, x + 10, y - 8, { size: 8, weight: 800, alpha: 0.85 * k.calm, color: fg });
    });
    chartType(k);
  },
};

function drop(k, { layer2, outro = false }) {
  const { ctx, rect, t, m, span, fg, sec, barIn } = k, mesh = meshFor(rect);
  const wave = kickWave(k, 0.6);
  drawMesh(k, mesh, { alpha: 0.24, wave });
  if (layer2) drawMesh(k, mesh, { alpha: 0.12, rot: 8 * M.DEG, dash: [3, 5], color: fg });
  drawNodes(k, mesh, { size: 3, alpha: 0.65, fire: wave ? n => Math.max(0, 1 - Math.abs(Math.hypot(n.x - wave.x, n.y - wave.y) - wave.r) / 30) * wave.amp * 1.6 : null });
  // the heart: complete, pumping on the kick (spring), cut on the snare
  const pump = k.motion ? V.kickBody(k.kick, 0.08) : 0;
  const cut = k.motion && k.snare.age >= 0 && k.snare.age < 0.12 ? (1 - k.snare.age / 0.12) * 10 : 0;
  ctx.save(); if (cut) ctx.translate(cut * (k.snare.i % 2 ? 1 : -1), 0);
  heart(k, k.cx, k.cy + span * 0.03, span * 0.3, { alpha: 0.72 * k.calm, width: 3, color: fg, pump });
  ctx.restore();
  if (layer2) {
    // the counter-melody draws a second heart in accent, offset — the overload doubles
    const ci = V.hits(m.counterTimes, t).i - V.hits(m.counterTimes, m.at(49) - 1e-6).i;
    heart(k, k.cx + span * 0.05, k.cy + span * 0.07, span * 0.3, { drawn: clamp(ci * 2, 0, 32), alpha: 0.85 * k.calm, width: 3, color: k.st.accent, nodes: false, pump });
  }
  // deep accent tint behind the burst of the hook (inside the field: deep tint only)
  const note = V.hits(m.noteTimes, t);
  if (note.age >= 0 && note.age < 0.25 && k.rich) {
    const n = m.notes[note.i], y = rect.t + rect.h * clamp(0.5 - (n.midi - 81) * 0.022, 0.12, 0.88);
    S.signalField(ctx, rect, k.W, k.H, c => c.rect(rect.l, y - 10, rect.w, 20), { alpha: (1 - note.age / 0.25) * k.calm, color: k.st.accent });
  }
  notePath(k, m.notes, m.noteTimes, sec.start, { count: 6, alpha: 0.6, label: true });
  const level = outro ? 1 : clamp(0.55 + barIn / 32 + (layer2 ? 0.2 : 0), 0, 1);
  meters(k, level);
  readout(k, [layer2 ? 'CASCADE  +1  D MINOR' : 'OVERLOAD  C# MINOR', `SYN ${String(V.hits(m.kicks, t).i + 1).padStart(4, '0')}`, `ERR ${String(V.hits(m.snares, t).i + 1).padStart(4, '0')}`], rect.l + 20, rect.t + 34);
  chartType(k);
}

function countIn(k) {
  const { rect, fg } = k, mesh = meshFor(rect);
  drawNodes(k, mesh, { size: 2, alpha: 0.3 });
  M.crosshair(k.ctx, k.cx, k.cy, 22, { gap: 6, alpha: 0.7, box: 3, color: fg });
  readout(k, ['SYNAPSE  HANDSHAKE', `${k.s.track.bpm} BPM / ${k.s.track.key}`], rect.l + 20, rect.t + 34);
}

/** The song ends on a composed poster: the restored heart, the name, the last note. */
function finalPoster(k) {
  const { ctx, rect, span, fg, t, s } = k, mesh = meshFor(rect);
  const u = k.motion ? ease(Math.max(0, t - s.track.clearAt) / 0.8) : 1;
  drawMesh(k, mesh, { alpha: 0.18 * u });
  heart(k, k.cx, k.cy - span * 0.04, span * 0.3, { drawn: 32 * u, alpha: 1, width: 4, color: fg });
  ctx.save(); ctx.fillStyle = k.st.accent; ctx.globalAlpha = u; ctx.fillRect(k.cx - 6, k.cy - span * 0.04 - 6, 12, 12); ctx.restore();
  const size = T.fit('SYNAPTIC', rect.h * 0.11, rect.w * 0.8, { aspect: 0.66 });
  T.draw(ctx, 'SYNAPTIC', k.cx, rect.t + rect.h * 0.06, { size, aspect: 0.66, align: 'center', color: fg, alpha: u });
  T.draw(ctx, 'ERROR', k.cx, rect.t + rect.h * 0.06 + size + 8, { size, aspect: 0.66, align: 'center', color: fg, mode: 'stencil', gap: 3, alpha: u });
  S.cropMarks(ctx, rect.l + 8, rect.t + 8, rect.w - 16, rect.h - 16, 18, { width: 2, color: fg, alpha: 0.8 * u, out: 0 });
  readout({ ...k, calm: 1 }, ['TR.02  SYNAPTIC ERROR', 'SYNAPSE RESTORED', 'LAST NOTE D5  01:43.7'], rect.r - 12, rect.b - 44, { align: 'right', alpha: u });
  chartType(k);
}

export const presentation = {
  invertAt: [57, 0],
  ownsText: true,
  scheme: sec => (sec?.id === 'switch' ? 'paper' : 'dark'),
  transitions: {
    build: { beats: 1, mask: 'diagonal' },
    'drop-a': { beats: 0.5, mask: 'blinds' },
    switch: { beats: 1, mask: 'type', word: 'HALF' },
    break: { beats: 1.5, mask: 'iris' },
    'drop-b': { beats: 0.5, mask: 'blinds' },
  },
  furniture: sec => ({ intro: 1, build: 0.85, 'drop-a': 0.5, switch: 0.8, break: 0.9, 'drop-b': 0.4, outro: 0.8 }[sec?.id] ?? 1),
  draw(ctx, rect, t, s, beat, space, effects, st, sec = st?.section) {
    if (!st) return;
    const sch = st.scheme, m = music(s.track.tempo);
    const k = {
      ctx, rect, t, s, beat, st, m, sch, fg: sch.fg, bg: sch.bg, W: st.W, H: st.H, cx: st.cx, cy: st.cy,
      span: Math.min(rect.w, rect.h), calm: st.calm, motion: st.motion, rich: st.rich, low: st.low, spb: st.spb,
      effects, kick: V.hits(m.kicks, t), snare: V.hits(m.snares, t),
    };
    ctx.save();
    if (t < 0) countIn(k);
    else if (!sec || t >= s.track.clearAt) finalPoster(k);
    else {
      const local = t - sec.start, len = sec.end - sec.start;
      Object.assign(k, { sec, local, p: clamp(local / len, 0, 1), barIn: Math.min(sec.to - sec.from, Math.floor(local / (st.spb * 4))) });
      SCENES[sec.id]?.(k);
    }
    ctx.restore();
  },
  onResonance(ctx, rect, t, st, events = []) {
    if (!ctx || !rect || !st || !events?.length) return false;
    const fg = st.scheme?.fg ?? M.PAPER;
    const bg = st.scheme?.bg ?? M.INK;
    const acid = safeAccent(st.accent ?? '#B6FF2E', bg, fg, 3);
    const calm = safeNum(st.calm, 1);
    const motion = st.motion !== false;
    const low = Boolean(st.low);
    const slice = events.slice(-6);
    for (let i = 0; i < slice.length; i++) {
      const ev = slice[i];
      if (!ev || ev.isHit || !ev.isPositive) continue;
      const age = Math.max(0, t - safeNum(ev.t, t));
      const life = age / (ev.action === 'phase' ? 0.54 : 0.34);
      if (life < 0 || life >= 1) continue;
      const env = (1 - life) * (1 - life);
      const px = safeNum(ev.px, rect.l + safeNum(ev.x, 0.5) * rect.w);
      const py = safeNum(ev.py, rect.t + safeNum(ev.y, 0.5) * rect.h);
      const r = (ev.action === 'phase' ? 28 : 14) + (motion ? 16 * life : 3);
      const alpha = boundedAlpha(0.32 * env * calm, 0.36);

      safeBloomRing(ctx, px, py, r, {
        color: acid, accent: fg, bg, alpha, maxAlpha: 0.36, rings: ev.action === 'phase' ? 2 : 1, reducedMotion: !motion, low,
      });
      if (!low) {
        phaseGate(ctx, px, py, r * 0.72, {
          sides: ev.action === 'trace' || ev.action === 'trace-point' ? 6 : 4,
          progress: 1 - life * 0.15,
          rot: motion ? life * 0.5 : 0,
          color: fg,
          accent: acid,
          alpha: boundedAlpha(alpha * 0.85, 0.3),
          ticks: false,
          reducedMotion: !motion,
        });
      }
      if (!low && i > 0 && slice[i - 1]?.isPositive) {
        const prev = slice[i - 1];
        const ppx = safeNum(prev.px, rect.l + safeNum(prev.x, 0.5) * rect.w);
        const ppy = safeNum(prev.py, rect.t + safeNum(prev.y, 0.5) * rect.h);
        if (Math.hypot(px - ppx, py - ppy) < Math.min(rect.w, rect.h) * 0.55) {
          ctx.save();
          ctx.strokeStyle = acid;
          ctx.lineWidth = 1;
          ctx.globalAlpha = boundedAlpha(alpha * 0.45, 0.22);
          ctx.setLineDash([4, 5]);
          ctx.beginPath(); ctx.moveTo(ppx, ppy); ctx.lineTo(px, py); ctx.stroke();
          ctx.restore();
        }
      }
    }
    return false;
  },
};
