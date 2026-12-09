// TRACK 01 — LOST SIGNAL : art direction.
//
// Each section is a different poster, and each musical phrase re-composes it. Compositions are
// built from six presets (CENTRIPETAL · DIAGONAL · ASYMMETRIC · FRAGMENTED · EDITORIAL ·
// NEGATIVE SPACE), the heavy shapes in shapes.js, NP GRID lettering and the fine furniture in
// motifs.js.
//
//   INTRO      SIGNAL ACQUISITION   weak carrier → acquired motif; engraved from the piano.
//   BUILD      SYSTEM FORMATION     four score plates register → compress on the roll → hold.
//   DROP       SIGNAL RUPTURE       carrier engraving → raised reflection → ascending terraces.
//   BREAKDOWN  PAPER VOID           paper-ground inverted carrier, then quiet reconstruction.
//   FINAL      TOTAL DECONSTRUCTION fragmented carrier → joined plate → C7 crown → release.
//   OUTRO      TRANSMISSION END     motif contracts to a single final F5 engraving.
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
    const score = buildScore(), drums = score.drums, times = list => list.map(x => at(x.pos)).sort((a, b) => a - b);
    m = {
      notes: MELODY.map(n => ({ t: at(n.pos), end: at(n.pos + n.len), midi: n.midi, name: noteName(n.midi) })).sort((a, b) => a.t - b.t),
      kicks: times(drums.kick), snares: times(drums.snare.filter(x => !x.roll)), rolls: times(drums.snare.filter(x => x.roll)),
      crashes: times(drums.crash), at: (bar, step = 0) => tempo.posToSec(bar, step),
    };
    m.noteTimes = m.notes.map(n => n.t);
    m.claps = times(drums.clap);
    m.clicks = times(drums.click);
    m.arpAccents = times(score.arp.filter(n => !n.layer && n.accent));
    m.harmony = new Map(score.lead.filter(n => n.voice === 'harmony').map(n => [at(n.pos), n.midi]));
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

// ------------------------------------------------------------------ T01F-1: acquire and register the carrier
/** Intro/build use the same duration-width and MIDI-height engraving as the drop.
 * Four bars form one print. B13–16 closes its registration offsets with the
 * actual authored roll; the score gap freezes every local time-dependent input.
 */
function acquireCarrier(k, first, mode) {
  const { ctx, rect, m, fg, span } = k;
  const intro = mode === 'intro', compression = first === 13;
  const rich = k.motion && !k.low && k.rich;
  const calm = clamp(safeNum(k.calm, 1), 0, 1);
  const from = m.at(first), to = m.at(first + 4);
  const stop = compression ? m.at(16, 14) : to;
  const t = clamp(k.t, from, stop), held = compression && t >= stop;
  const notes = m.notes.slice(lastIndex(m.noteTimes, from - 1e-6) + 1,
    lastIndex(m.noteTimes, to - 1e-6) + 1);
  const margin = first === 1 ? .26 : first === 5 ? .19 : first === 9 ? .16 : .12;
  const left = rect.l + rect.w * margin, right = rect.r - rect.w * margin;
  const xAt = time => lerp(left, right, clamp((time - from) / (to - from), 0, 1));
  const spine = rect.t + rect.h * (intro ? .56 : .49);
  const height = Math.min(rect.h * (first === 1 ? .12 : first === 5 ? .18 : first === 9 ? .21 : .27),
    span * (first === 1 ? .26 : first === 5 ? .34 : first === 9 ? .40 : .48));
  const rolls = compression ? m.rolls.filter(time => time >= m.at(15) && time < stop) : [];
  const rollProgress = rolls.length ? rolls.filter(time => time <= t).length / rolls.length : 0;
  // First two BUILD phrases are separate registrations; their offsets settle
  // score-step by score-step even on a reduced-motion display (no interpolation).
  const formation = compression ? 1 - rollProgress : 1 - clamp((t - from) / (to - from), 0, 1);
  const offset = bar => intro ? 0 : (bar - 1.5) * span * .025 * formation;
  const cyan = safeAccent('#38BDF8', k.bg, fg, 3);

  ctx.save();
  ctx.beginPath(); ctx.rect(rect.l, rect.t, rect.w, rect.h); ctx.clip();
  const word = first === 1 ? 'LOST SIGNAL' : first === 5 ? (t < m.at(7) ? 'LOST' : 'SIGNAL') : held ? 'SIGNAL FOUND' : 'SYNC';
  const size = T.fit(word, rect.h * (held ? .13 : .11), rect.w * .76, { aspect: .72 });
  T.draw(ctx, word, left, rect.t + rect.h * .11, { size, aspect: .72,
    color: fg, mode: first === 1 ? 'wire' : 'fill', alpha: (held ? .62 : .38) * calm });
  ctx.strokeStyle = fg; ctx.lineWidth = 1; ctx.globalAlpha = .16 * calm;
  for (let bar = 0; bar < 4; bar++) {
    const y = spine + offset(bar);
    ctx.beginPath(); ctx.moveTo(xAt(m.at(first + bar)), y);
    ctx.lineTo(xAt(m.at(first + bar + 1)), y); ctx.stroke();
  }
  for (const n of notes) {
    const elapsed = n.t <= t, active = elapsed && t < n.end && !held;
    if (first === 1 && !elapsed) continue; // the first signal really is acquired note by note
    const bar = Math.min(3, Math.floor((n.t - from + 1e-6) / ((to - from) / 4)));
    const y = spine + offset(bar);
    const x = xAt(n.t), end = xAt(n.end);
    const w = Math.max(0, end - x - Math.min(1.5, (end - x) * .22));
    const h = height * (.23 + .77 * clamp((n.midi - 60) / 36, 0, 1));
    const seam = active ? 2 : 1;
    ctx.fillStyle = fg; ctx.globalAlpha = (active ? .62 : elapsed ? .34 : .08) * calm;
    ctx.beginPath(); ctx.moveTo(x, y - seam); ctx.lineTo(x + w, y - seam - h * .18);
    ctx.lineTo(x + w, y - seam - h); ctx.lineTo(x + w * .15, y - seam - h * .78);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha *= .35;
    ctx.beginPath(); ctx.moveTo(x, y + seam); ctx.lineTo(x + w, y + seam + h * .08);
    ctx.lineTo(x + w, y + seam + h * .28); ctx.lineTo(x, y + seam + h * .40);
    ctx.closePath(); ctx.fill();
  }
  // Authored 3+3+2 click / arp accents are quiet etched ticks, not targets.
  const accents = (intro ? m.clicks : m.arpAccents).filter(time => time >= from && time < stop);
  ctx.strokeStyle = fg; ctx.lineWidth = 1; ctx.globalAlpha = .20 * calm;
  for (const time of accents) {
    if (time > t) break;
    const x = xAt(time), y = spine + height * .62;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + Math.min(5, height * .06)); ctx.stroke();
  }
  // One local clap seam, never a ghost-driven flash. Roll energy only affects
  // the registration above; no extra strobe, global glitch or screen transform.
  if (rich && !held && t < to) {
    const x = xAt(t);
    ctx.strokeStyle = cyan; ctx.globalAlpha = .26 * calm;
    ctx.beginPath(); ctx.moveTo(x, spine - height - 4);
    ctx.lineTo(x, spine + height * .48); ctx.stroke();
    const clap = V.hits(m.claps, t);
    if (compression && clap.i >= 0 && clap.age < .10) {
      const cx = xAt(m.claps[clap.i]);
      ctx.globalAlpha = .28 * (1 - clap.age / .10) * calm;
      ctx.beginPath(); ctx.moveTo(cx, spine - 4); ctx.lineTo(cx, spine + 4); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  const label = held ? '16.14 / HOLD' : first === 1 ? 'CARRIER / SEARCH' :
    first === 5 ? 'CARRIER / ACQUIRED' : compression ? 'REGISTER / ' + rolls.filter(time => time <= t).length + '/' + rolls.length : 'FORMATION / 3+3+2';
  M.micro(ctx, label, left, rect.b - rect.h * .10, { size: 7, color: fg, alpha: .42 * calm, weight: 700 });
  ctx.restore();
}

// ------------------------------------------------------------------ scenes
const SCENES = {
  // ============================================================ INTRO — SIGNAL ACQUISITION
  intro(k) {
    const first = k.t < k.m.at(5) ? 1 : 5;
    acquireCarrier(k, first, 'intro');
  },

  // ============================================================ BUILD — SYSTEM FORMATION
  build(k) {
    const first = k.t < k.m.at(13) ? 9 : 13;
    if (first === 13) k.st.band.bottom = SIGNAL;
    if (k.t >= k.m.at(15)) k.st.band.top = SIGNAL;
    acquireCarrier(k, first, 'build');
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
    // The negative print is a quiet memory of the carrier, not a second hero object.
    const from = k.t < k.m.at(33) ? 29 : 33;
    lateCarrier(k, from, from + 4, 'paper');
  },

  // ============================================================ FINAL DROP — TOTAL DECONSTRUCTION
  final(k) {
    if (k.t < k.m.at(45)) { k.st.band.top = SIGNAL; k.st.band.bottom = SIGNAL; }
    const from = k.t < k.m.at(41) ? 37 : 41;
    lateCarrier(k, from, from + 4, 'final');
  },

  // ============================================================ OUTRO — TRANSMISSION END
  outro(k) {
    const from = k.t < k.m.at(46) ? 45 : k.t < k.m.at(47) ? 46 : 47;
    lateCarrier(k, from, from + 1, 'outro');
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

// ------------------------------------------------------------------ T01C: negative print, reassembly, dissolution
/** One score-shaped plate; time, duration and pitch are the only musical coordinates.
 * Old-section transition samples are clamped so future percussion cannot move the outgoing scene.
 */
function lateCarrier(k, first, last, mode) {
  const { ctx, rect, m, span, fg } = k;
  const paper = mode === 'paper', final = mode === 'final', end = mode === 'outro' || mode === 'clear';
  const climax = final && first === 41;
  const motion = k.motion && !k.low, rich = motion && k.rich;
  const calm = clamp(safeNum(k.calm, 1), 0, 1);
  const from = m.at(first), to = m.at(last);
  const t = clamp(k.t, from, to);
  const notes = m.notes.slice(lastIndex(m.noteTimes, from - 1e-6) + 1,
    lastIndex(m.noteTimes, to - 1e-6) + 1);
  // Paper void prints a miniature negative; the returned carrier occupies more width.
  const margin = paper ? .25 : end ? (first === 48 ? .44 : .25) : .12;
  const left = rect.l + rect.w * margin, right = rect.r - rect.w * margin;
  const xAt = time => lerp(left, right, clamp((time - from) / (to - from), 0, 1));
  const cy = rect.t + rect.h * (paper ? .53 : .51);
  const height = Math.min(rect.h * (paper ? .12 : end ? .13 : .32),
    span * (paper ? .24 : end ? .22 : .60));
  const pitch = midi => clamp((midi - 60) / 36, 0, 1);
  // B29 inversion faces downward; B33–36 recovers the upward carrier. B39 crash
  // starts registration, not a flash. The B36.14 gap has no cursor or moving seam.
  const sign = paper && first === 29 ? -1 : 1;
  const quiet = paper && first === 33 && t >= m.at(36, 14);
  const join = final && first === 37 ? (t < m.at(39) ? 0 :
    motion ? V.smooth((t - m.at(39)) / .45) : 1) : 1;
  const release = climax ? (motion ? V.smooth((t - m.at(44)) / (to - m.at(44))) :
    (t >= m.at(44) ? 1 : 0)) : 0;
  const peak = climax ? notes.find(n => n.midi === 96) : null;

  ctx.save();
  ctx.beginPath(); ctx.rect(rect.l, rect.t, rect.w, rect.h); ctx.clip();
  const word = paper ? (first === 29 ? 'VOID' : 'ECHO') : end ? 'SIGNAL' : 'LOST SIGNAL';
  const size = T.fit(word, rect.h * (paper ? .09 : .115), rect.w * .72, { aspect: .72 });
  T.draw(ctx, word, paper ? right : left, rect.t + rect.h * .11, {
    size, align: paper ? 'right' : 'left', aspect: .72, color: fg,
    mode: 'wire', alpha: .36 * calm, lineWidth: 1,
  });
  ctx.globalAlpha = (end ? .10 : .15) * calm; ctx.strokeStyle = fg; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(left, cy); ctx.lineTo(right, cy); ctx.stroke();
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i], active = n.t <= t && t < n.end;
    const elapsed = n.t <= t;
    const x = xAt(n.t), xEnd = xAt(n.end);
    const w = Math.max(0, xEnd - x - Math.min(1.5, (xEnd - x) * .22));
    const h = height * (.20 + .80 * pitch(n.midi));
    // Fragment displacement is bounded, fixed by authored pitch; at B39 they join.
    const fracture = final && first === 37 ? (1 - join) * (i % 2 ? -1 : 1) * span * .045 : 0;
    const fade = climax && n.t < m.at(44) ? 1 - .76 * release : 1;
    const y = cy + fracture + (climax && n.t >= m.at(44) ? release * span * .035 : 0);
    const seam = active ? 2 : 1;
    ctx.globalAlpha = (active ? (paper ? .42 : .62) : elapsed ? .26 : .08) * fade * calm;
    if (mode === 'clear') ctx.globalAlpha = .48 * calm;
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(x, y - sign * seam);
    ctx.lineTo(x + w, y - sign * (seam + h * .18));
    ctx.lineTo(x + w, y - sign * (seam + h));
    ctx.lineTo(x + w * .15, y - sign * (seam + h * .78));
    ctx.closePath(); ctx.fill();
    // One crown seam is visible only during the actual C7 note; no crash-triggered peak.
    if (peak === n && active) {
      ctx.strokeStyle = safeAccent('#38BDF8', k.bg, fg, 3); ctx.globalAlpha = .36 * calm;
      ctx.beginPath(); ctx.moveTo(x + w * .15, y - seam - h * .78);
      ctx.lineTo(x + w, y - seam - h); ctx.stroke();
    }
    // During the harmonised climax only, the actual authored lead harmony is an
    // understated secondary engraving below the same spine. Not an interactive note.
    if (climax && rich && m.harmony.has(n.t)) {
      const hh = height * (.12 + .26 * pitch(m.harmony.get(n.t)));
      ctx.globalAlpha = .14 * fade * calm; ctx.strokeStyle = fg;
      ctx.beginPath(); ctx.moveTo(x, y + hh * .65); ctx.lineTo(x + w, y + hh); ctx.stroke();
    }
  }
  if (rich && !quiet && !end && t < to) {
    const x = xAt(t);
    ctx.globalAlpha = .25 * calm; ctx.strokeStyle = safeAccent('#38BDF8', k.bg, fg, 3);
    ctx.beginPath(); ctx.moveTo(x, cy - height - 3); ctx.lineTo(x, cy + height + 3); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const caption = paper ? (quiet ? 'HOLD / NO NEW ATTACK' : first === 29 ? 'INVERTED / PIANO' : 'ECHO / RECONNECT')
    : final ? (peak && t >= peak.t && t < peak.end ? 'C7 / PEAK' : first === 37 ? 'CARRIER / REASSEMBLY' : 'CARRIER / RELEASE')
    : mode === 'clear' ? 'END OF TRANSMISSION / F5' : 'TRANSMISSION / ' + notes.length + ' SIGNAL';
  M.micro(ctx, caption, left, rect.b - rect.h * .11, { size: 7, color: fg, alpha: .40 * calm, weight: 700 });
  ctx.restore();
}

// ------------------------------------------------------------------ count-in and the last frame
function countIn(k) {
  const { rect, span, fg } = k;
  M.crosshair(k.ctx, k.cx, k.cy, 22, { gap: 6, alpha: 0.7, box: 3, color: fg });
  M.arc(k.ctx, k.cx, k.cy, span * 0.32, 0, TAU, { alpha: 0.3, dash: [1, 6], color: fg });
  readout(k, ['SYNC  CARRIER SEARCH', `${k.s.track.bpm} BPM / ${k.s.track.key}`], rect.l + 20, rect.t + 34);
}

/** Keep the clear poster compatible with the stage contract; the last F5 itself
 * is the sole primary figure rather than rebuilding the intro arc on stage clear.
 */
function finalPoster(k) {
  lateCarrier(k, 48, 49, 'clear');
}
