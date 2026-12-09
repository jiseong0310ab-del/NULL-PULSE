// TRACK 05 — FALSE MEMORY : art direction "DOUBLE EXPOSURE".
//
// Photo paper (faded ivory #F3EEE6), ink #1B1724, periwinkle #8E9BFF (the accent: PULSE SYNC notes,
// so in the field only as small details), pale mint #CFE3C8, faint lavender. A room that never
// existed, remembered twice and printed slightly out of register. Japanese-nostalgic editorial
// layout: film frames, contact sheets, timecodes, redacted subtitles for a voice whose words are
// gone. Every section follows what the ANALYSIS found in the recording (analysis.js), not a plan:
//
//   REWIND        LEADER        the tape winds back (timecode runs down); two photo frames 4° and
//                               2 px apart; each keys note draws one line of the room
//   ROOM          THE ROOM      the room in one-point perspective, exposed twice: the second print
//                               drifts with the tape and snaps into register on every detected kick;
//                               the snare lights the window; the voice appears as subtitle bars
//   DÉJÀ VU       DOUBLE        the same room, the second print turned 4° — the drums are gone (17–20)
//                               so nothing pulls it back until they return (21); memory outlines
//   LATENT IMAGE  COLLAGE       every sung phrase pins a photograph that develops from blank to
//                               grey; analog grain; the subtitles carry the melody's contour
//   EXPOSURE      CONTACT SHEET no voice (the subtitle bar reads NO VOICE): a film strip advances one
//                               frame per kick, the hats tick the sprockets, the frame in the gate
//                               is exposed by the snare
//   FADE          BLEACH        the photographs bleach, the window erases line by line, the film
//                               runs backwards (timecode and strip reverse) — the memory leaves
//   FALSE MEMORY  RECONSTRUCTION the drop's memory returns WITH the voice: the two prints converge
//                               into register over the section; the title is printed twice and
//                               aligns on every sung peak
//   STOP          TAPE STOP     motion slows to a stop; one photograph remains
//
// Readability and safety:
//   - Hazards keep the shared telegraph → lethal pattern (ink dashes, then SIGNAL + stripes). Memory
//     outlines (RECALL) are ROUND lavender dots, 1.75 px, under the hazard layer; they are never
//     filled and fade out by the middle of the real attack's telegraph. A memory that moved draws a
//     dotted arrow from where it was remembered to where it really is.
//   - Scenery is ink at ≤ 30 % alpha; nothing full-field changes colour; no inversion, no strobe:
//     kicks move lines by a few pixels, the luminance step per beat stays small.
//   - Reduced motion: prints stay in register (no drift, no snapping), transitions fade, the film
//     strip steps without sliding. Low spec: no grain, no collage contents, one print of the room.
import * as M from '../../render/motifs.js';
import * as S from '../../render/shapes.js';
import * as T from '../../render/lettering.js';
import * as V from '../../render/motion.js';
import { prismaticShards, safeBloomRing, boundedAlpha, safeAccent, safeNum } from '../../render/creative-lib.js';
import { blockHalf } from '../../chart/geometry.js';
import { buildScore, PHRASES, BAR_INFO } from './analysis.js';
import { MANIFEST } from './manifest.js';
import { ROOM } from './room.js';
import { drawPhantomLocation, drawPhantomStage, isPhantomMode, phantomMemoryPlate } from './phantom.js';

const { TAU, clamp, ease, lerp } = M;
const TH = MANIFEST.theme;
const MINT = TH.second, LAVENDER = '#9C8FCB';
const hash = (a, b = 0, c = 0) => Math.abs(M.hash(a, b, c));

// ------------------------------------------------------------------ analysis → song time
const scores = new WeakMap();
function music(tempo) {
  let m = scores.get(tempo);
  if (m) return m;
  const sc = buildScore(), D = sc.drums, at = beat => tempo.beatToSec(beat), atPos = pos => at(pos / 4);
  const times = list => list.map(x => atPos(x.pos)).sort((a, b) => a - b);
  m = {
    // the voice with its REAL onsets (singers are not quantised), ends and pitch
    voice: sc.vocal.map(v => ({ t: at(v.beat), end: at(v.endBeat), midi: v.midi })).sort((a, b) => a.t - b.t),
    keys: sc.lead.filter(n => n.amp >= 0.3).map(n => ({ t: at(n.beat), midi: n.midi })).sort((a, b) => a.t - b.t),
    phrases: PHRASES.map(p => ({ t0: at(p.from), t1: at(p.to) })),
    kicks: times(D.kick), snares: times(D.snare), hats: times(D.hat),
    impacts: sc.fx.impacts.map(x => atPos(x.pos)),
    loud: BAR_INFO.map(b => b.lufs),
    at: (bar, step = 0) => tempo.posToSec(bar, step),
  };
  m.voiceTimes = m.voice.map(v => v.t);
  m.keyTimes = m.keys.map(v => v.t);
  m.phraseTimes = m.phrases.map(p => p.t0);
  scores.set(tempo, m);
  return m;
}

// ------------------------------------------------------------------ memory outlines (RECALL)
const memoIndex = new WeakMap();
/** Chart events that carry a memory, with the window in which their outline is shown. */
function memoriesOf(chart, spb) {
  let list = memoIndex.get(chart);
  if (list) return list;
  list = chart.filter(e => e.memory).map(e => {
    const lead = e.memory.lead ?? 1;
    if (e.hazard) return { e, t0: e.tWarn - lead * spb, t1: e.tWarn + 0.5 * (e.tHit - e.tWarn), real: true };
    return { e, t0: e.tHit - (lead + 1.5) * spb, t1: e.tHit + 0.5 * spb, real: false };
  }).sort((a, b) => a.t0 - b.t0);
  memoIndex.set(chart, list);
  return list;
}
const px = (rect, x, y) => [rect.l + x * rect.w, rect.t + y * rect.h];

function outlineOf(ctx, rect, g) {
  const [x, y] = px(rect, g.x ?? 0.5, g.y ?? 0.5);
  ctx.beginPath();
  if (g.type === 'laser') {
    const L = Math.hypot(rect.w, rect.h);
    for (const a of g.angles ?? [0]) {
      const ux = Math.cos(a * Math.PI / 180), uy = Math.sin(a * Math.PI / 180);
      ctx.moveTo(x - ux * L, y - uy * L); ctx.lineTo(x + ux * L, y + uy * L);
    }
  } else if (g.type === 'block') {
    const [hw, hh] = blockHalf(g, rect);
    ctx.rect(x - hw, y - hh, hw * 2, hh * 2);
  } else if (g.type === 'ring') {
    const r = (g.r0 ?? 0.6) * Math.hypot(rect.w, rect.h), gap = (g.gap ?? 0) * Math.PI / 180, half = (g.half ?? 28) * Math.PI / 180;
    ctx.arc(x, y, r, gap + half, gap - half + TAU);
  } else if (g.type === 'gate') {
    const horiz = (g.axis ?? 'x') === 'x', extent = horiz ? rect.w : rect.h, open = (g.open ?? 0.35) * extent;
    const c = (horiz ? rect.l : rect.t) + (g.gap ?? 0.5) * extent;
    if (horiz) { ctx.moveTo(rect.l, y); ctx.lineTo(c - open / 2, y); ctx.moveTo(c + open / 2, y); ctx.lineTo(rect.r, y); }
    else { ctx.moveTo(x, rect.t); ctx.lineTo(x, c - open / 2); ctx.moveTo(x, c + open / 2); ctx.lineTo(x, rect.b); }
  } else if (g.type === 'orb') {
    const a = (g.angle ?? 0) * Math.PI / 180, r = (g.r0 ?? 0.44) * Math.min(rect.w, rect.h);
    const ox = x + Math.cos(a) * r, oy = y + Math.sin(a) * r;
    ctx.moveTo(ox + (g.radius ?? 9), oy); ctx.arc(ox, oy, g.radius ?? 9, 0, TAU);
  }
  ctx.stroke();
}
const centreOf = (rect, g) => {
  if (g.type === 'gate') {
    const horiz = (g.axis ?? 'x') === 'x';
    return horiz ? px(rect, g.gap ?? 0.5, g.y ?? 0.5) : px(rect, g.x ?? 0.5, g.gap ?? 0.5);
  }
  return px(rect, g.x ?? 0.5, g.y ?? 0.5);
};

/** Dotted lavender outlines of remembered attacks; never filled, never the hazard pattern. */
function drawMemories(k) {
  const { ctx, rect, t, s } = k, list = memoriesOf(s.track.chart, k.spb);
  if (!list.length) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineWidth = 1.75; ctx.strokeStyle = LAVENDER; ctx.setLineDash([0.5, 5.5]);
  ctx.beginPath(); ctx.rect(rect.l, rect.t, rect.w, rect.h); ctx.clip();
  for (const m of list) {
    if (m.t0 > t) break;
    if (t >= m.t1) continue;
    const u = (t - m.t0) / (m.t1 - m.t0), a = Math.min(1, u * 4) * (1 - ease(clamp((u - 0.55) / 0.45, 0, 1)));
    const g = m.e.memory, drift = k.motion ? (1 - u) * 3 : 0;
    ctx.globalAlpha = 0.85 * a;
    ctx.save(); ctx.translate(drift, -drift); outlineOf(ctx, rect, g); ctx.restore();
    if (m.real && g.state === 'moved' && t >= m.e.tWarn) {
      // where the memory was → where the attack really is
      const [x0, y0] = centreOf(rect, g), [x1, y1] = centreOf(rect, m.e), len = Math.hypot(x1 - x0, y1 - y0);
      if (len > 12) {
        const v = clamp((t - m.e.tWarn) / Math.max(0.05, m.t1 - m.e.tWarn), 0, 1), ex = lerp(x0, x1, ease(v)), ey = lerp(y0, y1, ease(v));
        ctx.globalAlpha = 0.7 * a; ctx.setLineDash([0.5, 4]);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.setLineDash([]); ctx.fillStyle = LAVENDER;
        ctx.beginPath(); ctx.arc(x0, y0, 2.5, 0, TAU); ctx.fill();
        ctx.setLineDash([0.5, 5.5]);
      }
    }
    if (!m.real && u > 0.7) {
      // a lost memory dissolves into dots instead of landing
      const [x, y] = centreOf(rect, g);
      ctx.fillStyle = LAVENDER;
      for (let i = 0; i < 6; i++) { const r = 4 + 22 * (u - 0.7) / 0.3; ctx.globalAlpha = 0.5 * a; ctx.fillRect(x + Math.cos(i) * r * hash(i, 3) * 2 - 1, y + Math.sin(i * 2.1) * r - 1, 2, 2); }
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ primitives
function hair(ctx, x1, y1, x2, y2, { alpha = 0.2, color = '#000', width = 1, dash = null } = {}) {
  if (alpha <= 0.004) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = color; ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
}
function box(ctx, x, y, w, h, { fill = null, stroke = null, alpha = 1, width = 1 } = {}) {
  if (alpha <= 0.004 || w <= 0 || h <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha;
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
  ctx.restore();
}
function readout(k, lines, x, y, { align = 'left', alpha = 0.66 } = {}) {
  lines.forEach((line, i) => M.micro(k.ctx, line, x, y + i * 11, { size: 7, align, alpha: alpha * k.calm, color: k.fg, weight: 700 }));
}
/** SMPTE-ish timecode of song time; negative while rewinding. */
function timecode(sec) {
  const s = Math.max(0, sec), f = Math.floor((s % 1) * 24);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
}
/** Film grain: a few ink specks that change 12 times a second (analog noise, never a flash). */
function grain(k, amount = 1) {
  if (k.low || amount <= 0) return;
  const { ctx, rect, t } = k, frame = Math.floor(t * 12), n = Math.round(40 * amount);
  ctx.save(); ctx.fillStyle = k.fg;
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = 0.05 + 0.08 * hash(frame, i, 7);
    ctx.fillRect(rect.l + hash(frame, i, 1) * rect.w, rect.t + hash(frame, i, 2) * rect.h, 1 + (i % 3 === 0), 1);
  }
  ctx.restore();
}
/** Photo / film frame with a caption; `sprockets` adds the holes of 35 mm film. */
function frame(ctx, x, y, w, h, { color, alpha = 0.3, width = 1, caption = null, sprockets = false } = {}) {
  box(ctx, x, y, w, h, { stroke: color, alpha, width });
  if (sprockets) for (let i = 0; i < Math.floor(w / 10); i++) {
    box(ctx, x + 3 + i * 10, y - 7, 5, 4, { stroke: color, alpha: alpha * 0.8 });
    box(ctx, x + 3 + i * 10, y + h + 3, 5, 4, { stroke: color, alpha: alpha * 0.8 });
  }
  if (caption) M.micro(ctx, caption, x + 2, y + h + (sprockets ? 18 : 10), { size: 7, alpha: alpha * 2, color, weight: 700 });
}

// ------------------------------------------------------------------ the room
function room(k, { dx = 0, dy = 0, rot = 0, alpha = 0.22, color = k.fg, strokes = Infinity, erase = 0, width = 1 } = {}) {
  const { ctx, rect } = k, n = Math.min(ROOM.lines.length, strokes);
  if (alpha <= 0.004 || n <= 0) return;
  ctx.save();
  ctx.translate(k.cx + dx, k.cy + dy); ctx.rotate(rot); ctx.translate(-k.cx, -k.cy);
  ctx.globalAlpha *= alpha; ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = ROOM.lines[i], keep = 1 - clamp(erase * ROOM.lines.length - (ROOM.lines.length - 1 - i), 0, 1);
    if (keep <= 0) continue;
    const [x1, y1] = px(rect, a, b), [x2, y2] = px(rect, c, d);
    ctx.moveTo(x1, y1); ctx.lineTo(lerp(x1, x2, keep), lerp(y1, y2, keep));
  }
  ctx.stroke(); ctx.restore();
}
function windowGlow(k, amount, { dx = 0, dy = 0 } = {}) {
  if (amount <= 0.01) return;
  const [wx, wy, ww, wh] = ROOM.window, [x, y] = px(k.rect, wx, wy);
  box(k.ctx, x + dx + 2, y + dy + 2, ww * k.rect.w - 4, wh * k.rect.h - 4, { fill: MINT, alpha: 0.55 * amount });
}
/** The second print: tape drift (≤ 3 px wobble + `slip`), snapped back into register by `pull` (0..1). */
function misregister(k, slip, pull) {
  if (!k.motion) return { dx: 0, dy: 0, rot: 0 };
  const wob = Math.sin(k.t * 2.3) * 2 + Math.sin(k.t * 0.71) * 1;
  const free = 1 - pull;
  return { dx: (slip + wob) * free, dy: (-slip * 0.4 + wob * 0.5) * free, rot: 0 };
}

// ------------------------------------------------------------------ the voice (subtitles)
/** The current sung phrase as redacted subtitle bars: one bar per note, sung = filled. */
function subtitles(k, { y = k.rect.b - 30, alpha = 1, big = false } = {}) {
  const { ctx, rect, t, m } = k, p = V.hits(m.phraseTimes, t), ph = m.phrases[p.i];
  if (!ph || t > ph.t1 + 1.2) {
    M.micro(ctx, '— — —', k.cx, y + 4, { size: 8, align: 'center', alpha: 0.35 * alpha * k.calm, color: k.fg, weight: 700 });
    return;
  }
  const fade = alpha * (t > ph.t1 ? 1 - (t - ph.t1) / 1.2 : 1) * k.calm;
  const notes = m.voice.filter(v => v.t >= ph.t0 - 0.05 && v.t < ph.t1 + 0.05);
  const span = Math.max(0.5, ph.t1 - ph.t0), x0 = rect.l + rect.w * 0.08, w = rect.w * 0.84, hh = big ? 9 : 6;
  for (const v of notes) {
    const x = x0 + w * (v.t - ph.t0) / span, bw = Math.max(4, w * (v.end - v.t) / span - 3), yy = y - (v.midi - 66) * (big ? 1.4 : 0.9);
    const sung = t >= v.t, now = sung && t < v.end;
    box(ctx, x, yy - hh / 2, bw, hh, sung ? { fill: k.fg, alpha: (now ? 0.75 : 0.4) * fade } : { stroke: k.fg, alpha: 0.3 * fade });
    if (now) box(ctx, x, yy + hh / 2 + 2, bw * clamp((t - v.t) / Math.max(0.05, v.end - v.t), 0, 1), 2, { fill: k.accent, alpha: 0.9 * fade });
  }
  M.micro(ctx, `VOICE  ${String(p.i + 1).padStart(2, '0')}/${m.phrases.length}`, x0, y - (big ? 26 : 18), { size: 7, alpha: 0.5 * fade, color: k.fg, weight: 700 });
}

// ------------------------------------------------------------------ scenes
const SCENES = {
  /** 1–8 LEADER: rewind, two misregistered frames, the room drawn line by line on the keys. */
  rewind(k) {
    const { ctx, rect, t, m, cx, cy, span } = k;
    const n = V.hits(m.keyTimes, t).i + 1, strokes = Math.min(ROOM.lines.length, Math.floor(n * 0.6));
    room(k, { alpha: 0.2, strokes });
    const w = span * 0.62, h = w * 0.72, u = clamp(t / (m.at(9) || 1), 0, 1), rot = k.motion ? (4 - 1.5 * u) * Math.PI / 180 : 0;
    frame(ctx, cx - w / 2, cy - h / 2, w, h, { color: k.fg, alpha: 0.28 });
    ctx.save(); ctx.translate(cx + 2, cy + 2); ctx.rotate(rot); ctx.translate(-cx, -cy);
    frame(ctx, cx - w / 2, cy - h / 2, w, h, { color: LAVENDER, alpha: 0.5 });
    ctx.restore();
    // each keys note: a short tick on the leader's edge
    const kh = V.hits(m.keyTimes, t);
    for (let i = kh.i; i >= 0 && i > kh.i - 10; i--) {
      const age = t - m.keys[i].t;
      if (age > 1.2) break;
      const y = rect.t + rect.h * clamp(0.5 - (m.keys[i].midi - 72) * 0.012, 0.08, 0.92);
      hair(ctx, rect.l + 6, y, rect.l + 18, y, { alpha: 0.5 * (1 - age / 1.2), color: k.fg, width: 1.5 });
    }
    grain(k, 0.8);
    subtitles(k);
    readout(k, ['REWIND  <<', `TC ${timecode(m.at(9) - t)}`, `KEYS ${String(n).padStart(3, '0')}`], rect.l + 16, rect.t + 22);
  },

  /** 9–16 THE ROOM: double exposure snapped into register by each kick; the snare lights the window. */
  room(k) {
    const { rect, t, m } = k, kk = k.kick, pull = kk.age < 0.5 ? 1 - V.expoOut(kk.age / 0.5) * 0.85 : 0.15;
    const mis = misregister(k, 7, pull);
    room(k, { alpha: 0.24 });
    if (!k.low) room(k, { ...mis, alpha: 0.42, color: LAVENDER });
    windowGlow(k, k.snare.age < 0.6 ? 1 - k.snare.age / 0.6 : 0);
    grain(k, 0.5);
    subtitles(k);
    readout(k, ['ROOM', `TC ${timecode(t)}`, `REGISTER ${Math.round(Math.hypot(mis.dx, mis.dy)).toString().padStart(2, '0')} PX`], rect.l + 16, rect.t + 22);
  },

  /** 17–24 DOUBLE: the second print turned; no kick pulls it back until the drums return. */
  'deja-vu'(k) {
    const { ctx, rect, t, m, d } = k, kk = k.kick, drums = d.bar >= 21;
    const pull = drums && kk.age < 0.5 ? 1 - V.expoOut(kk.age / 0.5) * 0.8 : 0;
    const mis = misregister(k, 11, pull), rot = k.motion ? (drums ? 2 : 4) * (1 - pull) * Math.PI / 180 : 0;
    room(k, { alpha: 0.22 });
    if (!k.low) room(k, { ...mis, rot, alpha: 0.45, color: LAVENDER });
    windowGlow(k, k.snare.age < 0.6 ? 0.8 * (1 - k.snare.age / 0.6) : 0, mis);
    const a = `${String(d.bar).padStart(2, '0')}A`, b = `${String(d.bar - 16).padStart(2, '0')}B`;
    M.micro(ctx, a, rect.r - 16, rect.t + 22, { size: 8, align: 'right', alpha: 0.6 * k.calm, color: k.fg, weight: 800 });
    M.micro(ctx, b, rect.r - 14, rect.t + 24, { size: 8, align: 'right', alpha: 0.5 * k.calm, color: LAVENDER, weight: 800 });
    grain(k, 0.7);
    subtitles(k);
    readout(k, ['DEJA VU', `TC ${timecode(t)}  =  ${timecode(t - (m.at(17) - m.at(1)))}`, drums ? 'DRUMS RETURN' : 'NO DRUMS'], rect.l + 16, rect.t + 22);
  },

  /** 25–35 COLLAGE: each sung phrase pins a photograph that develops; the voice's contour. */
  latent(k) {
    const { ctx, rect, t, m, sec } = k, t0 = m.at(sec.from);
    const pinned = m.phrases.filter(p => p.t0 >= t0 - 0.1 && p.t0 <= t);
    const phantom = !k.low && isPhantomMode();
    pinned.forEach((p, i) => {
      const w = rect.w * (0.22 + 0.06 * hash(i, 5)), h = w * 0.74;
      const x = rect.l + rect.w * (0.08 + 0.62 * hash(i, 1)), y = rect.t + rect.h * (0.1 + 0.55 * hash(i, 2));
      const rot = (hash(i, 3) - 0.5) * 0.14, dev = clamp((t - p.t0) / (4 * k.spb), 0, 1);
      ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(k.motion ? rot : 0); ctx.translate(-w / 2, -h / 2);
      box(ctx, 0, 0, w, h, { fill: k.bg, alpha: 0.9 });
      box(ctx, 4, 4, w - 8, h - 14, { fill: k.fg, alpha: 0.03 + 0.09 * dev });
      const photo = phantom && i >= pinned.length - 3 ? phantomMemoryPlate(i) : null;
      if (photo) {
        ctx.save();
        ctx.globalAlpha *= 0.24 * (k.motion ? dev : 1) * k.calm;
        ctx.drawImage(photo, 4, 4, w - 8, h - 14);
        ctx.restore();
      } else if (!k.low) {
        hair(ctx, 4, h * 0.55, w - 4, h * 0.55, { alpha: 0.25 * dev, color: k.fg }); // a horizon
        S.disc(ctx, w * (0.3 + 0.4 * hash(i, 4)), h * 0.32, 3 + 3 * hash(i, 6), MINT, 0.8 * dev);
      }
      box(ctx, 0, 0, w, h, { stroke: k.fg, alpha: 0.3 });
      box(ctx, w * 0.4, -4, w * 0.2, 8, { fill: MINT, alpha: 0.7 }); // tape
      ctx.restore();
    });
    grain(k, 1);
    subtitles(k, { y: rect.b - 34 });
    readout(k, ['LATENT IMAGE', `TC ${timecode(t)}`, `PRINTS ${String(pinned.length).padStart(2, '0')}`], rect.l + 16, rect.t + 22);
  },

  /** 36–52 CONTACT SHEET: no voice; the film advances a frame per kick, hats tick the sprockets. */
  exposure(k) {
    const { ctx, rect, t, m } = k;
    const kh = V.hits(m.kicks, t), adv = k.motion ? V.expoOut(clamp(kh.age / 0.18, 0, 1)) : 1;
    const fh = rect.h / 4.2, fw = rect.w * 0.56, x = k.cx - fw / 2, idx = kh.i;
    for (let i = -2; i <= 3; i++) {
      const y = k.cy - fh / 2 + (i - (1 - adv)) * (fh + 10);
      if (y > rect.b || y + fh < rect.t) continue;
      const cur = i === 0, n = idx - i;
      frame(ctx, x, y, fw, fh, { color: k.fg, alpha: cur ? 0.42 : 0.18, width: cur ? 1.5 : 1, caption: n >= 0 ? `${String(n).padStart(3, '0')}${cur ? '  ▶' : ''}` : null });
      // what the frame remembers: the room again, smaller, one print per frame
      if (!k.low && Math.abs(i) <= 1) {
        const rx = x + 6, ry = y + 6, rw = fw - 12, rh = fh - 12;
        ctx.save(); ctx.beginPath(); ctx.rect(rx, ry, rw, rh); ctx.clip();
        room({ ...k, rect: { l: rx, t: ry, w: rw, h: rh, r: rx + rw, b: ry + rh }, cx: rx + rw / 2, cy: ry + rh / 2 }, { alpha: cur ? 0.3 : 0.15, dx: hash(n, 1) * 4 - 2 });
        ctx.restore();
      }
    }
    // the snare exposes the frame in the gate
    if (k.snare.age < 0.4) box(ctx, x + 2, k.cy - fh / 2 + 2, fw - 4, fh - 4, { fill: MINT, alpha: 0.5 * (1 - k.snare.age / 0.4) });
    // hats: sprocket ticks down both edges
    const hh = V.hits(m.hats, t);
    for (let i = hh.i; i >= 0 && i > hh.i - 6; i--) {
      const age = t - m.hats[i];
      if (age > 0.5) break;
      const y = rect.t + rect.h * ((i * 0.137) % 1);
      for (const ex of [rect.l + 8, rect.r - 14]) box(ctx, ex, y, 6, 4, { stroke: k.fg, alpha: 0.5 * (1 - age / 0.5) });
    }
    M.micro(ctx, 'NO VOICE', k.cx, rect.b - 24, { size: 8, align: 'center', alpha: 0.4 * k.calm, color: k.fg, weight: 800 });
    readout(k, ['EXPOSURE', `TC ${timecode(t)}`, `FRAME ${String(Math.max(0, idx)).padStart(3, '0')}`], rect.l + 16, rect.t + 22);
  },

  /** 53–61 BLEACH: the room erases, the film runs backwards, the voice alone. */
  fade(k) {
    const { ctx, rect, t, m, sec } = k, u = clamp((t - m.at(sec.from)) / (m.at(sec.to + 1) - m.at(sec.from)), 0, 1);
    room(k, { alpha: 0.24 * (1 - 0.5 * u), erase: k.motion ? u * 0.9 : 0 });
    if (!k.low) room(k, { ...misregister(k, 14 * u, 0), alpha: 0.3 * (1 - u), color: LAVENDER, erase: k.motion ? u : 0 });
    // the strip runs backwards along the left edge
    const off = k.motion ? ((t * 40) % 40) : 0;
    for (let y = rect.t - 40 + (40 - off); y < rect.b; y += 40) box(ctx, rect.l + 6, y, 10, 26, { stroke: k.fg, alpha: 0.16 });
    grain(k, 1.2);
    subtitles(k, { y: k.cy + rect.h * 0.18, alpha: 1 });
    readout(k, ['FADE  <<', `TC ${timecode(m.at(sec.to + 1) - (t - m.at(sec.from)))}`, `BLEACH ${Math.round(u * 100).toString().padStart(3, '0')}%`], rect.l + 22, rect.t + 22);
  },

  /** 62–75 RECONSTRUCTION: the two prints converge; the title prints twice and aligns on the voice. */
  'false-memory'(k) {
    const { ctx, rect, t, m, sec, cx } = k, u = clamp((t - m.at(sec.from)) / (m.at(sec.to + 1) - m.at(sec.from)), 0, 1);
    const kk = k.kick, pull = Math.max(u, kk.age < 0.4 ? 1 - kk.age / 0.4 : 0);
    const mis = misregister(k, 10 * (1 - u), pull);
    room(k, { alpha: 0.26, width: 1.25 });
    if (!k.low) room(k, { ...mis, alpha: 0.5, color: LAVENDER, width: 1.25 });
    windowGlow(k, k.snare.age < 0.5 ? 1 - k.snare.age / 0.5 : 0);
    // the title, printed twice: the second print sits off-register until a sung note lands
    const vh = V.hits(m.voiceTimes, t), sing = vh.age < 0.35 ? 1 - vh.age / 0.35 : 0;
    const size = T.fit('FALSE MEMORY', rect.h * 0.08, rect.w * 0.86, { aspect: 0.7 }), y = rect.t + rect.h * 0.08;
    const off = k.motion ? (1 - Math.max(sing, u * 0.6)) * 5 : 0;
    T.draw(ctx, 'FALSE MEMORY', cx, y, { size, aspect: 0.7, align: 'center', color: k.fg, mode: 'wire', lineWidth: 1, alpha: 0.45 * k.calm });
    T.draw(ctx, 'FALSE MEMORY', cx + off, y + off * 0.6, { size, aspect: 0.7, align: 'center', color: LAVENDER, mode: 'wire', lineWidth: 1.5, alpha: 0.7 * k.calm });
    grain(k, 0.6);
    subtitles(k, { big: true, y: rect.b - 34 });
    readout(k, ['RECONSTRUCTION', `TC ${timecode(t)}`, `REGISTER ${Math.round(Math.hypot(mis.dx, mis.dy)).toString().padStart(2, '0')} PX`], rect.l + 16, rect.t + rect.h * 0.08 + size + 14);
  },

  /** 76–80 TAPE STOP: everything slows; one photograph remains. */
  stop(k) {
    const { ctx, rect, t, m, sec, cx, cy, span } = k, u = clamp((t - m.at(sec.from)) / (m.at(sec.to + 1) - m.at(sec.from)), 0, 1);
    const w = span * 0.5, h = w * 0.72, rot = k.motion ? 2 * (1 - u) * Math.PI / 180 : 0;
    room(k, { alpha: 0.18 * (1 - u) });
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.translate(-cx, -cy);
    box(ctx, cx - w / 2, cy - h / 2, w, h, { fill: k.bg, alpha: 0.95 });
    box(ctx, cx - w / 2 + 6, cy - h / 2 + 6, w - 12, h - 22, { fill: k.fg, alpha: 0.08 });
    frame(ctx, cx - w / 2, cy - h / 2, w, h, { color: k.fg, alpha: 0.4 });
    ctx.restore();
    subtitles(k, { y: cy + h / 2 + 30 });
    readout(k, ['STOP', `TC ${timecode(t)}`, `SPEED ${Math.round((1 - u) * 100).toString().padStart(3, '0')}%`], rect.l + 16, rect.t + 22);
  },
};

// ------------------------------------------------------------------ count-in & final poster
function countIn(k) {
  const { ctx, rect, t, cx, span } = k;
  // the photograph develops: blank → grey; the title is stamped twice, the second print settling
  const lead = Math.min(4 * k.spb, 2.4), u = clamp(1 + t / lead, 0, 1);
  const w = span * 0.5, h = w * 0.72, y = rect.t + rect.h * 0.62;
  box(ctx, cx - w / 2 + 6, y + 6, w - 12, h - 22, { fill: k.fg, alpha: 0.1 * u });
  frame(ctx, cx - w / 2, y, w, h, { color: k.fg, alpha: 0.4, caption: 'TR.05' });
  const ts = T.fit('FALSE MEMORY', rect.h * 0.05, rect.w * 0.8, { aspect: 0.7 }), off = k.motion ? (1 - u) * 6 : 0;
  T.draw(ctx, 'FALSE MEMORY', cx, rect.t + rect.h * 0.05, { size: ts, aspect: 0.7, align: 'center', color: k.fg, mode: 'wire', lineWidth: 1.5, alpha: 0.8 });
  T.draw(ctx, 'FALSE MEMORY', cx + off, rect.t + rect.h * 0.05 + off * 0.5, { size: ts, aspect: 0.7, align: 'center', color: LAVENDER, mode: 'wire', lineWidth: 1.5, alpha: 0.7 });
  readout(k, ['TR.05  ·  F MINOR  ·  136 BPM  ·  4/4 (2/4 AT 36)'], cx, rect.t + rect.h * 0.05 + ts + 14, { align: 'center' });
}

function finalPoster(k) {
  const { ctx, rect, t, cx, cy, span, s } = k;
  const clearAt = s.track.clearAt, u = k.motion ? clamp((t - clearAt) / (2 * k.spb), 0, 1) : 1;
  // the two prints come into register and become one photograph
  const w = span * 0.62, h = w * 0.72, off = (1 - ease(u)) * 8, rot = (1 - ease(u)) * 4 * Math.PI / 180;
  box(ctx, cx - w / 2 + 6, cy - h / 2 + 6, w - 12, h - 22, { fill: k.fg, alpha: 0.08 });
  room({ ...k, rect: { l: cx - w / 2 + 6, t: cy - h / 2 + 6, w: w - 12, h: h - 22, r: cx + w / 2 - 6, b: cy + h / 2 - 16 } }, { alpha: 0.35 });
  frame(ctx, cx - w / 2, cy - h / 2, w, h, { color: k.fg, alpha: 0.6, width: 1.5 });
  ctx.save(); ctx.translate(cx + off, cy + off); ctx.rotate(rot); ctx.translate(-cx, -cy);
  frame(ctx, cx - w / 2, cy - h / 2, w, h, { color: LAVENDER, alpha: 0.8 * (1 - ease(u)) + 0.2, width: 1.5 });
  ctx.restore();
  const a = k.motion ? ease(clamp((t - clearAt - 0.4) / 0.8, 0, 1)) : 1;
  const ts = T.fit('MEMORY', rect.h * 0.1, rect.w * 0.84, { aspect: 0.7 });
  T.draw(ctx, 'FALSE', cx, rect.t + rect.h * 0.06, { size: ts, aspect: 0.7, align: 'center', color: k.fg, mode: 'wire', lineWidth: 1.5, alpha: a });
  T.draw(ctx, 'MEMORY', cx, rect.t + rect.h * 0.06 + ts + 8, { size: ts, aspect: 0.7, align: 'center', color: k.fg, alpha: a });
  S.cropMarks(ctx, rect.l + 8, rect.t + 8, rect.w - 16, rect.h - 16, 18, { width: 2, color: k.fg, alpha: 0.7 * a, out: 0 });
  readout({ ...k, calm: 1 }, ['TR.05  FALSE MEMORY', 'THE ROOM NEVER EXISTED', 'IN REGISTER  ·  00 PX'], rect.r - 12, rect.b - 44, { align: 'right', alpha: a });
}

export const presentation = {
  ownsText: true,
  // photo paper throughout: no full-field change of ground, no inversion (no invertAt)
  scheme: () => 'paper',
  transitions: {
    room: { mask: 'iris', beats: 1 },
    'deja-vu': { mask: 'blinds', beats: 1 },
    latent: { mask: 'diagonal', beats: 1 },
    exposure: { mask: 'blinds', beats: 0.5 },
    fade: { mask: 'iris', beats: 2 },
    'false-memory': { mask: 'type', word: 'MEMORY', beats: 1 },
  },
  furniture: (sec, t) => (t < 0 ? 0.6 : { rewind: 0.85, room: 0.7, 'deja-vu': 0.7, latent: 0.6, exposure: 0.45, fade: 0.8, 'false-memory': 0.4, stop: 0.85 }[sec?.id] ?? 0.8),

  draw(ctx, rect, t, s, d, space, effects, st, sec = st?.section) {
    if (!st) return;
    const m = music(s.track.tempo);
    const k = {
      ctx, rect, t, s, d, st, m, sec, fg: st.scheme.fg, bg: st.scheme.bg, accent: st.accent ?? TH.accent,
      W: st.W, H: st.H, cx: st.cx, cy: st.cy, span: Math.min(rect.w, rect.h), spb: st.spb,
      calm: st.calm, motion: st.motion, rich: st.rich, low: st.low,
      kick: V.hits(m.kicks, t), snare: V.hits(m.snares, t),
    };
    ctx.save();
    if (t < 0) {
      countIn(k);
      drawPhantomStage(k);
    } else if (!sec || t >= s.track.clearAt) {
      finalPoster(k);
      drawPhantomStage(k);
    } else {
      drawPhantomLocation(k);
      (SCENES[sec.id] ?? SCENES.rewind)(k);
      drawPhantomStage(k);
      drawMemories(k);
    }
    ctx.restore();
  },

  // A PERFECT is a print in register: crop marks close on the note and a periwinkle second print
  // lands exactly on it — outlines only. The shared mark inverts a 60 px square, which on photo
  // paper is an ink flash at every hit (4 flashes/s in a quadrant of a 304×390 field, EXPERT).
  // A hit by an attack keeps the shared inversion: that one should be felt.
  impact(ctx, im, age, r, st) {
    if (im.kind !== 'just') return false;
    const u = age / 0.07, s = r * (1.25 - 0.45 * u), x = Math.round(im.x - s / 2), y = Math.round(im.y - s / 2);
    M.brackets(ctx, x, y, s, s, Math.max(5, s * 0.22), { color: st.scheme.fg, width: 1.5, alpha: 1 - 0.4 * u });
    ctx.save();
    ctx.globalAlpha *= 0.9 * (1 - u);
    ctx.strokeStyle = st.accent ?? TH.accent; ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 2.5, y + 2.5, s - 4, s - 4);
    ctx.restore();
    return true;
  },
  onResonance(ctx, rect, t, st, events = []) {
    if (!ctx || !rect || !st || !events?.length) return false;
    const fg = st.scheme?.fg ?? TH.ink;
    const bg = st.scheme?.bg ?? TH.paper;
    const calm = safeNum(st.calm, 1);
    const motion = st.motion !== false;
    const low = Boolean(st.low);
    const peri = safeAccent(st.accent ?? TH.accent, bg, fg, 2.2);
    const phantom = isPhantomMode();

    for (const ev of events.slice(-6)) {
      if (!ev || ev.isHit || !ev.isPositive) continue;
      const age = Math.max(0, t - safeNum(ev.t, t));
      const life = age / (ev.action === 'phase' ? 0.56 : 0.4);
      if (life < 0 || life >= 1) continue;
      const env = (1 - life) * (1 - life);
      const px = safeNum(ev.px, rect.l + safeNum(ev.x, 0.5) * rect.w);
      const py = safeNum(ev.py, rect.t + safeNum(ev.y, 0.5) * rect.h);
      const r = (ev.action === 'phase' ? 28 : 15) + (motion ? 16 * life : 3);
      const alpha = boundedAlpha(0.28 * env * calm, 0.34);

      if (!low) {
        prismaticShards(ctx, px, py, {
          count: phantom ? 4 : 3,
          radius: r * 0.9,
          spread: motion ? life * 8 : 2,
          color: fg,
          accent: peri,
          alpha: boundedAlpha(alpha * 0.72, 0.26),
          seed: Math.round(safeNum(ev.x, 0.5) * 100 + safeNum(ev.y, 0.5) * 17),
          reducedMotion: !motion,
          low,
        });
      }
      safeBloomRing(ctx, px, py, r * 0.78, {
        color: LAVENDER, accent: fg, bg, alpha: boundedAlpha(alpha * 0.85, 0.28), maxAlpha: 0.28, rings: 1, reducedMotion: !motion, low,
      });
      // Misregistered film crop bracket
      const slip = motion ? 2.5 * (1 - life) : 1.5;
      const sz = r * 1.15;
      M.brackets(ctx, px - sz / 2 + slip, py - sz / 2 - slip, sz, sz, Math.max(4, sz * 0.2), {
        color: phantom ? peri : fg, width: 1.1, alpha: boundedAlpha(alpha * 0.8, 0.28),
      });
    }
    return false;
  },
};

export { memoriesOf };
