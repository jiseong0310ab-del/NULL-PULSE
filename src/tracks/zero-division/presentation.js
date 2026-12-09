// TRACK 04 — ZERO DIVISION : art direction "RECURSIVE FRACTURE".
//
// Swiss grid, black ground, white hairlines, one electric blue (#2F5BFF, the track accent). The
// field is a number being divided: it is cut in half, in quarters, recursively into one corner,
// re-cut into the odd groups of 7/8 and 5/8, emptied to nothing, then put back together while the
// motif S (D–F–A–G) gathers. Each section changes the structure, not the colour:
//
//   INIT       DIVIDEND      one blue point (AFTERLIGHT's D6); each split-piano note draws its own
//                            line across the field at its own octave; the ÷ assembles at bar 7
//   QUOTIENT   ONE CUT       every kick cuts the field in two (axis by bar); the halves part and
//                            close; the hook is set as a cut piano roll — lead calls, piano answers
//   REMAINDER  LONG DIVISION the rising line is a staircase of held cells; the glass arpeggio
//                            runs along it; stutters repeat the bar grid at ½, ¼, ⅛ (recursion)
//   DIVIDE     RECURSION     each kick adds one level of a quadtree spiralling into a corner;
//                            the snare takes the deepest cell; impacts redraw every cut at once
//   DIVISION   ODD GROUPS    the field is re-cut into the meter: 7/8 = 3+2+2, 5/8 = 3+2 bands,
//                            the current group marked; ratchets tick; the last bar collapses
//   NULL       x ÷ 0         one line, the eroding split S as dots, a wire zero; nothing moves
//                            without a note
//   ZERO       REASSEMBLY    drop B runs the recursion backwards: 4 → 2 → 1 → 0 cuts over 85–88;
//                            on bar 88 the four notes of S bring the four pieces of the ÷ home
//   OUTRO      ONE D         the ÷ closes into one point (the D that leads into FALSE MEMORY)
//
// Readability and safety rules:
//   - Electric blue is the colour of SAFE things in play (PULSE SYNC notes, OPEN-cell brackets), so
//     inside the field the scene uses it only as small solid details (points, 3 px edges, labels),
//     never as a bracket and never as a large fill. Cell fills are white at ≤ 7 % alpha.
//   - Background cuts are hairlines ≤ 30 % alpha: a hazard (hot pink, solid) is never mistaken for
//     scenery. Nothing is full-screen; no inversion, no strobe (no `invertAt`); every change is a
//     line drawn or a cell tinted, so the luminance step per beat stays small.
//   - Reduced motion: cuts are drawn whole (no growing, parting or sliding), transitions fade.
//     Low spec: recursion stops at two levels, the piano roll and arpeggio points are skipped.
// Every bar/beat comes from the tempo map (st.d = tempo.describe(t)): DIVISION is 7/8 + 5/8, so a
// "bar = 4 beats" shortcut is never used here.
import * as M from '../../render/motifs.js';
import * as S from '../../render/shapes.js';
import * as T from '../../render/lettering.js';
import * as V from '../../render/motion.js';
import { phaseGate, telemetryTicks, safeBloomRing, boundedAlpha, safeAccent, safeNum } from '../../render/creative-lib.js';
import { buildScore } from './score.js';

const { TAU, clamp, ease, lerp } = M;
const hash = (a, b = 0, c = 0) => Math.abs(M.hash(a, b, c));
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const noteName = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);

// ------------------------------------------------------------------ score → song time
const scores = new WeakMap();
function music(tempo) {
  let m = scores.get(tempo);
  if (m) return m;
  const sc = buildScore(), D = sc.drums, at = pos => tempo.beatToSec(pos / 4);
  const times = list => list.map(x => at(x.pos)).sort((a, b) => a - b);
  m = {
    notes: sc.melody.map(n => ({ t: at(n.pos), end: at(n.pos + n.len), midi: n.midi, name: noteName(n.midi), pos: n.pos, len: n.len })),
    piano: sc.piano.filter(n => n.split || n.reassembled).map(n => ({ t: at(n.pos), end: at(n.pos + n.len), midi: n.midi, slot: n.slot ?? 0, crush: n.crush ?? 0, ratchet: !!n.ratchet, reassembled: !!n.reassembled, pos: n.pos }))
      .sort((a, b) => a.t - b.t),
    arps: sc.arp.map(n => ({ t: at(n.pos), midi: n.midi, pos: n.pos })),
    chords: sc.chords.map(c => ({ t: at(c.pos), name: c.name })),
    kicks: times(D.kick), snares: times(D.snare.filter(x => !x.roll && !x.ghost)), rolls: times(D.snare.filter(x => x.roll)),
    crashes: times(D.crash),
    impacts: sc.fx.impacts.map(x => ({ t: at(x.pos), size: x.size })).sort((a, b) => a.t - b.t),
    stutters: sc.fx.stutters.map(x => ({ t0: at(x.from), t1: at(x.to), depth: x.depth ?? 2 })),
    collapse: sc.fx.collapse ? { t0: at(sc.fx.collapse.from), t1: at(sc.fx.collapse.to) } : null,
    odd: sc.motif.odd, S: sc.motif.S,
    at: (bar, step = 0) => tempo.posToSec(bar, step),
  };
  m.noteTimes = m.notes.map(n => n.t);
  m.pianoTimes = m.piano.map(n => n.t);
  m.arpTimes = m.arps.map(n => n.t);
  m.chordTimes = m.chords.map(c => c.t);
  m.impactTimes = m.impacts.map(x => x.t);
  scores.set(tempo, m);
  return m;
}

// ------------------------------------------------------------------ primitives
function hair(ctx, x1, y1, x2, y2, { alpha = 0.2, color = '#fff', width = 1 } = {}) {
  if (alpha <= 0.004) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
}
function box(ctx, x, y, w, h, { fill = null, stroke = null, alpha = 1, width = 1 } = {}) {
  if (alpha <= 0.004 || w <= 0 || h <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha;
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
  ctx.restore();
}
/**
 * The division sign. `parts` (0..4) brings the four pieces in, in the order of S (D F A G):
 * upper point, left half of the bar, right half of the bar, lower point. `open` parts the halves.
 */
function divSign(ctx, cx, cy, size, { color = '#fff', dot = color, alpha = 1, parts = 4, open = 0, arrive = 1, solid = false } = {}) {
  if (alpha <= 0.004 || size <= 1) return;
  const bh = Math.max(2, size * 0.13), r = size * 0.11, dy = size * 0.36, half = size / 2;
  const off = (1 - arrive) * size * 0.6;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.lineWidth = 1.5;
  // inside the field the sign is drawn open (outline + a faint fill) with square points, so it
  // never reads as a solid beam or as a round PULSE SYNC note; `solid` is for the final poster
  const point = y => {
    ctx.fillStyle = dot;
    if (solid) { ctx.beginPath(); ctx.arc(cx, y, r, 0, TAU); ctx.fill(); return; }
    const q = Math.max(3, r * 0.9); ctx.fillRect(cx - q / 2, y - q / 2, q, q);
  };
  const slab = x => {
    if (solid) { ctx.fillStyle = color; ctx.fillRect(x, cy - bh / 2, half, bh); return; }
    ctx.save(); ctx.globalAlpha *= 0.12; ctx.fillStyle = color; ctx.fillRect(x, cy - bh / 2, half, bh); ctx.restore();
    ctx.strokeStyle = color; ctx.strokeRect(x + 0.75, cy - bh / 2 + 0.75, half - 1.5, bh - 1.5);
  };
  if (parts >= 1) point(cy - dy - (parts === 1 ? off : 0));
  if (parts >= 2) slab(cx - half - open - (parts === 2 ? off : 0));
  if (parts >= 3) slab(cx + open + (parts === 3 ? off : 0));
  if (parts >= 4) point(cy + dy + (parts === 4 ? off : 0));
  ctx.restore();
}
function readout(k, lines, x, y, { align = 'left', alpha = 0.7, color = k.fg } = {}) {
  lines.forEach((line, i) => M.micro(k.ctx, line, x, y + i * 11, { size: 7, align, alpha: alpha * k.calm, color, weight: 700 }));
}
const fx = rect => u => rect.l + u * rect.w;
const fy = rect => v => rect.t + v * rect.h;
/** Height of a pitch inside the field (one semitone ≈ 1.6 %), D5 at the middle. */
const pitchY = (rect, midi, centre = 74) => rect.t + rect.h * clamp(0.5 - (midi - centre) * 0.016, 0.06, 0.94);

/**
 * Recursive quadtree into one corner: level i cuts the current cell with a cross and descends
 * into quadrant (seed + i) of TL, TR, BR, BL — a spiral of divisions. Returns the cells, deepest last.
 */
function spiral(depth, seed) {
  const order = [[0, 0], [1, 0], [1, 1], [0, 1]];
  let c = [0, 0, 1, 1];
  const cells = [c];
  for (let i = 0; i < depth; i++) {
    const [x0, y0, x1, y1] = c, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, [qx, qy] = order[(seed + i) % 4];
    c = [qx ? mx : x0, qy ? my : y0, qx ? x1 : mx, qy ? y1 : my];
    cells.push(c);
  }
  return cells;
}
/** Draw the cuts of a spiral; the newest level grows from its centre over `grow` (0..1). */
function drawSpiral(k, cells, { alpha = 0.26, grow = 1, gap = 0 } = {}) {
  const { ctx, rect } = k, X = fx(rect), Y = fy(rect);
  for (let i = 0; i < cells.length - 1; i++) {
    const [x0, y0, x1, y1] = cells[i], mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const g = i === cells.length - 2 ? grow : 1, a = alpha * (1 - i * 0.12);
    const hw = (x1 - x0) / 2 * g, hh = (y1 - y0) / 2 * g;
    hair(ctx, X(mx - hw), Y(my) + gap, X(mx + hw), Y(my) + gap, { alpha: a, color: k.fg, width: i ? 1 : 1.5 });
    hair(ctx, X(mx) + gap, Y(my - hh), X(mx) + gap, Y(my + hh), { alpha: a, color: k.fg, width: i ? 1 : 1.5 });
    // a 3 px blue tick where the cut meets its parent's edge (the "remainder" mark)
    if (!k.low) box(ctx, X(mx) - 1.5, Y(y0), 3, 5, { fill: k.accent, alpha: 0.8 * a / alpha });
  }
}
/** The bar's steps as a grid (`n` columns), repeated recursively at ½, ¼, ⅛ during a stutter. */
function stutterGrid(k, depth, u, alpha) {
  const { ctx, rect } = k;
  for (let level = 0; level <= depth; level++) {
    const n = 2 ** (level + 1), a = alpha * (1 - level / (depth + 1.5));
    const h = rect.h * 0.04 / (level + 1), y = rect.t + 10 + level * 9;
    for (let i = 0; i < n; i++) {
      const x = rect.l + rect.w * i / n;
      box(ctx, x + 1, y, rect.w / n - 2, h, { stroke: k.fg, alpha: a });
      if (Math.floor(u * n) === i) box(ctx, x + 1, y, rect.w / n - 2, h, { fill: k.fg, alpha: a * 0.6 });
    }
  }
}
/** Meter groups of the current DIVISION bar as fractions of the bar: 7/8 → 6:4:4, 5/8 → 6:4. */
function groupsOf(m, beats) {
  const steps = Math.round(beats * 4), list = steps === 14 ? m.odd['7/8'] : steps === 10 ? m.odd['5/8'] : [4, 4, 4, 4];
  let acc = 0;
  return list.map(len => { const g = { from: acc / steps, to: (acc + len) / steps, len }; acc += len; return g; });
}

// ------------------------------------------------------------------ scenes
const SCENES = {
  /** 1–8 DIVIDEND: one point, then each split note draws its own line. */
  init(k) {
    const { ctx, rect, t, m, cx, cy, d } = k;
    const p = V.hits(m.pianoTimes, t);
    // each split note: a hairline across the field at its octave, growing from the point
    for (let i = p.i; i >= 0 && i > p.i - 8; i--) {
      const n = m.piano[i], age = t - n.t;
      if (age < 0 || age > 4 * k.spb) break;
      const y = pitchY(rect, n.midi), g = k.motion ? V.expoOut(age / 0.25) : 1, fade = 1 - ease(age / (4 * k.spb));
      hair(ctx, cx - rect.w / 2 * g, y, cx + rect.w / 2 * g, y, { alpha: 0.3 * fade, color: k.fg });
      box(ctx, rect.l + 4, y - 1.5, 10, 3, { fill: k.accent, alpha: 0.9 * fade });
      M.micro(ctx, noteName(n.midi), rect.l + 18, y - 3, { size: 7, alpha: 0.6 * fade, color: k.fg, weight: 700 });
    }
    // the point (AFTERLIGHT's D6) splits on each note and comes back together
    const sp = k.motion ? Math.max(0, V.spring(p.age, 4, 6)) * 10 + (p.age < 0.1 ? (1 - p.age / 0.1) * 6 : 0) : 0;
    const form = clamp((t - m.at(7)) / (2 * 4 * k.spb), 0, 1);
    if (form <= 0) {
      S.disc(ctx, cx - sp, cy, 4, k.accent, 0.95); if (sp > 0.5) S.disc(ctx, cx + sp, cy, 4, k.accent, 0.95);
    } else divSign(ctx, cx, cy, Math.min(rect.w, rect.h) * 0.16, { color: k.fg, dot: k.accent, alpha: 0.85, parts: 1 + Math.floor(form * 3.999), arrive: k.motion ? ease((form * 4) % 1 * 1.4) : 1 });
    // half-time pulse from bar 5: the vertical cut breathes on the kick
    if (d.bar >= 5) { const kk = k.kick, a = kk.age < 0.4 ? 0.28 * (1 - kk.age / 0.4) : 0; hair(ctx, cx, rect.t, cx, rect.b, { alpha: 0.06 + a, color: k.fg }); }
    readout(k, ['INIT  ·  DIVIDEND', 'D6  ←  AFTERLIGHT', `S = D  F  A  G   ·   SPLIT ${p.i >= 0 ? m.piano[p.i].slot + 1 : 0}/4`], rect.l + 16, rect.t + 26);
  },

  /** 9–24 ONE CUT: the kick halves the field; the hook is set as a cut piano roll. */
  quotient(k) {
    const { ctx, rect, t, m, d } = k;
    const vertical = d.bar % 2 === 1, kk = k.kick;
    const part = k.motion ? (kk.age < 0.3 ? 8 * (1 - V.expoOut(kk.age / 0.3)) : 0) + Math.max(0, V.anticipate(kk.next)) : 0;
    const X = fx(rect), Y = fy(rect);
    if (vertical) {
      box(ctx, rect.l + 6 - part, rect.t + 6, rect.w / 2 - 9, rect.h - 12, { stroke: k.fg, alpha: 0.16 });
      box(ctx, k.cx + 3 + part, rect.t + 6, rect.w / 2 - 9, rect.h - 12, { stroke: k.fg, alpha: 0.16 });
      hair(ctx, k.cx, rect.t, k.cx, rect.b, { alpha: 0.18 + (kk.age < 0.2 ? 0.2 * (1 - kk.age / 0.2) : 0), color: k.fg, width: 1.5 });
    } else {
      box(ctx, rect.l + 6, rect.t + 6 - part, rect.w - 12, rect.h / 2 - 9, { stroke: k.fg, alpha: 0.16 });
      box(ctx, rect.l + 6, k.cy + 3 + part, rect.w - 12, rect.h / 2 - 9, { stroke: k.fg, alpha: 0.16 });
      hair(ctx, rect.l, k.cy, rect.r, k.cy, { alpha: 0.18 + (kk.age < 0.2 ? 0.2 * (1 - kk.age / 0.2) : 0), color: k.fg, width: 1.5 });
    }
    // the cut piano roll: this bar's lead (call) or piano (answer), x = step in the bar
    if (!k.low) {
      const barT0 = m.at(d.bar), barT1 = m.at(d.bar + 1), span = barT1 - barT0;
      const lead = m.notes.filter(n => n.t >= barT0 && n.t < barT1);
      const line = lead.length ? lead.map(n => ({ ...n, w: (n.end - n.t) / span })) : m.piano.filter(n => n.t >= barT0 && n.t < barT1 && !n.ratchet).map(n => ({ ...n, midi: 62 + (((n.midi - 62) % 24) + 24) % 24, w: 0.08 }));
      for (const n of line) {
        const x = X(0.08 + 0.84 * (n.t - barT0) / span), y = pitchY(rect, n.midi, 76), w = Math.max(6, rect.w * 0.84 * n.w - 3), on = t >= n.t;
        box(ctx, x, y - 4, w, 8, { stroke: k.fg, alpha: on ? 0.45 : 0.14 });
        if (on && t < (n.end ?? n.t + 0.2)) box(ctx, x, y - 4, w, 3, { fill: k.accent, alpha: 0.9 });
      }
    }
    const chord = m.chords[Math.max(0, V.hits(m.chordTimes, t).i)]?.name ?? 'Dm';
    readout(k, ['QUOTIENT  ·  ONE CUT', `${vertical ? 'x' : 'y'} = 1/2   ·   ${chord}`, `CUT ${String(V.hits(m.kicks, t).i - V.hits(m.kicks, m.at(9) - 1e-3).i).padStart(3, '0')}`], rect.l + 16, rect.t + 26);
  },

  /** 25–32 LONG DIVISION: the rising line as held cells; stutters repeat the grid. */
  remainder(k) {
    const { ctx, rect, t, m, d, sec } = k;
    const barIn = d.bar - sec.from, X = fx(rect);
    // staircase: one held cell per bar, rising with the line
    const cw = rect.w * 0.84 / 8;
    for (let b = 0; b <= barIn; b++) {
      const n = m.notes.find(x => x.t >= m.at(sec.from + b) - 1e-3 && x.t < m.at(sec.from + b + 1));
      if (!n) continue;
      const x = X(0.08) + b * cw, y = pitchY(rect, n.midi, 76), now = b === barIn;
      const fill = now ? clamp((t - n.t) / Math.max(0.01, n.end - n.t), 0, 1) : 1;
      box(ctx, x + 2, y - 7, cw - 4, 14, { stroke: k.fg, alpha: now ? 0.6 : 0.3 });
      box(ctx, x + 2, y - 7, (cw - 4) * fill, 3, { fill: k.accent, alpha: 0.9 });
      hair(ctx, x + cw / 2, y + 7, x + cw / 2, rect.b - 8, { alpha: 0.1, color: k.fg });
      if (now) M.micro(ctx, n.name, x + cw / 2, y - 12, { size: 7, align: 'center', alpha: 0.75, color: k.fg, weight: 700 });
    }
    // long-division bracket: the remainder, written like a sum
    const bx = rect.l + 16, by = rect.t + 64;
    hair(ctx, bx, by, bx + rect.w * 0.36, by, { alpha: 0.5, color: k.fg });
    hair(ctx, bx, by, bx, by + 30, { alpha: 0.5, color: k.fg });
    M.micro(ctx, `${String(barIn + 1).padStart(2, '0')} ÷ 08   R ${8 - barIn - 1}`, bx + 6, by + 14, { size: 8, alpha: 0.7, color: k.fg, weight: 800 });
    // glass arpeggio: points along the stair
    if (!k.low) {
      const a = V.hits(m.arpTimes, t);
      for (let i = a.i; i >= 0 && i > a.i - 10; i--) {
        const n = m.arps[i], age = t - n.t;
        if (age > 0.6) break;
        const x = X(0.08) + (barIn + (i % 8) / 8) * cw, y = pitchY(rect, n.midi, 82);
        box(ctx, x - 1.5, y - 1.5, 3, 3, { fill: k.fg, alpha: 0.7 * (1 - age / 0.6) });
      }
    }
    // stutter: the bar grid repeats itself at ½, ¼, ⅛ (recursion), no flashing
    const st = m.stutters.find(x => t >= x.t0 && t < x.t1);
    if (st) stutterGrid(k, k.low ? 1 : st.depth, (t - st.t0) / (st.t1 - st.t0), 0.35);
    // the roll (bar 32): the field's grid closes in to 1/32
    const r = V.hits(m.rolls, t);
    if (d.bar === 32 && r.i >= 0) {
      const n = clamp(2 ** (2 + Math.floor((t - m.at(32)) / (k.spb))), 4, k.low ? 8 : 32);
      for (let i = 1; i < n; i++) hair(ctx, X(i / n), rect.t, X(i / n), rect.b, { alpha: 0.08 + 0.1 * (i % 2 ? 0 : 1), color: k.fg });
    }
    readout(k, ['REMAINDER  ·  LONG DIVISION', `BAR ${barIn + 1}/8   ·   ${d.bar >= 29 ? 'ARP x2' : 'ARP'}`], rect.l + 16, rect.t + 26);
  },

  /** 33–48 RECURSION: a level per kick, spiralling into a corner; the snare takes the deepest cell. */
  divide(k) { recursion(k, { label: 'DIVIDE  ·  RECURSION', from: 33 }); },

  /** 49–64 ODD GROUPS: the field is re-cut into the meter of each bar. */
  division(k) {
    const { ctx, rect, t, m, d } = k;
    const groups = groupsOf(m, d.beats), X = fx(rect), u = clamp((d.beatFloat - k.s.track.tempo.barStartBeat(d.bar)) / d.beats, 0, 1);
    const collapse = m.collapse && t >= m.collapse.t0 ? clamp((t - m.collapse.t0) / (m.collapse.t1 - m.collapse.t0), 0, 1) : 0;
    const squeeze = x => lerp(x, 0.5, k.motion ? ease(collapse) : collapse > 0.5 ? 1 : 0);
    const barAge = t - m.at(d.bar), slide = k.motion ? (1 - V.expoOut(barAge / 0.18)) * 10 : 0;
    groups.forEach((g, i) => {
      const x0 = X(squeeze(g.from)), x1 = X(squeeze(g.to)), cur = u >= g.from && u < g.to;
      if (i) hair(ctx, x0 + slide, rect.t, x0 + slide, rect.b, { alpha: 0.3, color: k.fg, width: 1.5 });
      if (cur) {
        box(ctx, x0 + 2, rect.t + 2, x1 - x0 - 4, rect.h - 4, { fill: k.fg, alpha: 0.05 * (1 - collapse) });
        box(ctx, x0 + 2, rect.t + 2, (x1 - x0 - 4) * clamp((u - g.from) / (g.to - g.from), 0, 1), 3, { fill: k.accent, alpha: 0.9 });
      }
      M.micro(ctx, String(g.len / 2), (x0 + x1) / 2, rect.b - 10, { size: 9, align: 'center', alpha: (cur ? 0.85 : 0.4) * (1 - collapse), color: k.fg, weight: 800 });
    });
    // ratchets: the re-struck piano slot ticks along the top
    const p = V.hits(m.pianoTimes, t);
    for (let i = p.i; i >= 0 && i > p.i - 6; i--) {
      const n = m.piano[i], age = t - n.t;
      if (age > 0.35) break;
      const x = X(0.1 + 0.8 * hash(n.pos, 3)), a = 0.7 * (1 - age / 0.35);
      hair(ctx, x, rect.t + 8, x, rect.t + 22, { alpha: a, color: n.ratchet ? k.accent : k.fg, width: n.ratchet ? 3 : 1 });
    }
    // the hook: current lead note as a label in its group
    const nh = V.hits(m.noteTimes, t);
    if (nh.i >= 0 && t < m.notes[nh.i].end) {
      const n = m.notes[nh.i], y = pitchY(rect, n.midi, 76), g = groups.find(g => u >= g.from && u < g.to) ?? groups[0];
      const x = X(squeeze((g.from + g.to) / 2));
      box(ctx, x - 12, y - 1.5, 24, 3, { fill: k.accent, alpha: 0.85 * (1 - collapse) });
      M.micro(ctx, n.name, x, y - 6, { size: 7, align: 'center', alpha: 0.6 * (1 - collapse), color: k.fg, weight: 700 });
    }
    const sig = Math.round(d.beats * 2) + '/8', parts = groups.map(g => g.len / 2).join('+');
    readout(k, ['DIVISION  ·  ODD GROUPS', `${sig}  =  ${parts}`, `BAR ${d.bar - 48}/16`], rect.l + 16, rect.t + 34);
  },

  /** 65–72 x ÷ 0: one line, the eroding split S, a wire zero. */
  null(k) {
    const { ctx, rect, t, m, cx, cy, span } = k;
    hair(ctx, rect.l + 12, cy, rect.r - 12, cy, { alpha: 0.35, color: k.fg });
    const size = span * 0.42;
    T.draw(ctx, '0', cx, cy - size / 2, { size, aspect: 0.72, align: 'center', color: k.fg, mode: 'wire', lineWidth: 1, alpha: 0.1 * k.calm });
    const p = V.hits(m.pianoTimes, t);
    for (let i = p.i; i >= 0 && i > p.i - 8; i--) {
      const n = m.piano[i], age = t - n.t;
      if (age > 6 * k.spb) break;
      const fade = 1 - ease(age / (6 * k.spb)), x = rect.l + rect.w * (0.2 + 0.2 * n.slot), y = pitchY(rect, n.midi, 74);
      const px = 3 + 2 * n.crush; // the bit-crush shows as coarser points
      box(ctx, x - px / 2, y - px / 2, px, px, { fill: i === p.i ? k.accent : k.fg, alpha: 0.85 * fade });
      hair(ctx, x, y, x, cy, { alpha: 0.18 * fade, color: k.fg });
    }
    const remain = new Set(m.piano.filter(n => n.t >= m.at(k.d.bar) && n.t < m.at(k.d.bar + 1)).map(n => n.slot)).size;
    readout(k, ['NULL  ·  x ÷ 0', `S  ${'■'.repeat(remain)}${'□'.repeat(Math.max(0, 4 - remain))}`, 'NO PULSE'], rect.l + 16, rect.t + 26);
  },

  /** 73–92 REASSEMBLY: the recursion runs backwards and S brings the ÷ home. */
  zero(k) {
    const { t, m, d, rect, cx, cy, span, ctx } = k;
    // cuts left: 4 (73–84) → 2 (85) → 1 (86) → 0.5 (87: one line) → 0 (88: whole)
    const maxDepth = d.bar < 85 ? 4 : d.bar === 85 ? 2 : d.bar === 86 ? 1 : 0;
    if (d.bar < 88) recursion(k, { label: d.bar < 85 ? 'ZERO  ·  DROP B' : 'ZERO  ·  REASSEMBLY', from: 73, maxDepth, line: d.bar === 87 });
    const sAt = m.piano.filter(n => n.reassembled).map(n => n.t);
    if (d.bar >= 88 && sAt.length) {
      const parts = V.hits(sAt, t).i + 1, last = sAt[Math.max(0, parts - 1)];
      const size = span * 0.36, kk = k.kick, breathe = k.motion && d.bar >= 89 ? 1 + 0.03 * Math.max(0, V.spring(kk.age, 4, 9)) : 1;
      divSign(ctx, cx, cy, size * breathe, { color: k.fg, dot: k.accent, alpha: 0.9, parts: d.bar > 88 ? 4 : parts, arrive: k.motion && d.bar === 88 ? V.expoOut((t - last) / 0.2) : 1 });
      const S4 = ['D', 'F', 'A', 'G'];
      S4.forEach((name, i) => M.micro(ctx, name, cx - 36 + i * 24, cy + size * 0.62, { size: 9, align: 'center', alpha: (i < parts || d.bar > 88 ? 0.85 : 0.2) * k.calm, color: i < parts || d.bar > 88 ? k.fg : k.fg, weight: 800 }));
      box(ctx, rect.l + 8, rect.t + 8, rect.w - 16, rect.h - 16, { stroke: k.fg, alpha: 0.22 });
      readout(k, ['ZERO  ·  S REASSEMBLED', 'D  DORIAN  →  D MINOR', `BAR ${d.bar}`], rect.l + 16, rect.t + 26);
    }
  },
};

/** DIVIDE / ZERO: one recursion level per kick (four per bar), the snare takes the deepest cell. */
function recursion(k, { label, from, maxDepth = 4, line = false }) {
  const { ctx, rect, t, m, d } = k;
  const kicksInBar = V.hits(m.kicks, t).i - V.hits(m.kicks, m.at(d.bar) - 1e-3).i;
  const depth = Math.min(maxDepth, k.low ? 2 : 4, Math.max(1, kicksInBar));
  const cells = spiral(line ? 0 : depth, d.bar + (from === 73 ? 2 : 0));
  const kk = k.kick, grow = k.motion ? V.expoOut(kk.age / 0.12) : 1;
  const im = V.hits(m.impactTimes, t), impact = im.i >= 0 && im.age < 2 * k.spb ? 1 - im.age / (2 * k.spb) : 0;
  if (line) {
    // bar 87: one cut left — the ÷ bar itself
    const g = k.motion ? V.expoOut((t - m.at(87)) / 0.3) : 1;
    hair(ctx, k.cx - rect.w * 0.45 * g, k.cy, k.cx + rect.w * 0.45 * g, k.cy, { alpha: 0.5, color: k.fg, width: 2 });
  } else drawSpiral(k, cells, { alpha: 0.24 + 0.12 * impact, grow: impact > 0.5 ? V.expoOut(im.age / 0.3) : grow });
  // snare: the deepest cell is taken (white tint, 7 % at most)
  const sn = k.snare, deep = cells.at(-1);
  if (!line && sn.age < 0.35 && deep) {
    const X = fx(rect), Y = fy(rect);
    box(ctx, X(deep[0]) + 2, Y(deep[1]) + 2, (deep[2] - deep[0]) * rect.w - 4, (deep[3] - deep[1]) * rect.h - 4, { fill: k.fg, alpha: 0.07 * (1 - sn.age / 0.35) });
  }
  // the hook: a blue tick on the left ruler at the note's height, the name beside it
  const nh = V.hits(m.noteTimes, t);
  if (nh.i >= 0 && t < m.notes[nh.i].end + 0.1) {
    const n = m.notes[nh.i], y = pitchY(rect, n.midi, 76), a = t < n.end ? 0.9 : 0.4;
    box(ctx, rect.l + 4, y - 1.5, 16 + 40 * clamp((t - n.t) / Math.max(0.05, n.end - n.t), 0, 1), 3, { fill: k.accent, alpha: a });
    M.micro(ctx, n.name, rect.l + 8, y - 5, { size: 7, alpha: 0.6, color: k.fg, weight: 700 });
  }
  // stutter windows repeat the grid
  const st = m.stutters.find(x => t >= x.t0 && t < x.t1);
  if (st) stutterGrid(k, k.low ? 1 : st.depth, (t - st.t0) / (st.t1 - st.t0), 0.3);
  const q = 2 ** (line ? 1 : depth);
  readout(k, [label, line ? 'ONE CUT LEFT' : `1 / ${q * q}`, `BAR ${d.bar - from + 1}/${from === 33 ? 16 : 20}`], rect.r - 16, rect.t + 26, { align: 'right' });
}

// ------------------------------------------------------------------ count-in & final poster
function countIn(k) {
  const { ctx, rect, t, cx, span } = k;
  // the blue point splits: one dot → two dots → the bar drawn between them → ÷ (below the HUD's
  // count numeral, which owns the centre during the count-in)
  const lead = Math.min(4 * k.spb, 2.4), u = clamp(1 + t / lead, 0, 1);
  const size = span * 0.16, cy = rect.t + rect.h * 0.8;
  if (u < 0.34 || !k.motion) {
    if (k.motion) S.disc(ctx, cx, cy, 5, k.accent, 0.95);
    else divSign(ctx, cx, cy, size, { color: k.fg, dot: k.accent, alpha: 0.85 });
  } else {
    const v = ease((u - 0.34) / 0.33), w = ease((u - 0.67) / 0.33);
    S.disc(ctx, cx, cy - size * 0.36 * v, 5, k.accent, 0.95);
    S.disc(ctx, cx, cy + size * 0.36 * v, 5, k.accent, 0.95);
    if (w > 0) hair(ctx, cx - size / 2 * w, cy, cx + size / 2 * w, cy, { alpha: 0.85, color: k.fg, width: 2 });
  }
  const ts = T.fit('ZERO DIVISION', rect.h * 0.05, rect.w * 0.8, { aspect: 0.66 });
  T.draw(ctx, 'ZERO DIVISION', cx, rect.t + rect.h * 0.05, { size: ts, aspect: 0.66, align: 'center', color: k.fg, mode: 'stencil', gap: 2, alpha: 0.85 });
  readout(k, ['TR.04  ·  D MINOR  ·  4/4  7/8  5/8'], cx, rect.t + rect.h * 0.05 + ts + 14, { align: 'center' });
}

function finalPoster(k) {
  const { ctx, rect, t, cx, cy, span, s } = k;
  const clearAt = s.track.clearAt, u = k.motion ? clamp((t - clearAt) / (2 * k.spb), 0, 1) : 1;
  // the ÷ closes into one point: the bar shortens, the dots meet at the centre
  const size = span * 0.36 * (1 - 0.5 * ease(u)), v = ease(clamp(u * 1.3, 0, 1));
  if (v < 1) {
    box(ctx, cx - size / 2 * (1 - v), cy - size * 0.065, size * (1 - v), size * 0.13, { fill: k.fg, alpha: 0.85 });
    S.disc(ctx, cx, cy - size * 0.36 * (1 - v), size * 0.11, k.accent, 0.95);
    S.disc(ctx, cx, cy + size * 0.36 * (1 - v), size * 0.11, k.accent, 0.95);
  } else S.disc(ctx, cx, cy, Math.max(6, size * 0.11), k.accent, 1);
  const a = k.motion ? ease(clamp((t - clearAt - 0.4) / 0.8, 0, 1)) : 1;
  const ts = T.fit('DIVISION', rect.h * 0.1, rect.w * 0.84, { aspect: 0.66 });
  T.draw(ctx, 'ZERO', cx, rect.t + rect.h * 0.08, { size: ts, aspect: 0.66, align: 'center', color: k.fg, alpha: a });
  T.draw(ctx, 'DIVISION', cx, rect.t + rect.h * 0.08 + ts + 8, { size: ts, aspect: 0.66, align: 'center', color: k.fg, mode: 'stencil', gap: 3, alpha: a });
  S.cropMarks(ctx, rect.l + 8, rect.t + 8, rect.w - 16, rect.h - 16, 18, { width: 2, color: k.fg, alpha: 0.8 * a, out: 0 });
  readout({ ...k, calm: 1 }, ['TR.04  ZERO DIVISION', 'S  REASSEMBLED  ·  D  F  A  G', 'LAST NOTE D5  →  FALSE MEMORY'], rect.r - 12, rect.b - 44, { align: 'right', alpha: a });
}

export const presentation = {
  ownsText: true,
  // dark ground throughout: no full-field change of ground, no inversion (no invertAt)
  scheme: () => 'dark',
  transitions: {
    quotient: { mask: 'blinds', beats: 0.5 },
    remainder: { mask: 'diagonal', beats: 1 },
    divide: { mask: 'iris', beats: 0.5 },
    division: { mask: 'type', word: '7/8', beats: 1 },
    zero: { mask: 'iris', beats: 0.5 },
  },
  furniture: (sec, t) => (t < 0 ? 0.6 : { init: 0.9, quotient: 0.8, remainder: 0.8, divide: 0.5, division: 0.6, null: 0.35, zero: 0.45, outro: 0.8 }[sec?.id] ?? 0.8),

  draw(ctx, rect, t, s, d, space, effects, st, sec = st?.section) {
    if (!st) return;
    const m = music(s.track.tempo);
    const k = {
      ctx, rect, t, s, d, st, m, sec, fg: st.scheme.fg, bg: st.scheme.bg, accent: st.accent ?? s.track.theme?.accent ?? '#2F5BFF',
      W: st.W, H: st.H, cx: st.cx, cy: st.cy, span: Math.min(rect.w, rect.h), spb: st.spb,
      calm: st.calm, motion: st.motion, rich: st.rich, low: st.low,
      kick: V.hits(m.kicks, t), snare: V.hits(m.snares, t),
    };
    ctx.save();
    if (t < 0) countIn(k);
    else if (!sec || t >= s.track.clearAt) finalPoster(k);
    else (SCENES[sec.id] ?? SCENES.init)(k);
    ctx.restore();
  },
  onResonance(ctx, rect, t, st, events = []) {
    if (!ctx || !rect || !st || !events?.length) return false;
    const fg = st.scheme?.fg ?? M.PAPER;
    const bg = st.scheme?.bg ?? M.INK;
    const accent = safeAccent(st.accent ?? '#2F5BFF', bg, fg, 3);
    const calm = safeNum(st.calm, 1);
    const motion = st.motion !== false;
    const low = Boolean(st.low);
    const span = Math.min(rect.w, rect.h);
    let maxCombo = 0;
    let peakEnergy = 0;

    for (const ev of events.slice(-6)) {
      if (!ev || ev.isHit || !ev.isPositive) continue;
      const age = Math.max(0, t - safeNum(ev.t, t));
      const life = age / (ev.action === 'phase' ? 0.52 : 0.34);
      if (life < 0 || life >= 1) continue;
      const env = (1 - life) * (1 - life);
      const px = safeNum(ev.px, rect.l + safeNum(ev.x, 0.5) * rect.w);
      const py = safeNum(ev.py, rect.t + safeNum(ev.y, 0.5) * rect.h);
      const r = (ev.action === 'phase' ? 30 : 16) + (motion ? 18 * life : 3);
      const alpha = boundedAlpha(0.32 * env * calm, 0.38);

      if (ev.action === 'phase') {
        phaseGate(ctx, px, py, r, {
          sides: 4, progress: 1 - life * 0.25, rot: Math.PI / 4 + (motion ? life * 0.35 : 0), color: fg, accent, alpha, ticks: !low, reducedMotion: !motion,
        });
      } else {
        safeBloomRing(ctx, px, py, r, {
          color: accent, accent: fg, bg, alpha, maxAlpha: 0.34, rings: 1, reducedMotion: !motion, low,
        });
        // Orthogonal quotient cleave tick
        const arm = r * 0.52;
        ctx.save();
        ctx.strokeStyle = fg;
        ctx.lineWidth = 1.1;
        ctx.globalAlpha = boundedAlpha(alpha * 0.85, 0.32);
        ctx.beginPath();
        ctx.moveTo(px - arm, py); ctx.lineTo(px + arm, py);
        ctx.moveTo(px, py - arm); ctx.lineTo(px, py + arm);
        ctx.stroke();
        ctx.restore();
      }
      if (ev.combo > maxCombo) maxCombo = ev.combo;
      peakEnergy = Math.max(peakEnergy, env);
    }
    if (peakEnergy > 0.05 && !low) {
      telemetryTicks(ctx, rect.r - 12 - Math.min(96, span * 0.24), rect.t + 14, Math.min(96, span * 0.24), 6, {
        count: 8, majorEvery: 4, progress: clamp(maxCombo / 48, 0.1, 1), color: fg, accent, alpha: boundedAlpha(0.28 * peakEnergy * calm, 0.32), low,
      });
    }
    return false;
  },
};
