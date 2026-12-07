// TRACK 01 — LOST SIGNAL : poster frames per section (MID layer).
//
// Each section is its own poster built from the shared motif library and driven by the
// actual score (melody notes, kicks, snares, crashes), not by the frame clock:
//
//   INTRO      sparse coordinates · one thin dial tracing the piano motif · small type
//   BUILD      frames contract bar by bar · buffer marks accumulate · corner arcs close in
//   DROP       centripetal rings that step on the beat · huge cropped LOST / SIGNAL · pixel rupture
//   BREAKDOWN  structure falls away · a single piano staff in open space
//   FINAL      every layer at once, drifting apart · layout collapses on bar 44
//   OUTRO      the system dissolves piece by piece with the motif
//
// Everything here sits under the hazards and fades with `st.calm` when the chart is busy.
import * as M from '../../render/motifs.js';
import { MELODY, buildScore } from './score.js';

const { PAPER, SIGNAL, TAU, clamp, ease, hash } = M;
// decorative red is always a 1px hairline so it never reads like a lethal ring
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const noteName = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);

// ------------------------------------------------------------------ score → song time
const scores = new WeakMap();
function music(tempo) {
  let m = scores.get(tempo);
  if (!m) {
    const at = pos => tempo.beatToSec(pos / 4);
    const drums = buildScore().drums, times = list => list.map(x => at(x.pos)).sort((a, b) => a - b);
    m = {
      notes: MELODY.map(n => ({ t: at(n.pos), end: at(n.pos + n.len), midi: n.midi, name: noteName(n.midi) })).sort((a, b) => a.t - b.t),
      kicks: times(drums.kick), snares: times(drums.snare.filter(x => !x.roll)), crashes: times(drums.crash),
    };
    m.noteTimes = m.notes.map(n => n.t);
    scores.set(tempo, m);
  }
  return m;
}
/** index of the last value ≤ t, or -1 */
function last(list, t) {
  let lo = 0, hi = list.length;
  while (lo < hi) { const mid = (lo + hi) >>> 1; if (list[mid] <= t) lo = mid + 1; else hi = mid; }
  return lo - 1;
}
const since = (list, t) => { const i = last(list, t); return i < 0 ? Infinity : t - list[i]; };

export const presentation = {
  invertAt: [43, 6],
  draw(ctx, rect, t, s, beat, space, effects, st) {
    if (!st) return;
    const k = {
      ctx, rect, t, s, beat, st, m: music(s.track.tempo), cx: st.cx, cy: st.cy, W: st.W, H: st.H,
      span: Math.min(rect.w, rect.h), calm: st.calm, motion: st.motion, rich: st.rich, low: st.low,
      bf: beat.beatFloat, bi: Math.floor(beat.beatFloat), spb: st.spb,
    };
    ctx.save();
    if (t < 0) countIn(k);
    else if (!st.section || space?.mode === 'void') afterglow(k);
    else {
      const sec = st.section;
      Object.assign(k, { sec, p: (t - sec.start) / (sec.end - sec.start), barIn: beat.bar - sec.from });
      SCENES[sec.id]?.(k);
    }
    ctx.restore();
  },
};

// ------------------------------------------------------------------ shared figures
/** The signal dial: a quarter arc rising from the lower-left, tracing melody notes in a window. */
function dial(k, { alpha = 1, grow = 1, from, to, shrink = 0, keep = 1 }) {
  const { ctx, rect, t, m } = k;
  if (alpha <= 0.01) return;
  const ox = rect.l - 24, oy = rect.b + 24;
  const R = Math.min(rect.w * 1.02, rect.h * 0.92) * (1 - shrink);
  const a0 = -Math.PI / 2, a1 = a0 + Math.PI / 2 * grow;
  M.arc(ctx, ox, oy, R, a0, a1, { alpha: 0.34 * alpha, ticks: 3, tickLen: 4, majorEvery: 5, keep, seed: 1 });
  M.arc(ctx, ox, oy, R * 0.86, a0, a1, { alpha: 0.18 * alpha, dash: [2, 6] });
  M.arc(ctx, ox, oy, R * 1.06, a0, a1, { alpha: 0.12 * alpha, ticks: 15, tickLen: 3, keep, seed: 2 });
  // melody trace — pitch pushes outwards, time sweeps the angle
  const i0 = Math.max(0, last(m.noteTimes, from - 1e-6) + 1), i1 = last(m.noteTimes, Math.min(t, to));
  if (i1 < i0) return;
  const pt = n => {
    const a = a0 + Math.PI / 2 * clamp((n.t - from) / (to - from), 0, 1) * grow;
    const r = R + (n.midi - 84) * 2.6;
    return [ox + Math.cos(a) * r, oy + Math.sin(a) * r];
  };
  ctx.save(); ctx.strokeStyle = PAPER; ctx.fillStyle = PAPER; ctx.lineWidth = 1;
  ctx.globalAlpha = 0.45 * alpha; ctx.beginPath();
  for (let i = i0; i <= i1; i++) { const [x, y] = pt(m.notes[i]); i === i0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.stroke();
  for (let i = i0; i <= i1; i++) {
    if (keep < 1 && hash(i, 4) > keep) continue;
    const [x, y] = pt(m.notes[i]); ctx.globalAlpha = 0.8 * alpha; ctx.fillRect(Math.round(x) - 1.5, Math.round(y) - 1.5, 3, 3);
  }
  const n = m.notes[i1], age = t - n.t;
  if (age < 0.6) {
    const [x, y] = pt(n), a = (1 - age / 0.6) * alpha;
    ctx.globalAlpha = a; ctx.strokeStyle = SIGNAL; ctx.strokeRect(Math.round(x) - 5.5, Math.round(y) - 5.5, 11, 11);
    ctx.restore();
    M.micro(ctx, n.name, x + 9, y - 6, { size: 8, weight: 800, alpha: a });
    return;
  }
  ctx.restore();
}

/** Centripetal structure: spokes + segmented rings that turn in hard steps on the beat. */
function centripetal(k, { spokes = 24, rings, div = 1, collapse = 0, red = 2, alpha = 1, shrink = 0, keep = 1 }) {
  const { ctx, cx, cy, span, calm, bf, motion, s } = k;
  if (alpha <= 0.01) return;
  const bass = s.bass ?? 0, step = motion ? Math.floor(bf * div) : 0;
  const snap = motion ? ease(((bf * div) % 1) * 6) : 1; // the turn lands in the first sixth of the beat
  const rot = (step % 8) * Math.PI / spokes;
  ctx.save(); ctx.strokeStyle = PAPER; ctx.lineWidth = 1;
  ctx.globalAlpha = 0.085 * calm * alpha; ctx.beginPath();
  for (let i = 0; i < spokes; i++) {
    if (keep < 1 && hash(i, 31) > keep) continue;
    const a = rot + i * TAU / spokes, r0 = span * 0.08, r1 = span * (i % 4 === 0 ? 0.95 : 0.6) * (1 - shrink);
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
  }
  ctx.stroke(); ctx.restore();
  rings.forEach(([rf, n, fill, w], i) => {
    const dir = i % 2 ? -1 : 1, r = span * rf * (1 + bass * 0.05) * (1 - shrink);
    const ox = collapse ? (hash(i, 1) * 2 - 1) * collapse : 0, oy = collapse ? (hash(i, 2) * 2 - 1) * collapse : 0;
    M.segmentRing(ctx, cx + ox, cy + oy, r, n, {
      rot: dir * (step - 1 + snap) * TAU / n / 2 + i, fill, width: i === red ? 1 : w, keep, seed: i,
      color: i === red ? SIGNAL : PAPER, alpha: (i === red ? 0.7 : 0.28) * calm * alpha,
    });
    if (i === rings.length - 1) M.arc(ctx, cx + ox, cy + oy, r + 6, 0, TAU, { alpha: 0.22 * calm * alpha, ticks: 5, tickLen: 3, majorEvery: 6, width: 0.01, keep, seed: 7 });
  });
  M.crosshair(ctx, cx, cy, 10, { gap: 3, alpha: 0.6 * calm * alpha });
}

/** Huge cropped words that swap corners on every bar (or beat) and get cut by the kick. */
function posterType(k, words, { perBeat = false, shift = 0, alpha = 1 }) {
  const { ctx, rect, calm, bi, beat, m, t, motion } = k;
  const flip = (perBeat ? bi : beat.bar) % 2 === 1;
  const kick = since(m.kicks, t), cut = motion ? 10 * Math.max(0, 1 - kick / 0.12) + shift : 0;
  words.forEach((w, i) => {
    const size = M.fitSize(ctx, w, rect.h * 0.36, rect.w * 1.12, 0.84);
    const topRow = (i % 2 === 0) !== flip, align = topRow ? 'left' : 'right';
    const x = topRow ? rect.l - size * 0.05 : rect.r + size * 0.05;
    const y = topRow ? rect.t + size * 0.8 : rect.b - size * 0.06;
    const seed = i + (perBeat ? bi : beat.bar) * 3;
    if (!k.low) M.cutText(ctx, w, x + 7, y + 5, size, { align, mode: 'hatch', color: SIGNAL, alpha: 0.24 * calm * alpha, cuts: 2, shift: cut, seed });
    M.cutText(ctx, w, x, y, size, { align, mode: 'stroke', alpha: 0.3 * calm * alpha, lineWidth: 1.25, cuts: 2, shift: cut * 0.6, seed: seed + 1 });
  });
}

/** Square debris thrown out from the centre on each hit in `list`. */
function rupture(k, list, { count = 14, life = 0.45, speed = 1.5, alpha = 1, big = false }) {
  const { ctx, cx, cy, span, t, calm } = k;
  if (k.low) count = Math.ceil(count / 3);
  ctx.save(); ctx.lineWidth = 1;
  for (let j = last(list, t); j >= 0 && t - list[j] < life; j--) {
    const age = t - list[j], fade = (1 - age / life) * calm * alpha;
    for (let n = 0; n < count; n++) {
      const a = hash(j, n) * TAU, d = span * (0.1 + age * speed * (0.5 + hash(j, n, 2)));
      const size = (big ? 3 : 2) + Math.floor(hash(j, n, 3) * (big ? 8 : 5));
      const x = Math.round((cx + Math.cos(a) * d) / 2) * 2, y = Math.round((cy + Math.sin(a) * d) / 2) * 2;
      ctx.globalAlpha = 0.75 * fade;
      if (n % 7 === 0) { ctx.strokeStyle = SIGNAL; ctx.strokeRect(x + 0.5, y + 0.5, size + 2, size + 2); }
      else { ctx.fillStyle = PAPER; ctx.fillRect(x, y, size, size); }
    }
  }
  ctx.restore();
}

function readout(k, lines, x, y, { align = 'left', alpha = 0.55 } = {}) {
  lines.forEach((line, i) => M.micro(k.ctx, line, x, y + i * 11, { size: 7, align, alpha: alpha * k.calm }));
}

function glitchOn(k, list, amount, window = 0.08) {
  if (!k.rich) return;
  const age = since(list, k.t);
  if (age < window) { k.st.glitch = Math.max(k.st.glitch, amount * (1 - age / window)); k.st.glitchSeed = last(list, k.t); }
}

// ------------------------------------------------------------------ scenes
const SCENES = {
  intro(k) {
    const { ctx, rect, t, m, span, calm, p, bi, sec, spb } = k;
    dial(k, { alpha: calm, grow: ease(clamp(p * 2, 0, 1)), from: sec.start, to: sec.end });
    // mini dial cropped by the right edge, hand steps once per beat
    const hx = rect.r, hy = rect.t + rect.h * 0.2, hr = span * 0.17;
    M.arc(ctx, hx, hy, hr, Math.PI / 2, Math.PI * 1.5, { alpha: 0.38 * calm, ticks: 10, tickLen: 4, majorEvery: 3 });
    M.arc(ctx, hx, hy, hr * 0.62, Math.PI / 2, Math.PI * 1.5, { alpha: 0.22 * calm, dash: [1, 4] });
    const hand = Math.PI / 2 + Math.PI * ((bi % 16) + 0.5) / 16;
    ctx.save(); ctx.globalAlpha = 0.75 * calm; ctx.strokeStyle = PAPER; ctx.beginPath(); ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(hand) * hr * 1.1, hy + Math.sin(hand) * hr * 1.1); ctx.stroke(); ctx.restore();
    M.micro(ctx, `${String(bi % 16 + 1).padStart(2, '0')}/16`, hx - hr - 6, hy + 3, { size: 7, align: 'right', alpha: 0.6 * calm });
    // every melody note drops a coordinate marker, projected onto the rulers
    for (let i = last(m.noteTimes, t); i >= 0 && t - m.notes[i].t < spb * 2.5; i--) {
      const age = t - m.notes[i].t, a = (1 - age / (spb * 2.5)) * calm;
      const nx = 0.12 + hash(i, 1) * 0.76, ny = 0.14 + hash(i, 2) * 0.7, x = rect.l + nx * rect.w, y = rect.t + ny * rect.h;
      ctx.save(); ctx.globalAlpha = 0.22 * a; ctx.strokeStyle = PAPER; ctx.setLineDash([1, 3]); ctx.beginPath();
      ctx.moveTo(rect.l, y); ctx.lineTo(x, y); ctx.lineTo(x, rect.t); ctx.stroke(); ctx.restore();
      M.marker(ctx, x, y, `${nx.toFixed(2)},${ny.toFixed(2)} ${m.notes[i].name}`, { alpha: 0.85 * a });
    }
    M.crosshair(ctx, k.cx, k.cy, 14, { gap: 4, alpha: 0.5 * calm, box: 2 });
    readout(k, [`SCAN ${String(k.barIn + 1).padStart(2, '0')}/08`, `CARRIER ${p < 0.5 ? '— — —' : 'WEAK'}`,
      `GAIN −${(24 - p * 18).toFixed(1)}dB`, 'MOTIF S  F · Ab · C'], rect.l + 20, rect.t + 46);
    if (!k.low) M.pixels(ctx, rect.r - 74, rect.b - 34, 12, 4, 5, { density: 0.08 + 0.34 * p, seed: 3, step: bi, alpha: 0.55 * calm });
  },

  build(k) {
    const { ctx, rect, t, m, span, calm, p, beat, bi, barIn, sec, spb, rich } = k;
    // frames contract bar by bar; the last bar contracts on every beat
    const level = barIn + (barIn >= 7 ? (beat.beat - 1) / 4 : 0);
    for (let i = 0; i <= barIn; i++) {
      const lv = i === barIn ? level : i, cur = i === barIn;
      const ix = rect.w * 0.3 * (lv + 1) / 8.6, iy = rect.h * 0.3 * (lv + 1) / 8.6;
      M.frame(ctx, rect.l + ix, rect.t + iy, rect.w - ix * 2, rect.h - iy * 2, { segs: 3 + i % 3, gapFrac: 0.22, alpha: (cur ? 0.45 : 0.1) * calm, seed: i });
      if (cur) {
        M.brackets(ctx, rect.l + ix - 4, rect.t + iy - 4, rect.w - ix * 2 + 8, rect.h - iy * 2 + 8, 10, { alpha: 0.85 * calm });
        M.micro(ctx, `FRAME ${String(i + 1).padStart(2, '0')} ▸ ${(1 - (lv + 1) / 8.6 * 0.6).toFixed(3)}`, rect.l + ix, rect.t + iy - 8, { size: 7, alpha: 0.6 * calm });
      }
    }
    // corner quarter arcs closing in
    const R = span * (0.36 - 0.25 * barIn / 7);
    for (const [x, y, a0] of [[rect.l, rect.t, 0], [rect.r, rect.t, 0.5], [rect.r, rect.b, 1], [rect.l, rect.b, 1.5]]) {
      M.arc(ctx, x, y, R, a0 * Math.PI, (a0 + 0.5) * Math.PI, { alpha: 0.3 * calm, ticks: 6, tickLen: 4, majorEvery: 5 });
      M.arc(ctx, x, y, R * 0.55, a0 * Math.PI, (a0 + 0.5) * Math.PI, { alpha: 0.16 * calm });
    }
    // buffer marks accumulate down the right edge (one per 8th)
    const filled = Math.floor((t - sec.start) / (spb / 2)), total = 64;
    const mx = rect.r - 16, my = rect.t + 30, mh = rect.h - 60;
    ctx.save(); ctx.fillStyle = PAPER;
    for (let i = 0; i < 32; i++) {
      const on = i < filled / 2;
      ctx.globalAlpha = (on ? 0.7 : 0.22) * calm; ctx.fillRect(mx - (on ? 8 : 3), my + mh * i / 32, on ? 8 : 3, 1);
    }
    ctx.restore();
    M.micro(ctx, `BUFFER ${String(Math.min(100, Math.floor(filled / total * 100))).padStart(3, '0')}%`, mx, rect.t + 20, { size: 7, align: 'right', alpha: 0.65 * calm });
    // diagonal cut bars grow; on the rolls they alternate on the 8ths
    const hatch = M.texture(ctx, '/', PAPER, 4, 1), bw = rect.w * (0.12 + 0.5 * p);
    const roll = barIn >= 6, alt = roll ? Math.floor(k.bf * 2) % 2 : 0;
    M.slashBar(ctx, rect.l + 8, rect.t + 8, bw, 7, { fill: hatch, alpha: (roll && alt ? 0.2 : 0.55) * calm });
    M.slashBar(ctx, rect.r - 16 - bw, rect.b - 15, bw, 7, { fill: hatch, alpha: (roll && !alt ? 0.2 : 0.55) * calm });
    // step sequencer strip
    const cw = (rect.w - 60) / 16;
    ctx.save(); ctx.fillStyle = PAPER;
    for (let i = 0; i < 16; i++) {
      const on = i === beat.step; ctx.globalAlpha = (on ? 0.85 : i % 4 ? 0.2 : 0.4) * calm;
      ctx.fillRect(rect.l + 30 + i * cw, rect.b - 30, cw - 2, on ? 4 : 1);
    }
    ctx.restore();
    if (!k.low) M.pixels(ctx, rect.l + 20, rect.b - 66, 10, 5, 5, { density: 0.08 + 0.55 * p, seed: 9, step: bi, alpha: 0.55 * calm, outline: 0.3 });
    readout(k, [`ARP 3+3+2 ▸ ${String(barIn + 9).padStart(2, '0')}`, `LOCK ${'▮'.repeat(barIn + 1)}${'▯'.repeat(7 - barIn)}`], rect.l + 20, rect.t + 46);
    if (barIn >= 4) glitchOn(k, m.kicks, 4, 0.05);
    if (rich && beat.bar === 16 && beat.step >= 14) k.st.glitch = Math.max(k.st.glitch, 10);
  },

  drop(k) {
    const { ctx, rect, t, m, span, calm, barIn, cx, s, spb } = k;
    posterType(k, ['LOST', 'SIGNAL'], {});
    centripetal(k, { rings: [[0.16, 6, 0.7, 1], [0.26, 12, 0.5, 1], [0.38, 4, 0.82, 2], [0.52, 24, 0.4, 1]] });
    // half dial on the floor, flooded with red hatch on each phrase crash
    const hy = rect.b + span * 0.08, hr = span * 0.5, crash = since(m.crashes, t);
    M.arc(ctx, cx, hy, hr, Math.PI, TAU, { alpha: 0.32 * calm, ticks: 5, tickLen: 4, majorEvery: 6 });
    if (crash < spb * 2) M.sector(ctx, cx, hy, hr * 0.96, Math.PI, TAU, { fill: M.texture(ctx, '\\', SIGNAL, 6, 1), alpha: 0.4 * (1 - crash / (spb * 2)) * calm });
    rupture(k, m.snares, {});
    rupture(k, m.crashes, { count: 26, life: 0.8, speed: 1.2, big: true });
    const phrase = barIn < 4 ? 'HOOK A' : barIn < 8 ? "HOOK A'" : 'HOOK B';
    readout(k, [`${phrase} ▸ ${String(barIn + 1).padStart(2, '0')}/12`, `SUB ${(s.bass ?? 0).toFixed(2)}`, 'CARRIER LOCKED'], rect.r - 20, rect.t + 46, { align: 'right' });
    glitchOn(k, m.snares, 10);
  },

  breakdown(k) {
    const { ctx, rect, t, m, span, calm, cx, cy, beat, bf } = k;
    M.arc(ctx, cx, cy, span * 0.46, 0, TAU, { alpha: 0.16 * calm, dash: [1, 5] });
    const orbit = bf * TAU / 16;
    ctx.save(); ctx.globalAlpha = 0.7 * calm; ctx.fillStyle = PAPER;
    ctx.fillRect(cx + Math.cos(orbit) * span * 0.46 - 2, cy + Math.sin(orbit) * span * 0.46 - 2, 4, 4); ctx.restore();
    // a single piano staff in open space: notes scroll into the playhead
    const playX = rect.l + rect.w * 0.3, pps = rect.w * 0.2, yOf = midi => cy - (midi - 82) * 3.4;
    ctx.save(); ctx.fillStyle = PAPER;
    for (let i = 0; i < 5; i++) { ctx.globalAlpha = 0.12 * calm; ctx.fillRect(rect.l, cy + (i - 2) * 12, rect.w, 1); }
    ctx.globalAlpha = 0.32 * calm; ctx.fillRect(playX, rect.t + 40, 1, rect.h - 80);
    const from = last(m.noteTimes, t - 2.4) + 1, to = last(m.noteTimes, t + 3.6);
    let sounding = null;
    for (let i = Math.max(0, from); i <= to; i++) {
      const n = m.notes[i], x0 = playX + (n.t - t) * pps, x1 = playX + (n.end - t) * pps, y = yOf(n.midi);
      const on = n.t <= t && t < n.end;
      if (on) sounding = n;
      ctx.globalAlpha = (on ? 0.9 : n.end <= t ? 0.25 : 0.45) * calm;
      if (n.t > t) { ctx.strokeStyle = PAPER; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y - 1.5, Math.max(2, x1 - x0 - 2), 3); }
      else ctx.fillRect(x0, y - 1.5, Math.max(2, x1 - x0 - 2), 3);
    }
    ctx.restore();
    M.micro(ctx, 'PIANO // MOTIF S⁻¹', playX + 4, rect.t + 48, { size: 7, alpha: 0.6 * calm });
    if (sounding) M.micro(ctx, sounding.name, playX + 5, yOf(sounding.midi) - 6, { size: 8, weight: 800, alpha: 0.85 * calm });
    readout(k, [`RETRY ${String(k.barIn + 1).padStart(2, '0')}`, `NOISE FLOOR −${(48 - k.p * 12).toFixed(0)}dB`], rect.r - 20, rect.b - 40, { align: 'right', alpha: 0.45 });
    // RECONNECT: structure returns over bars 35–36
    const back = clamp((beat.bar - 35 + beat.beatFloat % 4 / 4) / 2, 0, 1);
    if (back > 0) {
      centripetal(k, { spokes: 12, rings: [[0.2, 6, 0.6, 1], [0.34, 12, 0.42, 1]], red: -1, alpha: back, keep: back });
      glitchOn(k, m.kicks, 5 * back, 0.05);
    }
  },

  final(k) {
    const { ctx, rect, t, m, span, calm, p, beat, bf, cx, cy, s, spb, sec, bi } = k;
    const late = beat.bar >= 41, collapse = 28 * ease(p);
    // bar 44: the whole layout tilts and slips
    const bar44 = clamp((t - (sec.end - spb * 4)) / (spb * 4), 0, 1);
    if (bar44 > 0 && k.motion) { ctx.translate(cx, cy); ctx.rotate(-0.1 * ease(bar44)); ctx.scale(1 + 0.06 * bar44, 1 + 0.06 * bar44); ctx.translate(-cx, -cy); }
    posterType(k, ['LOST', 'SIGNAL'], { perBeat: late, shift: 6 * p });
    // NULL runs vertically down the right edge
    const vs = M.fitSize(ctx, 'NULL', rect.w * 0.5, rect.h * 0.9, 0.84);
    ctx.save(); ctx.translate(rect.r - vs * 0.42, rect.t + 8); ctx.rotate(Math.PI / 2);
    M.cutText(ctx, 'NULL', 0, 0, vs, { mode: 'stroke', alpha: 0.18 * calm, cuts: 3, shift: 8 * p, seed: bi });
    ctx.restore();
    centripetal(k, {
      spokes: 36, div: late ? 2 : 1, collapse,
      rings: [[0.12, 8, 0.6, 1], [0.2, 16, 0.45, 1], [0.3, 5, 0.8, 2], [0.42, 24, 0.35, 1], [0.56, 12, 0.5, 1]],
    });
    M.frame(ctx, rect.l + rect.w * 0.08, rect.t + rect.h * 0.08, rect.w * 0.84, rect.h * 0.84, { segs: 5, drift: collapse, seed: 3, alpha: 0.3 * calm });
    M.frame(ctx, rect.l + rect.w * 0.2, rect.t + rect.h * 0.2, rect.w * 0.6, rect.h * 0.6, { segs: 3, drift: collapse * 1.4, seed: 4, alpha: 0.22 * calm });
    const step8 = Math.floor(bf * 2);
    if (!k.low) M.pixels(ctx, rect.l + 18, rect.t + 40, 9, 5, 5, { density: 0.42, seed: 21, step: step8, alpha: 0.55 * calm, outline: 0.25 });
    if (!k.low) M.pixels(ctx, rect.r - 63, rect.b - 70, 9, 6, 5, { density: 0.42, seed: 22, step: step8, alpha: 0.55 * calm, outline: 0.25 });
    // red hatched cut bars jump on the beat
    const hatch = M.texture(ctx, '/', SIGNAL, 5, 1), off = (bi % 4) / 4;
    M.slashBar(ctx, rect.l + rect.w * off * 0.6, rect.t + 6, rect.w * 0.4, 9, { fill: hatch, alpha: 0.6 * calm });
    M.slashBar(ctx, rect.r - rect.w * 0.4 - rect.w * off * 0.6, rect.b - 15, rect.w * 0.4, 9, { fill: hatch, alpha: 0.6 * calm });
    rupture(k, m.snares, { count: 16 });
    rupture(k, m.crashes, { count: 30, life: 0.9, speed: 1.2, big: true });
    // the peak (C7): spokes flare red for one beat
    const peak = s.track.tempo.posToSec(43, 6), pAge = t - peak;
    if (pAge >= 0 && pAge < spb) {
      ctx.save(); ctx.globalAlpha = 0.5 * (1 - pAge / spb) * calm; ctx.strokeStyle = SIGNAL; ctx.beginPath();
      for (let i = 0; i < 48; i++) { const a = i * TAU / 48; ctx.moveTo(cx + Math.cos(a) * span * 0.1, cy + Math.sin(a) * span * 0.1); ctx.lineTo(cx + Math.cos(a) * span, cy + Math.sin(a) * span); }
      ctx.stroke(); ctx.restore();
    }
    readout(k, [`FINAL ▸ ${String(k.barIn + 1).padStart(2, '0')}/08`, `LAYERS ${String(5 + Math.floor(p * 4)).padStart(2, '0')}`, `INTEGRITY OF FRAME ${(1 - p).toFixed(2)}`], rect.l + 20, rect.b - 52);
    glitchOn(k, m.snares, 13);
    glitchOn(k, m.kicks, 5, 0.05);
  },

  outro(k) {
    const { ctx, rect, t, m, span, cx, cy, p, bf, sec, calm } = k;
    const decay = ease(p), keep = 1 - decay;
    centripetal(k, { spokes: 24, rings: [[0.16, 6, 0.7, 1], [0.3, 12, 0.5, 1], [0.44, 4, 0.82, 1]], red: -1, alpha: keep, shrink: decay * 0.85, keep });
    dial(k, { alpha: Math.max(0.35, keep) * calm, grow: 1, from: sec.start, to: sec.end, shrink: decay * 0.3, keep });
    if (!k.low) M.pixels(ctx, cx - 40, cy + 20 + decay * 80, 16, 6, 5, { density: 0.4 * keep, seed: 12, step: Math.floor(bf), alpha: 0.5 * keep });
    const size = M.fitSize(ctx, 'LOST', rect.h * 0.36, rect.w * 1.12, 0.84);
    M.cutText(ctx, 'LOST', rect.l - size * 0.05, rect.t + size * 0.8, size, { mode: 'stroke', alpha: 0.24 * keep, cuts: 4, shift: 30 * decay, seed: 3 });
    readout(k, [`TRANSMISSION ${String(Math.round(keep * 100)).padStart(3, '0')}%`, `MOTIF S ${'●'.repeat(Math.max(1, 4 - k.barIn))}${'○'.repeat(Math.min(3, k.barIn))}`], rect.r - 20, rect.t + 46, { align: 'right' });
  },
};

function countIn(k) {
  const { rect, span } = k;
  dial(k, { alpha: 0.6, grow: 0.15, from: 0, to: 1 });
  M.crosshair(k.ctx, k.cx, k.cy, 18, { gap: 5, alpha: 0.6, box: 3 });
  M.arc(k.ctx, k.cx, k.cy, span * 0.3, 0, TAU, { alpha: 0.2, dash: [1, 6] });
  readout(k, ['SYNC ▸ CARRIER SEARCH', `${k.s.track.bpm} BPM / ${k.s.track.key}`], rect.l + 20, rect.t + 46);
}

function afterglow(k) {
  const { ctx, rect, cx, cy, t, s } = k;
  const age = Math.max(0, t - s.track.clearAt), a = Math.max(0.2, 1 - age / 3);
  ctx.save(); ctx.globalAlpha = 0.4 * a; ctx.fillStyle = PAPER; ctx.fillRect(rect.l, cy, rect.w, 1); ctx.restore();
  M.crosshair(ctx, cx, cy, 22, { gap: 6, alpha: 0.6 * a });
  M.marker(ctx, cx + 60, cy - 30, 'LAST NOTE F5 // EOT', { alpha: 0.8 * a });
}
