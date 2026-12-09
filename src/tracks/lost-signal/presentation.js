// TRACK 01 — LOST SIGNAL : art direction.
//
// Each section is a different poster, and each musical phrase re-composes it. Compositions are
// built from six presets (CENTRIPETAL · DIAGONAL · ASYMMETRIC · FRAGMENTED · EDITORIAL ·
// NEGATIVE SPACE), the heavy shapes in shapes.js, NP GRID lettering and the fine furniture in
// motifs.js.
//
//   INTRO      SIGNAL ACQUISITION   negative space → asymmetric. A heavy arc is assembled note by note.
//   BUILD      SYSTEM FORMATION     diagonal → fragmented. Objects dock, frames contract, pink arrives.
//   DROP       SIGNAL RUPTURE       carrier engraving → raised reflection → ascending terraces.
//   BREAKDOWN  PAPER VOID           its own paper-ground poster: ink disc, halftone, one piano staff.
//   FINAL      TOTAL DECONSTRUCTION fragmented → centripetal → peak → collapse.
//   OUTRO      TRANSMISSION END     letters and arc break into pixels; the last frame is a poster.
//
// Motion rules by instrument (all from score.js, never from the frame clock):
//   melody → assembles (arc segments, letter modules)      kick  → anticipation + overshoot of the hero
//   snare  → cuts (letter slices, glitch bands)            bass  → slow breathing of masses
//   crash  → hard re-composition (preset / layout change)
//
// Everything here is drawn under the hazards and retreats with st.calm when the chart is busy.
// Hot pink inside the playfield is always a deep tint (shapes.signalField); full-strength pink
// lives in the margins and HUD bands, so a solid pink shape inside the field is always a hazard.
import * as M from '../../render/motifs.js';
import * as S from '../../render/shapes.js';
import * as T from '../../render/lettering.js';
import * as V from '../../render/motion.js';
import { telemetryTicks, safeBloomRing, phaseGate, boundedAlpha, safeAccent, safeNum } from '../../render/creative-lib.js';
import { MELODY, buildScore } from './score.js';

const { INK, SIGNAL, TAU, clamp, ease, hash, lerp } = M;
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
      kicks: times(drums.kick), snares: times(drums.snare.filter(x => !x.roll)), rolls: times(drums.snare.filter(x => x.roll)),
      crashes: times(drums.crash), at: (bar, step = 0) => tempo.posToSec(bar, step),
    };
    m.noteTimes = m.notes.map(n => n.t);
    scores.set(tempo, m);
  }
  return m;
}
const lastIndex = (list, t) => V.hits(list, t).i;

export const presentation = {
  invertAt: [43, 6],
  ownsText: true,
  scheme: sec => (sec?.id === 'breakdown' ? 'paper' : 'dark'),
  transitions: {
    build: { beats: 1, mask: 'diagonal' },
    breakdown: { beats: 1.5, mask: 'type', word: 'VOID' },
    final: { beats: 0.75, mask: 'blinds' },
    outro: { beats: 1.5, mask: 'iris' },
  },
  /** furniture strength per section (fine rulers/frames under the composition) */
  furniture: sec => ({ intro: 1, build: 0.9, drop: 0.55, breakdown: 0.8, final: 0.45, outro: 0.8 }[sec?.id] ?? 1),
  draw(ctx, rect, t, s, beat, space, effects, st, sec = st?.section) {
    if (!st) return;
    const sch = st.scheme, m = music(s.track.tempo);
    const k = {
      ctx, rect, t, s, beat, st, m, sch, fg: sch.fg, bg: sch.bg, W: st.W, H: st.H, cx: st.cx, cy: st.cy,
      span: Math.min(rect.w, rect.h), calm: st.calm, motion: st.motion, rich: st.rich, low: st.low, spb: st.spb,
      bf: beat.beatFloat, bi: Math.floor(beat.beatFloat), bass: s.bass ?? 0, effects,
      kick: V.hits(m.kicks, t), snare: V.hits(m.snares, t), crash: V.hits(m.crashes, t), note: V.hits(m.noteTimes, t),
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
    const cyan = safeAccent('#38BDF8', bg, fg, 3);
    const calm = safeNum(st.calm, 1);
    const motion = st.motion !== false;
    const span = Math.min(rect.w, rect.h);
    let maxCombo = 0;
    let lastEnergy = 0;
    const slice = events.slice(-6);
    for (const ev of slice) {
      if (!ev || ev.isHit || !ev.isPositive) continue;
      const age = Math.max(0, t - safeNum(ev.t, t));
      const life = age / (ev.action === 'phase' ? 0.55 : 0.36);
      if (life < 0 || life >= 1) continue;
      const env = (1 - life) * (1 - life);
      const px = safeNum(ev.px, rect.l + safeNum(ev.x, 0.5) * rect.w);
      const py = safeNum(ev.py, rect.t + safeNum(ev.y, 0.5) * rect.h);
      const r = (ev.action === 'phase' ? 28 : 16) + (motion ? 18 * life : 4);
      const alpha = boundedAlpha(0.32 * env * calm, 0.38);
      if (ev.action === 'phase') {
        phaseGate(ctx, px, py, r, { sides: 4, progress: 1 - life * 0.25, rot: motion ? life * 0.45 : 0, color: fg, accent: cyan, alpha, reducedMotion: !motion });
      } else {
        safeBloomRing(ctx, px, py, r, { color: fg, accent: cyan, bg, alpha, maxAlpha: 0.36, rings: ev.cadence ? 2 : 1, reducedMotion: !motion, low: Boolean(st.low) });
        if (!st.low && alpha > 0.05) M.crosshair(ctx, px, py, Math.max(8, r * 0.48), { gap: 4, color: cyan, alpha: boundedAlpha(alpha * 0.85, 0.32), box: 1.5 });
      }
      if (ev.combo > maxCombo) maxCombo = ev.combo;
      lastEnergy = Math.max(lastEnergy, env);
    }
    if (lastEnergy > 0.04 && !st.low) {
      const progress = clamp(maxCombo / 48, 0.08, 1);
      telemetryTicks(ctx, rect.l + 14, rect.b - 18, Math.min(110, span * 0.28), 7, {
        count: 10, majorEvery: 5, progress, color: fg, accent: cyan, alpha: boundedAlpha(0.28 * lastEnergy * calm, 0.32), low: Boolean(st.low),
      });
    }
    return false;
  },
};

// ------------------------------------------------------------------ helpers
/** Active chart text event by its text, as { u: age, life: 0..1, e } or null. */
function textEvent(k, text) {
  for (const e of k.effects) {
    if (e.type !== 'text' || e.text !== text) continue;
    const u = k.t - e.tHit, dur = (e.dur || 2) * k.spb;
    if (u >= 0 && u <= dur) return { u, life: u / dur, e };
  }
  return null;
}
const keyed = (k, text) => k.m.at(...(k.s.track.chart.find(e => e.type === 'text' && e.text === text)?.at ?? [1, 0]));

/** Modules fly in from scattered positions, one after another, and overshoot into place. */
const assemble = (u, seed, spread = 70) => (gi, pi) => {
  const order = hash(seed + gi * 13, pi, 5), q = clamp((u - order * 0.55) / 0.45, 0, 1);
  if (q <= 0) return null;
  const b = V.backOut(q, 2.2), j = 1 - b;
  return { dx: (hash(seed, gi, pi) - 0.5) * spread * j, dy: (hash(seed + 1, gi, pi) - 0.5) * spread * j, s: 0.35 + 0.65 * b };
};
/** Modules shrink to pixels and drift onto a coarse grid. */
const pixelate = (u, seed, grid = 14) => (gi, pi, p) => {
  const q = clamp((u - hash(seed + gi, pi, 9) * 0.5) / 0.5, 0, 1);
  if (q >= 1) return null;
  const tx = (Math.round((p.cx + (hash(seed, gi, pi) - 0.5) * 120) / grid) * grid - p.cx) * ease(q);
  const ty = (Math.round((p.cy + 40 + hash(seed + 2, gi, pi) * 120) / grid) * grid - p.cy) * ease(q);
  return { dx: tx, dy: ty, s: lerp(1, 0.16, ease(q)), a: q > 0.85 ? (1 - q) / 0.15 : 1 };
};
/** Snare cut: modules above/below the slit slide apart, held for the first part of the hit. */
const sliceOnSnare = (k, amount = 12) => {
  const age = k.snare.age;
  if (!k.motion || age > 0.14) return null;
  const a = amount * (1 - V.smooth(age / 0.14));
  return (gi, pi, p) => ({ dx: p.row < 2.5 ? -a : a });
};

function readout(k, lines, x, y, { align = 'left', alpha = 0.7, color = k.fg } = {}) {
  lines.forEach((line, i) => M.micro(k.ctx, line, x, y + i * 11, { size: 7, align, alpha: alpha * k.calm, color, weight: 700 }));
}
function glitchOn(k, env, amount, window = 0.08) {
  if (!k.rich || !(env.age < window)) return;
  k.st.glitch = Math.max(k.st.glitch, amount * (1 - env.age / window)); k.st.glitchSeed = env.i;
}
/** Square debris thrown from (x, y) on each hit in `list`. */
function rupture(k, list, x, y, { count = 14, life = 0.45, speed = 1.4, big = false, color = k.fg } = {}) {
  const { ctx, t, span, calm } = k;
  if (k.low) count = Math.ceil(count / 3);
  ctx.save(); ctx.lineWidth = 1.5;
  for (let j = lastIndex(list, t); j >= 0 && t - list[j] < life; j--) {
    const age = t - list[j], fade = (1 - age / life) * calm;
    for (let n = 0; n < count; n++) {
      const a = hash(j, n) * TAU, d = span * (0.1 + age * speed * (0.5 + hash(j, n, 2)));
      const size = (big ? 4 : 3) + Math.floor(hash(j, n, 3) * (big ? 12 : 6));
      const px = Math.round((x + Math.cos(a) * d) / 2) * 2, py = Math.round((y + Math.sin(a) * d) / 2) * 2;
      ctx.globalAlpha = fade;
      if (n % 5 === 0) { ctx.strokeStyle = SIGNAL; ctx.strokeRect(px + 0.5, py + 0.5, size + 2, size + 2); }
      else { ctx.fillStyle = color; ctx.fillRect(px, py, size, size); }
    }
  }
  ctx.restore();
}

/**
 * The signal arc: a heavy band assembled from the melody. Note i adds the segment up to note
 * i+1, growing from a hairline to a heavy stroke across the window — a crescendo drawn as form.
 */
function signalArc(k, { from, to, ox, oy, R, a0, a1, maxW, alpha = 1, keep = 1, pix = 0, tip = true, color = k.fg }) {
  const { ctx, t, m } = k;
  const i0 = lastIndex(m.noteTimes, from - 1e-6) + 1, i1 = lastIndex(m.noteTimes, Math.min(t, to));
  if (i1 < i0) return null;
  const N = Math.max(1, lastIndex(m.noteTimes, to) - i0 + 1);
  const ang = time => a0 + (a1 - a0) * clamp((time - from) / (to - from), 0, 1);
  let tipAt = null;
  for (let i = i0; i <= i1; i++) {
    if (keep < 1 && hash(i, 21) > keep) continue;
    const n = m.notes[i], end = i < i1 ? m.notes[i + 1].t : Math.min(t, to);
    const grow = k.motion ? V.backOut(clamp((t - n.t) / 0.22, 0, 1), 2.4) : 1;
    const w = lerp(2.5, maxW, ease((i - i0) / N)) * grow, r = R + (n.midi - 82) * 0.9 - (maxW - w) * 0.25;
    const seam = 1.6 / r, s0 = ang(n.t) + seam, s1 = Math.max(s0 + 0.002, ang(end) - seam);
    if (pix > 0) { // dissolve: segment breaks into squares
      const q = clamp(pix * 1.4 - hash(i, 3) * 0.4, 0, 1), cells = 4;
      for (let c = 0; c < cells; c++) {
        const a = lerp(s0, s1, (c + 0.5) / cells), sz = Math.max(2, w * (1 - q) + 4 * q);
        const px = ox + Math.cos(a) * r + (hash(i, c) - 0.5) * 50 * q, py = oy + Math.sin(a) * r + hash(i, c, 2) * 70 * q;
        ctx.save(); ctx.globalAlpha = alpha * (1 - q * 0.6); ctx.fillStyle = color;
        ctx.fillRect(Math.round(px - sz / 2), Math.round(py - sz / 2), Math.round(sz), Math.round(sz)); ctx.restore();
      }
    } else S.band(ctx, ox, oy, r, w, s0, s1, color, alpha);
    if (i === i1) tipAt = { x: ox + Math.cos(s1) * r, y: oy + Math.sin(s1) * r, n, w };
  }
  if (tip && tipAt && alpha > 0.05) {
    const age = t - tipAt.n.t, sz = 9 + 6 * Math.max(0, 1 - age / 0.25);
    ctx.save(); ctx.fillStyle = SIGNAL; ctx.globalAlpha = alpha; ctx.fillRect(tipAt.x - sz / 2, tipAt.y - sz / 2, sz, sz); ctx.restore();
    M.micro(ctx, tipAt.n.name, tipAt.x + 12, tipAt.y - 8, { size: 8, weight: 800, alpha: alpha * 0.9, color: k.fg }); // note only: numbers by the player read as HUD
  }
  return tipAt;
}

// ------------------------------------------------------------------ scenes
const SCENES = {
  // ============================================================ INTRO — SIGNAL ACQUISITION
  intro(k) {
    const { ctx, rect, t, span, calm, sec, W, fg, barIn, spb } = k;
    // anticipation into BUILD: the whole poster draws back over the last half bar
    const pre = clamp((t - (sec.end - spb * 2)) / (spb * 2), 0, 1);
    if (pre > 0 && k.motion) { const sc = 1 - 0.03 * V.backIn(pre); ctx.translate(k.cx, k.cy); ctx.scale(sc, sc); ctx.rotate(-0.02 * V.backIn(pre)); ctx.translate(-k.cx, -k.cy); }
    const R = Math.min(W * 0.78, rect.h * 0.66), ox = rect.l - 6, oy = rect.b - rect.h * 0.04;
    // ghost arcs: the structure the signal will become
    M.arc(ctx, ox, oy, R * 1.1, -Math.PI * 0.52, Math.PI * 0.02, { alpha: 0.28 * calm, ticks: 3, tickLen: 5, majorEvery: 5, color: fg });
    M.arc(ctx, ox, oy, R * 0.78, -Math.PI * 0.52, Math.PI * 0.02, { alpha: 0.18 * calm, dash: [2, 7], color: fg });
    signalArc(k, { from: sec.start, to: sec.end, ox, oy, R, a0: -Math.PI * 0.5, a1: 0, maxW: span * 0.15, alpha: calm });
    // NEGATIVE SPACE (1–4): one coordinate, everything else is air
    M.crosshair(ctx, k.cx, k.cy, 16, { gap: 5, alpha: 0.6 * calm, box: 2.5, color: fg });
    readout(k, [`SCAN ${String(barIn + 1).padStart(2, '0')}/08`, `CARRIER ${barIn < 4 ? '- - -' : 'WEAK'}`, `GAIN -${(24 - k.p * 18).toFixed(1)}dB`, 'MOTIF S  F / Ab / C'], rect.l + 20, rect.t + 34);
    // ASYMMETRIC (5–8): the name assembles in the upper right, against the arc's weight
    const lost = textEvent(k, 'LOST') ?? (t >= keyed(k, 'LOST') ? { u: 9 } : null);
    const signal = textEvent(k, 'SIGNAL') ?? (t >= keyed(k, 'SIGNAL') ? { u: 9 } : null);
    const size = T.fit('SIGNAL', rect.h * 0.2, rect.w * 0.66, { aspect: 0.66 });
    const x = rect.r - 8, y = rect.t + rect.h * 0.08;
    if (lost) T.draw(ctx, 'LOST', x, y, { size: size * 1.18, aspect: 0.66, align: 'right', color: fg, alpha: calm, part: k.motion ? assemble(lost.u / spb, 3) : null });
    if (signal) T.draw(ctx, 'SIGNAL', x, y + size * 1.18 + 10, { size, aspect: 0.66, align: 'right', color: fg, alpha: calm, mode: 'stencil', gap: 3, part: k.motion ? assemble(signal.u / spb, 7) : null });
    if (lost) M.micro(ctx, '05.0 / ACQUIRED', x, y - 6, { size: 7, align: 'right', alpha: 0.75 * calm, color: fg, weight: 700 });
    const type = textEvent(k, 'LOST SIGNAL');
    if (type) M.micro(ctx, 'LOST SIGNAL'.slice(0, Math.floor(type.u * 22)), rect.l + 20, rect.t + 22, { size: 11, weight: 800, alpha: 0.95, color: fg });
  },

  // ============================================================ BUILD — SYSTEM FORMATION
  build(k) {
    const { ctx, rect, t, span, calm, barIn, beat, spb, fg, W, H, m, sec } = k;
    const holdAt = m.at(16, 14), frozen = t >= holdAt; // the pre-drop gap: everything holds
    const tt = frozen ? holdAt : t;
    const along = f => [rect.l + rect.w * f, rect.t + rect.h * f];
    // positions move once per bar, overshooting into place
    const barU = k.motion ? V.backOut(clamp(((tt - sec.start) / (spb * 4)) % 1 * 4, 0, 1)) : 1;
    const step = (from, to) => lerp(from, to, Math.min(1, (barIn + barU) / 4));
    const kb = k.motion ? V.kickBody(k.kick, 0.06) : 0;

    // pink arrives: footer from bar 13, header from bar 15, a deep wedge on the lower right
    if (barIn >= 4) k.st.band.bottom = SIGNAL;
    if (barIn >= 6) k.st.band.top = SIGNAL;
    S.signalField(ctx, rect, W, H, c => { const [x, y] = along(0.86); c.moveTo(x - 30, y + 80); c.lineTo(W + 40, y - 160); c.lineTo(W + 40, H); c.lineTo(x - 140, H); c.closePath(); }, { alpha: calm * (0.4 + 0.6 * k.p) });

    // the diagonal axis
    ctx.save(); ctx.strokeStyle = fg; ctx.globalAlpha = 0.4 * calm; ctx.setLineDash([3, 6]);
    ctx.beginPath(); ctx.moveTo(rect.l, rect.t); ctx.lineTo(rect.r, rect.b); ctx.stroke(); ctx.restore();
    // arp accents (3+3+2) march down the axis
    const acc = [0, 3, 6, 8, 11, 14];
    for (let i = 0; i < 16; i++) {
      const [x, y] = along(0.06 + i * 0.058), on = i === beat.step, a = acc.includes(i);
      ctx.save(); ctx.fillStyle = on ? SIGNAL : fg; ctx.globalAlpha = (on ? 1 : a ? 0.6 : 0.25) * calm;
      const s = on ? 10 : a ? 6 : 3; ctx.fillRect(x - s / 2 + 26, y - s / 2 - 14, s, s); ctx.restore();
    }

    if (barIn < 4) {
      // ---------------- DIAGONAL: half-donut A and circle/square B travel the axis and dock
      const fa = step(0.18, 0.42), fb = step(0.72, 0.5);
      const [ax, ay] = along(fa), [bx, by] = along(fb), sz = span * 0.3 * (1 + kb);
      const rot = Math.floor(k.bf) * Math.PI / 2;
      S.band(ctx, ax, ay, sz * 0.5, sz * 0.32, rot, rot + Math.PI, fg, calm);
      S.hybrid(ctx, bx - sz / 2, by - sz / 2, sz, Math.floor(k.bf) % 4, fg, calm, 0.5);
      M.micro(ctx, `OBJ.A ${fa.toFixed(2)}`, ax + sz * 0.6, ay - 6, { size: 7, color: fg, alpha: 0.8 * calm, weight: 700 });
      M.micro(ctx, `OBJ.B ${fb.toFixed(2)}`, bx + sz * 0.62, by + 4, { size: 7, color: fg, alpha: 0.8 * calm, weight: 700 });
      S.cropMarks(ctx, bx - sz / 2, by - sz / 2, sz, sz, 14, { width: 2, color: fg, alpha: 0.8 * calm, out: 6 });
      readout(k, [`FORMATION ${String(barIn + 9).padStart(2, '0')}`, `DOCK ${(1 - Math.abs(fa - fb) / 0.54).toFixed(2)}`], rect.r - 20, rect.t + 34, { align: 'right' });
    } else {
      // ---------------- FRAGMENTED: frames contract, the docked object comes apart
      const level = (barIn - 4) + (barIn >= 7 ? (beat.beat - 1) / 4 : 0);
      for (let i = 0; i <= barIn - 4; i++) {
        const lv = i === barIn - 4 ? level : i, ix = rect.w * 0.07 * (lv + 1), iy = rect.h * 0.07 * (lv + 1);
        M.frame(ctx, rect.l + ix, rect.t + iy, rect.w - ix * 2, rect.h - iy * 2, { segs: 3 + i, gapFrac: 0.24, width: i === barIn - 4 ? 5 : 1, alpha: (i === barIn - 4 ? 0.95 : 0.3) * calm, seed: i, color: fg });
      }
      const [cx, cy] = along(0.46), sz = span * 0.34 * (1 + kb), spread = (barIn - 4 + ((tt - sec.start) / (spb * 4)) % 1) * 9;
      for (let q = 0; q < 4; q++) { // the docked form, quartered and drifting apart
        const dx = (q % 2 ? 1 : -1) * spread, dy = (q < 2 ? -1 : 1) * spread;
        ctx.save(); ctx.translate(dx, dy); ctx.beginPath(); ctx.rect(cx + (q % 2 ? 0 : -sz), cy + (q < 2 ? -sz : 0), sz, sz); ctx.clip();
        S.disc(ctx, cx, cy, sz * 0.62, fg, calm); S.disc(ctx, cx, cy, sz * 0.26, k.bg, calm);
        ctx.restore();
      }
      S.checker(ctx, rect.l + 8, rect.b - 8 - 6 * 12, 3 + (barIn - 4) * 2, 6, 12, { color: fg, alpha: 0.85 * calm, step: frozen ? 0 : Math.floor(k.bf * 2), holes: 0.15 });
      S.checker(ctx, rect.r - 8 - 4 * 10, rect.t + 40, 4, 2 + (barIn - 4), 10, { color: fg, alpha: 0.7 * calm, step: frozen ? 1 : Math.floor(k.bf) });
      // SYNC assembles on the snare rolls (bars 15–16)
      if (barIn >= 6 && !frozen) {
        const u = clamp((tt - m.at(15)) / (spb * 7), 0, 1), size = T.fit('SYNC', rect.h * 0.22, rect.w * 0.8, { aspect: 0.8 });
        T.draw(ctx, 'SYNC', k.cx, k.cy - size / 2, { size, aspect: 0.8, align: 'center', color: fg, alpha: calm, mode: 'stencil', gap: 3, part: k.motion ? assemble(u, 11, 110) : null });
      }
      readout(k, [`FRAME ${String(barIn - 3).padStart(2, '0')}/04`, `LOCK ${'#'.repeat(barIn + 1)}${'.'.repeat(7 - barIn)}`], rect.r - 20, rect.t + 34, { align: 'right' });
      glitchOn(k, k.kick, 5, 0.05);
    }
    if (frozen) {
      // SIGNAL FOUND — held, stamped, pink
      const size = T.fit('SIGNAL', rect.h * 0.2, rect.w * 0.92);
      T.draw(ctx, 'SIGNAL', k.cx, k.cy - size - 4, { size, align: 'center', color: fg, mode: 'stencil', gap: 3 });
      T.draw(ctx, 'FOUND', k.cx, k.cy + 4, { size, align: 'center', color: SIGNAL, mode: 'wire', lineWidth: 2 });
      M.micro(ctx, '16.14  HOLD', k.cx, k.cy + size + 20, { size: 8, align: 'center', color: fg, weight: 800 });
    }
  },

  // ============================================================ DROP — SIGNAL RUPTURE
  drop(k) {
    k.st.band.bottom = SIGNAL;
    if (k.t < k.m.at(29) && k.crash.age < k.spb * 2) k.st.band.top = SIGNAL;
    // Use exact score boundaries: barIn may round down on a phrase's first frame.
    if (k.t < k.m.at(21)) {
      dropCentripetal(k);
      rupture(k, k.m.snares, k.cx, k.cy, {});
      rupture(k, k.m.crashes, k.cx, k.cy, { count: 26, life: 0.8, speed: 1.1, big: true });
      glitchOn(k, k.snare, 10);
    } else {
      // The new plates are the accent; no competing snare debris, ghost flashes or
      // full-field glitch. An outgoing DROP during the PAPER transition holds its last plate.
      dropRaisedCarrier(k, k.t < k.m.at(25) ? 21 : 25);
    }
  },

  // ============================================================ BREAKDOWN — PAPER VOID
  breakdown(k) {
    const { ctx, rect, t, m, span, calm, W, H, barIn, spb, beat, sec } = k;
    const editorial = barIn >= 4;
    const breathe = 1 + k.bass * 0.03 + (k.motion ? 0.012 * Math.sin(k.bf * Math.PI / 2) : 0);
    // halftone falls from the lower-left corner
    S.halftone(ctx, rect.l, rect.t + rect.h * 0.48, rect.w * 0.7, rect.h * 0.52, { cell: 8, color: INK, from: 3, alpha: 0.55 * calm, dpr: k.st.dpr });
    // the ink disc, with its pink plate slipped out of register
    const disc = editorial
      ? { x: rect.l + rect.w * 0.18, y: rect.b - rect.h * 0.16, r: span * 0.5 }
      : { x: rect.r - rect.w * 0.12, y: rect.t + rect.h * 0.27, r: span * 0.44 };
    const slip = k.motion ? 10 + 4 * Math.sin(k.bf * Math.PI / 4) : 10;
    S.signalField(ctx, rect, W, H, c => { c.moveTo(disc.x + slip + disc.r * breathe, disc.y + slip * 0.8); c.arc(disc.x + slip, disc.y + slip * 0.8, disc.r * breathe, 0, TAU); }, { alpha: calm, inner: 0.32 });
    S.disc(ctx, disc.x, disc.y, disc.r * breathe, INK, calm);
    S.band(ctx, disc.x, disc.y, disc.r * 1.18, 2, 0, TAU, INK, 0.6 * calm);
    M.arc(ctx, disc.x, disc.y, disc.r * 1.3, 0, TAU, { alpha: 0.5 * calm, ticks: 6, tickLen: 6, majorEvery: 5, width: 0.01, color: INK });
    // a single piano staff in open space
    const playX = rect.l + rect.w * 0.3, pps = rect.w * 0.2, base = editorial ? rect.t + rect.h * 0.62 : rect.t + rect.h * 0.66;
    const yOf = midi => base - (midi - 82) * 3.6;
    ctx.save(); ctx.fillStyle = INK;
    for (let i = 0; i < 5; i++) { ctx.globalAlpha = 0.35 * calm; ctx.fillRect(rect.l, base + (i - 2) * 12, rect.w, 1); }
    ctx.globalAlpha = 0.8 * calm; ctx.fillRect(playX, base - 60, 2, 120);
    const from = lastIndex(m.noteTimes, t - 2.4) + 1, to = lastIndex(m.noteTimes, t + 3.6);
    let sounding = null;
    for (let i = Math.max(0, from); i <= to; i++) {
      const n = m.notes[i], x0 = playX + (n.t - t) * pps, x1 = playX + (n.end - t) * pps, y = yOf(n.midi), on = n.t <= t && t < n.end;
      if (on) sounding = n;
      ctx.globalAlpha = (on ? 1 : n.end <= t ? 0.35 : 0.7) * calm;
      if (n.t > t) { ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(x0 + 0.5, y - 2.5, Math.max(3, x1 - x0 - 3), 5); }
      else ctx.fillRect(x0, y - 2.5, Math.max(3, x1 - x0 - 3), 5);
    }
    ctx.restore();
    if (sounding) M.micro(ctx, sounding.name, playX + 6, yOf(sounding.midi) - 8, { size: 9, weight: 800, alpha: calm, color: INK });
    M.micro(ctx, 'PIANO / MOTIF S INVERTED', playX + 6, base - 52, { size: 7, alpha: 0.85 * calm, color: INK, weight: 700 });

    if (!editorial) {
      // ---------------- NEGATIVE SPACE: words alone in the white
      for (const [word, y] of [['NO CARRIER', rect.t + rect.h * 0.08], ['RETRYING', rect.t + rect.h * 0.4]]) {
        const ev = textEvent(k, word);
        if (!ev) continue;
        const a = Math.min(1, ev.u / 0.2) * (ev.life > 0.85 ? (1 - ev.life) / 0.15 : 1);
        const size = T.fit(word, rect.h * 0.075, rect.w * 0.55);
        T.draw(ctx, word, rect.l + 20, y, { size, color: INK, alpha: a * calm, part: k.motion ? assemble(ev.u / spb * 1.5, word.length) : null });
        M.micro(ctx, `${ev.e.at[0]}.${ev.e.at[1]}  SIGNAL STATE`, rect.l + 20, y - 6, { size: 7, alpha: 0.8 * a * calm, color: INK, weight: 700 });
      }
      readout(k, [`RETRY ${String(barIn + 1).padStart(2, '0')}`, `NOISE FLOOR -${(48 - k.p * 12).toFixed(0)}dB`], rect.r - 20, rect.b - 40, { align: 'right', color: INK });
    } else {
      // ---------------- EDITORIAL: ECHO set huge, a transmission log in columns
      const size = T.fit('ECHO', rect.h * 0.3, rect.w * 1.08, { aspect: 0.8 });
      const ev = textEvent(k, 'ECHO');
      T.draw(ctx, 'ECHO', rect.l - 6, rect.t + 22, { size, aspect: 0.8, color: INK, alpha: calm, mode: 'stencil', gap: 4, part: ev && k.motion ? assemble(ev.u / spb, 33, 90) : sliceOnSnare(k) });
      ctx.save(); ctx.fillStyle = INK; ctx.globalAlpha = calm;
      ctx.fillRect(rect.l, rect.t + 30 + size, rect.w, 4); ctx.fillStyle = SIGNAL; ctx.fillRect(rect.l, rect.t + 36 + size, rect.w * 0.28, 4); ctx.restore();
      const log = ['TX 33.0  ECHO RECEIVED', 'TX 33.2  CARRIER 0.12', 'TX 34.0  PHASE DRIFT', 'TX 34.3  RETRY', 'TX 35.0  RECONNECT', 'TX 35.2  BUFFER OK', 'TX 36.0  HANDSHAKE', 'TX 36.3  SYNC'];
      const lines = clamp(2 + Math.floor((t - sec.start - spb * 16) / spb), 0, log.length);
      log.slice(0, lines).forEach((line, i) => M.micro(ctx, line, rect.l + 20 + (i % 2) * rect.w * 0.48, rect.t + size + 58 + Math.floor(i / 2) * 12, { size: 8, color: INK, alpha: 0.9 * calm, weight: 700 }));
      const rc = textEvent(k, 'RECONNECT');
      if (rc) T.draw(ctx, 'RECONNECT'.slice(0, Math.floor(rc.u * 14)), rect.r - 10, rect.b - rect.h * 0.3, { size: rect.h * 0.06, align: 'right', color: INK, alpha: calm });
      // the structure returns in ink over bars 35–36
      const back = clamp((beat.bar - 35 + (beat.beatFloat % 4) / 4) / 2, 0, 1);
      if (back > 0) S.donut(ctx, k.cx, k.cy, span * 0.3, span * 0.05, { n: 6, fill: 0.7, rot: Math.floor(k.bf) * Math.PI / 6, color: INK, alpha: back * calm, keep: back, seed: 4 });
    }
  },

  // ============================================================ FINAL DROP — TOTAL DECONSTRUCTION
  final(k) {
    const { ctx, t, sec, spb, beat, m } = k;
    k.st.band.top = SIGNAL; k.st.band.bottom = SIGNAL;
    const bar44 = clamp((t - (sec.end - spb * 4)) / (spb * 4), 0, 1);
    if (bar44 > 0 && k.motion) { // collapse: the layout tilts and slips on bar 44
      ctx.translate(k.cx, k.cy); ctx.rotate(-0.09 * ease(bar44)); ctx.scale(1 + 0.05 * bar44, 1 + 0.05 * bar44); ctx.translate(-k.cx, -k.cy);
    }
    if (beat.bar < 41) finalFragmented(k);
    else finalCentripetal(k, bar44);
    rupture(k, m.snares, k.cx, k.cy, { count: 16 });
    rupture(k, m.crashes, k.cx, k.cy, { count: 30, life: 0.9, speed: 1.1, big: true });
    glitchOn(k, k.snare, 13);
    glitchOn(k, k.kick, 5, 0.05);
  },

  // ============================================================ OUTRO — TRANSMISSION END
  outro(k) {
    const { ctx, rect, span, calm, p, W, fg } = k;
    const decay = p ** 1.5; // the poster holds, then lets go
    // the intro arc returns, heavy, and breaks into squares
    const R = Math.min(W * 0.78, rect.h * 0.66), ox = rect.l - 6, oy = rect.b - rect.h * 0.04;
    signalArc(k, { from: k.m.at(1), to: k.m.at(9), ox, oy, R, a0: -Math.PI * 0.5, a1: 0, maxW: span * 0.15, alpha: calm, pix: decay, tip: false });
    // SIGNAL dissolves into pixels on a coarse grid
    const size = T.fit('SIGNAL', rect.h * 0.24, rect.w * 0.92);
    T.draw(ctx, 'SIGNAL', k.cx, rect.t + rect.h * 0.16, { size, align: 'center', color: fg, alpha: calm, mode: 'stencil', gap: 3, part: k.motion ? pixelate(decay * 1.2, 5) : null });
    S.donut(ctx, k.cx, k.cy + rect.h * 0.08, span * 0.24 * (1 - decay * 0.7), span * 0.05, { n: 6, fill: 0.7, rot: Math.floor(k.bf) * Math.PI / 6, color: fg, alpha: (1 - decay) * calm, keep: 1 - decay, seed: 8 });
    const left = Math.max(1, 4 - k.barIn);
    readout(k, [`TRANSMISSION ${String(Math.round((1 - decay) * 100)).padStart(3, '0')}%`, `MOTIF S ${'#'.repeat(left)}${'.'.repeat(4 - left)}`], rect.r - 20, rect.b - 40, { align: 'right' });
  },
};

// ------------------------------------------------------------------ DROP presets
function dropCentripetal(k) {
  const { ctx, rect, span, calm, fg, beat, barIn, m, t, sec } = k;
  // RM-03: carrier engraving. The phrase itself defines the silhouette; a kick
  // opens the plate's seams, rather than spinning a generic wheel on every beat.
  // Everything is clipped to the arena and remains behind interactive geometry.
  const phraseFrom = sec.start;
  const phraseTo = m.at(21);
  const notes = m.notes.slice(Math.max(0, lastIndex(m.noteTimes, phraseFrom - 1e-6) + 1),
    lastIndex(m.noteTimes, phraseTo - 1e-6) + 1);
  const x0 = rect.l + rect.w * .12, x1 = rect.r - rect.w * .12;
  const cy = rect.t + rect.h * .49;
  const kb = k.motion ? V.kickBody(k.kick, .035) : 0;
  const plateHeight = Math.min(rect.h * .27, span * .48);
  ctx.save();
  ctx.beginPath(); ctx.rect(rect.l, rect.t, rect.w, rect.h); ctx.clip();
  // Offset inscription is intentionally fixed over the four-bar phrase.
  const size = T.fit('SIGNAL', rect.h * .17, rect.w * .88, { aspect: .72 });
  T.draw(ctx, 'LOST', x0, rect.t + rect.h * .09, { size: size * 1.16, aspect: .72, color: fg, alpha: .62 * calm });
  T.draw(ctx, 'SIGNAL', x1, rect.b - size - rect.h * .07,
    { size, aspect: .72, align: 'right', color: fg, mode: 'wire', lineWidth: 1.2, alpha: .62 * calm });
  ctx.lineWidth = 1;
  ctx.strokeStyle = fg;
  ctx.globalAlpha = .16 * calm;
  ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.stroke();
  const range = Math.max(.001, phraseTo - phraseFrom);
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const x = x0 + (n.t - phraseFrom) / range * (x1 - x0);
    const nextX = x0 + (Math.min(n.end, phraseTo) - phraseFrom) / range * (x1 - x0);
    const w = Math.max(2, nextX - x - 1);
    const pitch = clamp((n.midi - 60) / 36, 0, 1);
    const h = plateHeight * (.23 + .77 * pitch);
    const active = n.t <= t && t < n.end;
    const elapsed = n.t <= t;
    const seam = active ? (k.motion ? 3 + kb * span : 3) : 1;
    ctx.fillStyle = fg;
    ctx.globalAlpha = (active ? .78 : elapsed ? .34 : .10) * calm;
    // Mirrored, slanted engraved segments read as one asymmetrical transmission.
    ctx.beginPath();
    ctx.moveTo(x, cy - seam);
    ctx.lineTo(x + w, cy - seam - h * .25);
    ctx.lineTo(x + w, cy - h - seam);
    ctx.lineTo(x, cy - h * .66 - seam);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha *= .56;
    ctx.beginPath();
    ctx.moveTo(x, cy + seam);
    ctx.lineTo(x + w, cy + seam + h * .12);
    ctx.lineTo(x + w, cy + h * .45 + seam);
    ctx.lineTo(x, cy + h * .72 + seam);
    ctx.closePath(); ctx.fill();
  }
  // A single playhead indicates phrase position, not a new interactive note.
  const cursor = x0 + clamp((t - phraseFrom) / range, 0, 1) * (x1 - x0);
  ctx.strokeStyle = '#38BDF8'; ctx.globalAlpha = .48 * calm; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(cursor, cy - plateHeight - 10); ctx.lineTo(cursor, cy + plateHeight * .8); ctx.stroke();
  ctx.restore();
  readout(k, [`CARRIER / 0${barIn + 1}`, 'FREQUENCY ENGRAVING'], x0, cy + plateHeight + 25);
}

/** T01B: A' raises the engraved reflection, B lifts its spine into four terraces.
 * Score geometry is fixed in phrase space: duration -> width, MIDI -> height.
 * No chart positions, input, frame counters or random state enter this composition.
 */
function dropRaisedCarrier(k, firstBar) {
  const { ctx, rect, span, fg, m } = k;
  const climb = firstBar === 25;
  const from = m.at(firstBar), to = m.at(firstBar + 4);
  const t = clamp(k.t, from, to);
  const calm = clamp(safeNum(k.calm, 1), 0, 1);
  const animate = k.motion && !k.low;
  const detail = animate && k.rich;
  const notes = m.notes.slice(lastIndex(m.noteTimes, from - 1e-6) + 1,
    lastIndex(m.noteTimes, to - 1e-6) + 1);
  const left = rect.l + rect.w * .12, right = rect.r - rect.w * .12;
  const xAt = time => lerp(left, right, clamp((time - from) / (to - from), 0, 1));
  // Match the original A pitch scale and maximum plate height. A' is recognisable
  // as the same carrier; its upper plate rises while the lower reflection thins.
  const height = Math.min(rect.h * .27, span * .48);
  const hAt = midi => height * (.23 + .77 * clamp((midi - 60) / 36, 0, 1));
  const spine = rect.t + rect.h * (climb ? .57 : .49);
  const firstPitches = Array.from({ length: 4 }, (_, i) =>
    notes.find(n => Math.abs(n.t - m.at(firstBar + i)) < 1e-6)?.midi ?? 72);
  const terrace = index => spine - (climb ? (firstPitches[index] - firstPitches[0]) * Math.min(span * .016, rect.h * .012) : 0);
  const resolveAt = m.at(28, 8);
  // The score's F6 -> E6 is a one-semitone descent. The E plate folds locally;
  // rolls do not generate repeated flashes, and reduced/low mode uses the settled shape.
  const resolution = climb && t >= resolveAt
    ? (animate ? V.smooth((t - resolveAt) / .18) : 1) : 0;

  ctx.save();
  ctx.beginPath(); ctx.rect(rect.l, rect.t, rect.w, rect.h); ctx.clip();
  const title = climb ? 'CARRIER' : 'SIGNAL';
  const size = T.fit(title, rect.h * .115, rect.w * .76, { aspect: .72 });
  T.draw(ctx, title, climb ? left : right, rect.t + rect.h * .11, {
    size, aspect: .72, align: climb ? 'left' : 'right', color: fg,
    mode: 'wire', lineWidth: 1, alpha: .40 * calm,
  });
  // A' uses the old horizontal registration; B rises precisely with each bar's
  // first melody note (Db6, Eb6, F6, F6), not an onset counter or rotating rail.
  ctx.globalAlpha = .16 * calm; ctx.strokeStyle = fg; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(left, terrace(0));
  for (let i = 0; i < 4; i++) {
    const x = xAt(m.at(firstBar + i + 1));
    ctx.lineTo(x, terrace(i));
    if (i < 3) ctx.lineTo(x, terrace(i + 1));
  }
  ctx.stroke();

  for (const n of notes) {
    let index = 0;
    while (index < 3 && n.t >= m.at(firstBar + index + 1) - 1e-6) index++;
    const cy = terrace(index);
    const x = xAt(n.t), xEnd = xAt(Math.min(n.end, to));
    const gap = Math.min(1.5, (xEnd - x) * .22);
    const w = Math.max(0, xEnd - x - gap);
    const h = hAt(n.midi);
    const active = n.t <= t && t < n.end;
    const elapsed = n.t <= t;
    const body = active && animate ? clamp(V.kickBody(k.kick, .018) * span, -1, 2) : 0;
    const seam = (active ? 3 : 1) + body;
    const fold = climb && Math.abs(n.t - resolveAt) < 1e-6 ? resolution * h * .14 : 0;
    // The B plate is a forward-leaning terrace; A' remains the paired engraving.
    ctx.fillStyle = fg;
    ctx.globalAlpha = (active ? .62 : elapsed ? .34 : .10) * calm;
    ctx.beginPath();
    ctx.moveTo(x, cy - seam);
    ctx.lineTo(x + w, cy - seam - h * (climb ? .12 : .25));
    ctx.lineTo(x + w, cy - seam - h + fold);
    ctx.lineTo(x + w * (climb ? .22 : 0), cy - seam - h * (climb ? .88 : .66) + fold);
    ctx.closePath(); ctx.fill();
    // Low and reduced retain a readable silhouette, just a lighter reflection.
    ctx.globalAlpha *= climb ? .30 : .42;
    ctx.beginPath();
    ctx.moveTo(x, cy + seam);
    ctx.lineTo(x + w, cy + seam + h * .08);
    ctx.lineTo(x + w, cy + seam + h * (climb ? .24 : .34));
    ctx.lineTo(x, cy + seam + h * (climb ? .38 : .52));
    ctx.closePath(); ctx.fill();
  }

  // One quiet cyan registration cursor, confined to the plate. Low/reduced mode
  // omits this moving detail; the score-driven silhouette and note states remain.
  if (detail) {
    const index = Math.min(3, Math.max(0, Math.floor((t - from) / (to - from) * 4)));
    const cursor = xAt(t), cy = terrace(index);
    ctx.strokeStyle = safeAccent('#38BDF8', k.bg, fg, 3);
    ctx.globalAlpha = .40 * calm; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cursor, cy - height - 4); ctx.lineTo(cursor, cy + height * .52); ctx.stroke();
  }
  // A short etched seam marks the resolved E, not a pulse for each roll hit.
  if (climb && t >= resolveAt) {
    ctx.strokeStyle = fg; ctx.globalAlpha = .22 * calm; ctx.lineWidth = 1;
    const y = terrace(3) + 6;
    ctx.beginPath(); ctx.moveTo(xAt(resolveAt), y); ctx.lineTo(right, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  M.micro(ctx, climb ? 'B / CARRIER ASCENT' : "A' / RAISED CARRIER",
    left, rect.b - rect.h * .10, { size: 7, color: fg, alpha: .40 * calm, weight: 700 });
  ctx.restore();
}

// ------------------------------------------------------------------ FINAL presets
function finalFragmented(k) {
  const { ctx, rect, span, calm, W, H, fg, beat } = k;
  const phrase = beat.bar < 39 ? 0 : 1; // re-composed on the crash at 39
  const corner = phrase ? [rect.r, rect.t] : [rect.l, rect.b];
  // layers react to the same kick a few ms apart (follow-through)
  const lay = [0, 0.04, 0.08].map(dly => (k.motion ? V.kickBody(V.delayed(k.kick, dly), 0.08) : 0));
  S.signalField(ctx, rect, W, H, c => { c.moveTo(corner[0] + W * 0.86 * (1 + lay[0]), corner[1]); c.arc(corner[0], corner[1], W * 0.86 * (1 + lay[0]), 0, TAU); }, { alpha: calm, inner: 0.34 });
  // a huge white arc crossing the whole field
  const ax = phrase ? rect.l - W * 0.3 : rect.r + W * 0.3, ay = phrase ? rect.b + H * 0.1 : rect.t - H * 0.05;
  S.band(ctx, ax, ay, W * 0.95 * (1 + lay[1]), span * 0.09, 0, TAU, fg, calm);
  S.band(ctx, ax, ay, W * 0.78 * (1 + lay[1]), 3, 0, TAU, fg, calm);
  // crossing lines
  ctx.save(); ctx.fillStyle = fg; ctx.globalAlpha = 0.8 * calm;
  ctx.translate(k.cx, k.cy); ctx.rotate(phrase ? 0.5 : -0.5); ctx.fillRect(-W, -1, W * 2, 2); ctx.rotate(phrase ? -1.2 : 1.2); ctx.fillRect(-W, -1, W * 2, 2);
  ctx.restore();
  S.checker(ctx, phrase ? rect.l + 14 : rect.r - 14 - 7 * 14, rect.t + rect.h * 0.42, 7, 4, 14, { color: fg, alpha: calm, step: Math.floor(k.bf * 2), holes: 0.2, seed: 3 });
  // lettering fragments: four brand words, each partly present, each on its own delay
  const words = [['NULL', 0.06, 0.05, 0.27], ['ERROR', 0.5, 0.58, 0.15], ['ZERO', 0.04, 0.72, 0.12], ['PULSE', 0.42, 0.25, 0.2]];
  words.forEach(([w, fx, fy, fs], i) => {
    const size = rect.h * fs, x = rect.l + rect.w * (phrase ? 1 - fx - 0.4 : fx), y = rect.t + rect.h * fy + lay[2] * 60;
    const keepParts = (gi, pi) => (hash(i * 7 + gi, pi, Math.floor(k.bf / 2)) < 0.82 ? { dx: (hash(i, gi, pi) - 0.5) * lay[2] * 120 } : null);
    T.draw(ctx, w, x, y, { size, color: i === 1 ? SIGNAL : fg, alpha: calm, mode: i === 3 || i === 1 ? 'wire' : i === 2 ? 'stencil' : 'fill', lineWidth: i === 1 ? 2 : 1.5, gap: 3, part: k.motion ? keepParts : null });
  });
  // LOST SIGNAL split on the final impact
  const split = textEvent(k, 'LOST SIGNAL');
  if (split) {
    const size = T.fit('LOST SIGNAL', rect.h * 0.16, rect.w * 0.98), off = k.motion ? 40 * Math.exp(-split.u / 0.25) : 0;
    T.draw(ctx, 'LOST SIGNAL', k.cx, k.cy - size / 2, { size, align: 'center', color: fg, alpha: calm * (1 - split.life), part: (gi, pi, p) => ({ dx: p.row < 2.5 ? -off : off }) });
  }
  M.micro(ctx, `FINAL / ${String(beat.bar - 36).padStart(2, '0')} / LAYERS 07`, rect.l + 20, rect.b - 30, { size: 8, color: fg, alpha: calm, weight: 800 });
}

function finalCentripetal(k, bar44) {
  const { ctx, rect, span, calm, W, H, fg, beat, t, m, spb } = k;
  const peak = t - m.at(43, 6), flare = peak >= 0 && peak < spb * 2 ? 1 - peak / (spb * 2) : 0;
  // rings: white and deep pink alternating, stepping every half beat in opposite directions
  const step = k.motion ? Math.floor(k.bf * 2) + V.hold((k.bf * 2) % 1, 5, V.backOut) : Math.floor(k.bf * 2);
  const burst = flare && k.motion ? V.backOut(1 - flare) * 0.12 : 0;
  const fall = bar44 && k.motion ? bar44 * bar44 : 0;
  ctx.save(); ctx.beginPath(); ctx.rect(rect.l, rect.t, rect.w, rect.h); ctx.clip();
  [[0.16, 0.06, 6], [0.27, 0.1, 3], [0.4, 0.07, 12], [0.53, 0.12, 4], [0.68, 0.05, 24]].forEach(([rf, wf, n], i) => {
    const r = span * rf * (1 + burst + k.bass * 0.02), dir = i % 2 ? -1 : 1, pink = i % 2 === 1;
    S.donut(ctx, k.cx, k.cy + fall * 120 * (i + 1) * 0.4, r, span * wf, { n, fill: 0.68, rot: dir * step * Math.PI / (n * 1.5), color: pink ? SIGNAL : fg, alpha: (pink ? S.DEEP * 1.4 : 1) * calm, keep: 1 - fall * 0.8, seed: i });
  });
  ctx.restore();
  // peak: pink spokes (full strength only outside the field)
  if (flare) S.signalField(ctx, rect, W, H, c => { for (let i = 0; i < 24; i += 2) { const a = i * TAU / 24 + 0.1; c.moveTo(k.cx, k.cy); c.arc(k.cx, k.cy, Math.hypot(W, H), a, a + TAU / 24); c.closePath(); } }, { alpha: flare * calm, inner: 0.25 });
  const np = textEvent(k, 'NULL//PULSE');
  if (np) {
    const size = T.fit('NULL//PULSE', rect.h * 0.16, rect.w * 0.98);
    T.draw(ctx, 'NULL//PULSE', k.cx, k.cy - size / 2 + fall * 200, { size, align: 'center', color: fg, alpha: calm, mode: 'stencil', gap: 3, part: k.motion ? (gi, pi) => ({ dy: fall * hash(gi, pi) * 260, r: fall * (hash(pi, gi) - 0.5) }) : null });
  } else {
    const size = T.fit('SIGNAL', rect.h * 0.2, rect.w * 0.9);
    T.draw(ctx, 'SIGNAL', k.cx, k.cy - size / 2, { size, align: 'center', color: fg, mode: 'wire', lineWidth: 1.5, alpha: 0.9 * calm });
  }
  M.micro(ctx, `PEAK C7 / ${String(beat.bar).padStart(2, '0')}.${beat.beat}`, k.cx, rect.b - 30, { size: 8, align: 'center', color: fg, alpha: calm, weight: 800 });
}

// ------------------------------------------------------------------ count-in and the last frame
function countIn(k) {
  const { rect, span, fg } = k;
  M.crosshair(k.ctx, k.cx, k.cy, 22, { gap: 6, alpha: 0.7, box: 3, color: fg });
  M.arc(k.ctx, k.cx, k.cy, span * 0.32, 0, TAU, { alpha: 0.3, dash: [1, 6], color: fg });
  readout(k, ['SYNC  CARRIER SEARCH', `${k.s.track.bpm} BPM / ${k.s.track.key}`], rect.l + 20, rect.t + 34);
}

/** The song ends on a composed poster: the full signal arc, the name, the last note. */
function finalPoster(k) {
  const { ctx, rect, span, W, H, fg, t, s } = k;
  const age = Math.max(0, t - s.track.clearAt), u = k.motion ? ease(age / 0.8) : 1;
  const R = Math.min(W * 0.78, rect.h * 0.66), ox = rect.l - 6, oy = rect.b - rect.h * 0.04;
  const end = -Math.PI * 0.5 + Math.PI * 0.5 * u;
  signalArc({ ...k, t: k.m.at(9), calm: 1 }, { from: k.m.at(1), to: k.m.at(9), ox, oy, R, a0: -Math.PI * 0.5, a1: end, maxW: span * 0.15, alpha: 1, tip: false });
  S.signalField(ctx, rect, W, H, c => c.rect(rect.r - 4, rect.t + rect.h * 0.1, 40, rect.h * 0.35), { alpha: u });
  ctx.save(); ctx.fillStyle = SIGNAL; ctx.globalAlpha = u; ctx.fillRect(ox + Math.cos(end) * R - 7, oy + Math.sin(end) * R - 7, 14, 14); ctx.restore();
  const size = T.fit('SIGNAL', rect.h * 0.13, rect.w * 0.58);
  T.draw(ctx, 'LOST', rect.r - 12, rect.t + rect.h * 0.1, { size: size * 1.2, align: 'right', color: fg, alpha: u });
  T.draw(ctx, 'SIGNAL', rect.r - 12, rect.t + rect.h * 0.1 + size * 1.2 + 8, { size, align: 'right', color: fg, mode: 'stencil', gap: 3, alpha: u });
  S.cropMarks(ctx, rect.l + 8, rect.t + 8, rect.w - 16, rect.h - 16, 18, { width: 2, color: fg, alpha: 0.8 * u, out: 0 });
  readout({ ...k, calm: 1 }, ['TR.01  LOST SIGNAL', 'END OF TRANSMISSION', 'LAST NOTE F5  01:28.6'], rect.r - 12, rect.t + rect.h * 0.1 + size * 2.2 + 26, { align: 'right', alpha: u });
  const tx = textEvent(k, 'SIGNAL LOST // STAGE CLEAR');
  if (tx) M.micro(ctx, 'SIGNAL LOST // STAGE CLEAR'.slice(0, Math.floor(tx.u * 26)), rect.l + 20, rect.t + 24, { size: 11, weight: 800, color: fg });
}
