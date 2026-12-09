// TRACK 03 — AFTERLIGHT : art direction "RADIANT NOSTALGIA".
//
// Experimental Editorial · Vectorheart · Swiss & Kinetic Typography · 35mm Analog Film Collage ·
// Luminous Abstract Geometry · Emotional Motion Graphics.
//
// First full-track daylight paper ground (#F7F8F6) in NULL//PULSE:
//   Paper #F7F8F6 · Ink #101418 · Pale Blue #BCD3E6 · Faded Gold #C2A15E · Hazard #FF1E56 (shared)
//
// Photosensitivity & legibility rules:
//   - Full-track `scheme: () => 'paper'`, zero `invertAt` full-screen flashes.
//   - No gold text on paper (WCAG 2.30:1 < 3:1); all typography uses crisp Ink #101418.
//   - Light leaks & sky plates stay calm (<= 0.28 inside playfield, or framed in margins) so
//     luminance swings stay well below 20% per 100 ms and hot-pink hazards stay unmistakable.
//
// Independent instrument reactions:
//   piano → cropped photo frames & golden light shards / vertical motif rules
//   bell → delayed pale-blue shifted afterimages (3-step canon)
//   kick → calm geometric structure / aperture expansion (brightness & scale breath)
//   snare → crisp horizontal editorial segmentation & film-strip slice rules
//   pad/harmony → slow sky color-field & borrowed-minor atmospheric shift
//   arp → glass starlight constellation threads
//   counter-melody → independent elevated translucent Vectorheart glass ribbon layer (LIGHT B)
import * as M from '../../render/motifs.js';
import * as T from '../../render/lettering.js';
import * as V from '../../render/motion.js';
import { phaseGate, safeBloomRing, boundedAlpha, safeNum } from '../../render/creative-lib.js';
import { THEMES } from '../../render/theme.js';
import { drawCollageFrame, preloadAfterlightPlates } from '../../render/afterlight-plates.js';
import { buildScore } from './score.js';

preloadAfterlightPlates();

const { TAU, clamp, ease, lerp } = M;
const PI = Math.PI;
const hash = (a, b = 0, c = 0) => Math.abs(M.hash(a, b, c));
const TH = THEMES.afterlight;
const BG = TH.paper, FG = TH.ink, GOLD = TH.accent, SKY = TH.second;
const BORROWED = new Set(['Ebm6', 'Ebm9', 'Gbmaj7', 'Abadd9']);
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const noteName = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);

// ------------------------------------------------------------------ score timeline cache
const scores = new WeakMap();
function music(tempo) {
  let m = scores.get(tempo);
  if (!m) {
    const at = pos => tempo.beatToSec(pos / 4), sc = buildScore(), D = sc.drums;
    const times = list => list.map(x => at(x.pos)).sort((a, b) => a - b);
    m = {
      notes: sc.melody.map((n, i) => ({ t: at(n.pos), end: at(n.pos + n.len), midi: n.midi, name: noteName(n.midi), len: n.len / 4, i })),
      bells: sc.bell.map((n, i) => ({ t: at(n.pos), midi: n.midi, name: noteName(n.midi), i })),
      counter: sc.counter.map((n, i) => ({ t: at(n.pos), end: at(n.pos + n.len), midi: n.midi, name: noteName(n.midi), i })),
      arps: sc.arp.map((n, i) => ({ t: at(n.pos), midi: n.midi, accent: !!n.accent, i })),
      chords: sc.chords.map(c => ({ t: at(c.pos), end: at(c.pos + c.len), name: c.name, borrowed: BORROWED.has(c.name) })),
      kicks: times(D.kick),
      snares: times(D.snare.filter(x => !x.roll && !x.ghost)),
      rims: times(D.rim ?? []),
      crashes: times(D.crash),
      at: (bar, step = 0) => tempo.posToSec(bar, step),
    };
    m.noteTimes = m.notes.map(n => n.t);
    m.bellTimes = m.bells.map(n => n.t);
    m.counterTimes = m.counter.map(n => n.t);
    m.arpTimes = m.arps.map(n => n.t);
    m.chordTimes = m.chords.map(c => c.t);
    scores.set(tempo, m);
  }
  return m;
}

// ------------------------------------------------------------------ subtle 35mm print grain tile
let grainPattern = null;
function drawGrain(ctx, W, H, low) {
  if (low || typeof document === 'undefined') return;
  if (!grainPattern) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 96;
    const g = tile.getContext('2d');
    const img = g.createImageData(96, 96);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = hash(i * 0.25, 19, 73);
      const dark = n > 0.58;
      img.data[i] = dark ? 16 : 194;
      img.data[i + 1] = dark ? 20 : 161;
      img.data[i + 2] = dark ? 24 : 94;
      img.data[i + 3] = dark ? Math.round((n - 0.58) * 34) : n < 0.2 ? 12 : 0;
    }
    g.putImageData(img, 0, 0);
    grainPattern = ctx.createPattern(tile, 'repeat');
  }
  if (!grainPattern) return;
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = grainPattern;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ------------------------------------------------------------------ drawing primitives
function star4(ctx, cx, cy, r, { fill = GOLD, stroke = null, width = 1, alpha = 1, rot = 0 } = {}) {
  if (alpha <= 0.004 || r <= 0.5) return;
  const k = r * 0.22;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  if (rot) ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.lineTo(k, -k); ctx.lineTo(r, 0); ctx.lineTo(k, k);
  ctx.lineTo(0, r); ctx.lineTo(-k, k); ctx.lineTo(-r, 0); ctx.lineTo(-k, -k);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  ctx.restore();
}

function sunBands(ctx, cx, hy, R, {
  bands = 9, drawn = bands, missing = -1, fill = GOLD, stroke = null, width = 1,
  alpha = 1, gap = 0.24, shiftX = 0, shiftY = 0, litBand = -1, mirror = false,
} = {}) {
  if (alpha <= 0.004 || R <= 2) return;
  const step = R / bands;
  ctx.save();
  for (let i = 0; i < Math.min(bands, Math.ceil(drawn)); i++) {
    if (i === missing) continue;
    const yBottom = hy - i * step;
    const bh = step * (1 - gap);
    const yMid = Math.min(R * 0.99, (i + 0.5) * step);
    const hw = Math.sqrt(Math.max(0, R * R - yMid * yMid));
    if (hw < 1) continue;
    const boost = i === litBand ? 0.16 : 0;
    ctx.globalAlpha = clamp(alpha + boost, 0, 1);
    const rx = cx + (mirror ? -shiftX : shiftX) - hw;
    const ry = yBottom - bh + shiftY;
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = width;
      ctx.strokeRect(rx + 0.5, ry + 0.5, hw * 2 - 1, bh - 1);
    } else {
      ctx.fillStyle = fill;
      ctx.fillRect(rx, ry, hw * 2, bh);
    }
  }
  ctx.restore();
}

/** Organic Vectorheart-style swooping translucent light ribbon (bezier wave with glass highlight). */
function glassRibbon(ctx, x0, y0, cx1, cy1, cx2, cy2, x1, y1, {
  width = 16, fill = SKY, edge = GOLD, alpha = 0.35,
} = {}) {
  if (alpha <= 0.004) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0); ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x1, y1);
  ctx.stroke();
  ctx.globalAlpha = alpha * 1.15;
  ctx.strokeStyle = edge;
  ctx.lineWidth = Math.max(1.2, width * 0.14);
  ctx.beginPath();
  ctx.moveTo(x0, y0 - width * 0.25); ctx.bezierCurveTo(cx1, cy1 - width * 0.3, cx2, cy2 - width * 0.3, x1, y1 - width * 0.25);
  ctx.stroke();
  ctx.restore();
}

/** Smooth long-horizon elevation across the 64 bars: y = 0.85 (bar 1) → y = 0.20 (bar 64). */
function horizonY(rect, barFloat) {
  const u = clamp(barFloat / 64, 0, 1);
  // gentle climb in DAWN/GLOW, open plateau in LIGHT A, quick rise in ASCENT, high quiet sky in FADE
  const curve = u < 0.5 ? u * 0.72 : u < 0.75 ? 0.36 + ((u - 0.5) / 0.25) * 0.42 : 0.78 + ((u - 0.75) / 0.25) * 0.22;
  return rect.t + rect.h * lerp(0.85, 0.20, clamp(curve, 0, 1));
}

/** Soft light-leak wash kept strictly inside margins or ultra-gentle alpha (photosensitivity safe). */
function marginLightLeak(ctx, W, H, rect, color, alpha, side = 'both') {
  if (alpha <= 0.004) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.rect(rect.l, rect.t, rect.w, rect.h);
  ctx.clip('evenodd');
  ctx.fillStyle = color;
  ctx.globalAlpha = clamp(alpha, 0, 0.35);
  if (side === 'left' || side === 'both') ctx.fillRect(0, 0, rect.l + 14, H);
  if (side === 'right' || side === 'both') ctx.fillRect(rect.r - 14, 0, W - rect.r + 14, H);
  if (side === 'top' || side === 'both') ctx.fillRect(0, 0, W, rect.t);
  ctx.restore();
}

/** Editorial Swiss micro readout — always crisp Ink #101418. */
function readout(k, lines, x, y, { align = 'left', alpha = 0.72 } = {}) {
  lines.forEach((line, i) => M.micro(k.ctx, line, x, y + i * 11, { size: 7, align, alpha: alpha * k.calm, color: FG, weight: 700 }));
}

/** Chart text events rendered as clean Swiss / Kinetic NP GRID editorial headlines (never gold on paper). */
function chartType(k) {
  const { ctx, rect, t, calm, spb } = k;
  for (const e of k.effects) {
    if (e.type !== 'text' || e.tHit > t) continue;
    const u = t - e.tHit, dur = (e.dur || 2) * spb;
    if (u > dur) continue;
    const life = u / dur;
    const enter = V.expoOut(clamp(u / 0.42, 0, 1));
    const fade = life < 0.78 ? enter : (1 - (life - 0.78) / 0.22);
    if (e.style === 'type' || e.style === 'scroll') {
      M.micro(ctx, e.text.slice(0, Math.floor(u * 24)), rect.l + 18, rect.t + 24, { size: 10, weight: 800, alpha: 0.85 * fade, color: FG });
      continue;
    }
    const size = T.fit(e.text, rect.h * (e.style === 'huge' ? 0.22 : 0.14), rect.w * 0.88, { aspect: 0.72 });
    const y = e.style === 'huge' ? rect.t + rect.h * 0.13 : rect.t + rect.h * (e.style === 'fade' ? 0.56 : 0.12);
    const drift = k.motion ? (1 - enter) * 14 : 0;
    const mode = e.style === 'fade' || e.style === 'split' ? 'wire' : 'fill';
    // Pale-blue afterimage offset behind kinetic headline
    if (k.motion && !k.low) {
      T.draw(ctx, e.text, k.cx + 7, y + drift + 4, { size, aspect: 0.72, align: 'center', color: SKY, alpha: 0.45 * fade * calm, mode: 'fill' });
    }
    T.draw(ctx, e.text, k.cx, y + drift, {
      size, aspect: 0.72, align: 'center', color: FG,
      alpha: (mode === 'wire' ? 0.42 : 0.16) * fade * calm,
      mode, lineWidth: 1.35,
    });
  }
}

/** Piano-driven light shards & rising gold rules along the horizon. */
function pianoHorizonRules(k, hy, fromT, { maxLen = 70, mirror = false, alpha = 0.75, count = 14 } = {}) {
  const { ctx, rect, t, m } = k;
  const hit = V.hits(m.noteTimes, t);
  if (hit.i < 0) return;
  const i0 = Math.max(V.hits(m.noteTimes, fromT - 1e-6).i + 1, hit.i - count + 1);
  for (let i = i0; i <= hit.i; i++) {
    const n = m.notes[i];
    const age = t - n.t;
    if (age < 0 || age > 4.5) continue;
    const grow = k.motion ? V.expoOut(clamp(age / 0.35, 0, 1)) : 1;
    const fade = 1 - ease(clamp((age - 1.2) / 3.3, 0, 1));
    const uNorm = clamp((n.midi - 62) / 26, 0.08, 0.92);
    const u = mirror ? 1 - uNorm : uNorm;
    const x = rect.l + u * rect.w;
    const h = (18 + clamp(n.len, 0.5, 4) * 14) * (maxLen / 70) * grow;
    ctx.save();
    ctx.fillStyle = mirror ? SKY : GOLD;
    ctx.globalAlpha = alpha * fade * k.calm;
    ctx.fillRect(x - 1.5, hy - h, 3, h);
    if (age < 0.6) {
      star4(ctx, x, hy - h, 5 + 5 * (1 - age / 0.6), { fill: mirror ? SKY : GOLD, alpha: (1 - age / 0.6) * k.calm });
    }
    ctx.restore();
  }
}

/** Bell-driven 3-step delayed pale-blue afterimage rings & glints. */
function bellAfterimages(k, hy, { mirror = false, alpha = 0.55 } = {}) {
  const { ctx, rect, t, m } = k;
  if (!k.motion) return;
  const hit = V.hits(m.bellTimes, t);
  if (hit.i < 0) return;
  const clones = k.low ? 1 : 2;
  for (let i = hit.i; i >= Math.max(0, hit.i - 8); i--) {
    const b = m.bells[i], age = t - b.t;
    if (age < 0 || age > 1.4) break;
    const uNorm = clamp((b.midi - 72) / 26, 0.12, 0.88);
    const u = mirror ? 1 - uNorm : uNorm;
    const x = rect.l + u * rect.w;
    const y = clamp(hy - rect.h * (0.08 + 0.28 * hash(b.i, 21)), rect.t + 26, rect.b - 26);
    const fade = 1 - ease(age / 1.4);
    for (let c = 0; c < clones; c++) {
      const dx = (c + 1) * (mirror ? -14 : 14) * V.expoOut(age / 0.45);
      const r = 7 + (14 + c * 9) * V.expoOut(age / 0.55);
      ctx.save();
      ctx.strokeStyle = c === 0 ? SKY : FG;
      ctx.lineWidth = c === 0 ? 2 : 0.85;
      ctx.globalAlpha = (c === 0 ? alpha : alpha * 0.35) * fade * k.calm;
      ctx.beginPath(); ctx.arc(x + dx, y - c * 4, r, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    star4(ctx, x, y, 5 * fade, { fill: SKY, stroke: FG, width: 0.7, alpha: 0.75 * fade * k.calm });
  }
}

/** Snare-driven crisp horizontal editorial film-slice segmentation marks. */
function snareEditorialSlices(k, hy, { alpha = 0.42 } = {}) {
  const { ctx, rect, snare } = k;
  if (!(snare.age >= 0 && snare.age < 0.36)) return;
  const u = 1 - ease(snare.age / 0.36);
  const y = rect.t + rect.h * (0.18 + 0.64 * hash(snare.i, 53));
  const w = rect.w * (0.34 + 0.45 * hash(snare.i, 54));
  const x = snare.i % 2 ? rect.l + 8 : rect.r - w - 8;
  ctx.save();
  ctx.strokeStyle = FG; ctx.lineWidth = 1; ctx.globalAlpha = alpha * u * k.calm;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.globalAlpha = alpha * 1.15 * u * k.calm;
  ctx.fillRect(snare.i % 2 ? x : x + w - 18, y - 1.5, 18, 3);
  // Subtle tick at horizon
  ctx.fillStyle = FG; ctx.globalAlpha = 0.35 * u * k.calm;
  ctx.fillRect(x + w * 0.5, hy - 5, 1, 10);
  ctx.restore();
}

/** Arpeggio-driven glass starlight constellation connecting delicate aerial points. */
function arpConstellation(k, hy, { radial = false, cx = k.cx, cy = hy - k.span * 0.2, alpha = 0.48 } = {}) {
  const { ctx, rect, t, m } = k;
  const hit = V.hits(m.arpTimes, t);
  if (hit.i < 0) return;
  const pts = [];
  for (let i = hit.i; i >= Math.max(0, hit.i - 9); i--) {
    const a = m.arps[i], age = t - a.t;
    if (age < 0 || age > 1.1) break;
    const fade = 1 - ease(age / 1.1);
    let px, py;
    if (radial) {
      const ang = -PI * 0.92 + ((a.i % 12) / 11) * PI * 0.84;
      const rad = k.span * (0.22 + 0.22 * clamp((a.midi - 62) / 24, 0, 1));
      px = cx + Math.cos(ang) * rad;
      py = cy + Math.sin(ang) * rad;
    } else {
      const u = 0.12 + 0.76 * ((a.i % 8) / 7);
      const v = clamp(0.14 + (1 - (a.midi - 60) / 28) * 0.38, 0.1, 0.56);
      px = rect.l + u * rect.w;
      py = rect.t + v * rect.h;
    }
    pts.push({ x: px, y: py, fade, accent: a.accent });
  }
  if (pts.length < 2) return;
  ctx.save();
  for (let i = 1; i < pts.length; i++) {
    ctx.strokeStyle = i % 2 ? GOLD : FG;
    ctx.lineWidth = 1;
    ctx.globalAlpha = alpha * Math.min(pts[i - 1].fade, pts[i].fade) * k.calm;
    ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
  }
  for (const pt of pts) {
    star4(ctx, pt.x, pt.y, pt.accent ? 6.5 : 4, { fill: pt.accent ? GOLD : SKY, stroke: FG, width: 0.65, alpha: 0.85 * pt.fade * k.calm });
  }
  ctx.restore();
}

/** Subtle pad/harmony atmosphere: shifts gently warmer on major, mistier pale-blue on borrowed minor. */
function harmonyAtmosphere(k, hy, strength = 0.16) {
  const { ctx, rect, chord } = k;
  const col = chord?.borrowed ? SKY : GOLD;
  const a = strength * (chord?.borrowed ? 1.15 : 0.72) * k.calm;
  ctx.save();
  ctx.fillStyle = col;
  ctx.globalAlpha = clamp(a, 0, 0.18);
  ctx.fillRect(rect.l, rect.t, rect.w, Math.max(0, hy - rect.t));
  ctx.restore();
}

// ------------------------------------------------------------------ 7 independent section scenes
const SCENES = {
  /** 1–8 BARS: Near-empty luminous paper space; piano notes light vertical gold rules; bar 4 sky window blooms. */
  dawn(k) {
    const { ctx, rect, t, m, hy, barIn } = k;
    const bar4Open = clamp((t - m.at(4, 0)) / 1.4, 0, 1);
    if (bar4Open > 0.01) {
      const e = V.expoOut(bar4Open);
      const fw = rect.w * 0.48, fh = rect.h * 0.28;
      const fx = rect.r - fw - 14, fy = rect.t + 26 + (k.motion ? (1 - e) * 14 : 0);
      drawCollageFrame(ctx, 'sky', fx, fy, fw, fh, { crop: [0.12, 0.06, 0.8, 0.82], alpha: 0.44 * e * k.calm, borderAlpha: 0.28 * e * k.calm });
      M.micro(ctx, 'EXP 01 // B♭MAJ9 BLOOM', fx + 6, fy + 12, { size: 6.5, alpha: 0.58 * e * k.calm, color: FG, weight: 700 });
    }
    // Piano lights tiny cropped sky fragments & vertical gold rules from the low horizon
    pianoHorizonRules(k, hy, m.at(1, 0), { maxLen: 64, alpha: 0.82 });
    // Quiet single horizon line + subtle registration cross
    ctx.save();
    ctx.strokeStyle = FG; ctx.lineWidth = 1; ctx.globalAlpha = 0.62 * k.calm;
    ctx.beginPath(); ctx.moveTo(rect.l, hy); ctx.lineTo(rect.r, hy); ctx.stroke();
    ctx.restore();
    M.crosshair(ctx, k.cx, hy, 12, { gap: 4, alpha: 0.42 * k.calm, color: FG });
    readout(k, [
      `DAWN // BAR ${String(barIn + 1).padStart(2, '0')}/08`,
      barIn < 3 ? 'D5 OVER Dm7 · MEMORY' : 'D5 → MAJ3 · B♭MAJ9',
      `CHORD  ${k.chord?.name ?? 'Dm7'}`,
    ], rect.l + 16, rect.t + 30);
    chartType(k);
  },

  /** 9–16 BARS: Cropped photo frames & light shards connect across the Swiss grid; pale-blue bands stack below horizon. */
  glow(k) {
    const { ctx, rect, t, m, hy, barIn, span } = k;
    const prog = clamp((t - m.at(9, 0)) / (m.at(17, 0) - m.at(9, 0)), 0, 1);
    const kickExpand = k.motion && k.kick.age < 0.35 ? V.expoOut(1 - k.kick.age / 0.35) * 7 : 0;
    harmonyAtmosphere(k, hy, 0.09);

    // Two asymmetric cropped editorial plates connected by delicate hairline vectors
    const f1x = rect.l + 16 - kickExpand * 0.4, f1y = rect.t + rect.h * 0.11, f1w = rect.w * 0.44, f1h = rect.h * 0.22;
    const f2x = rect.r - rect.w * 0.46 - 14 + kickExpand * 0.4, f2y = rect.t + rect.h * 0.25, f2w = rect.w * 0.46, f2h = rect.h * 0.24;
    drawCollageFrame(ctx, 'prism', f1x, f1y, f1w, f1h, { crop: [0.06, 0.14, 0.85, 0.72], alpha: (0.28 + 0.18 * prog) * k.calm, borderAlpha: 0.28 * k.calm });
    drawCollageFrame(ctx, 'sky', f2x, f2y, f2w, f2h, { crop: [0.08, 0.05, 0.84, 0.84], alpha: (0.32 + 0.2 * prog) * k.calm, borderAlpha: 0.3 * k.calm });
    // Connecting geometric vector between the two photo frames
    ctx.save();
    ctx.strokeStyle = FG; ctx.lineWidth = 0.85; ctx.setLineDash([3, 5]); ctx.globalAlpha = 0.34 * k.calm;
    ctx.beginPath(); ctx.moveTo(f1x + f1w, f1y + f1h * 0.5); ctx.lineTo(f2x, f2y + f2h * 0.35); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Pale-blue afterimage bands stacking below the horizon bar by bar
    const rows = Math.min(8, barIn + 1);
    for (let r = 0; r < rows; r++) {
      const y = hy + 9 + r * 13;
      const w = rect.w * (0.45 + 0.45 * hash(r, 17));
      const x = r % 2 ? rect.r - w - 8 : rect.l + 8;
      ctx.save();
      ctx.fillStyle = SKY;
      ctx.globalAlpha = (0.34 - r * 0.025) * k.calm;
      ctx.fillRect(x, y, w, 5);
      ctx.restore();
    }

    // Translucent Vectorheart arc waking up over the sky
    glassRibbon(ctx, rect.l + 18, hy - span * 0.08, k.cx - span * 0.2, rect.t + rect.h * 0.08, k.cx + span * 0.25, hy - span * 0.35, rect.r - 18, rect.t + rect.h * 0.18, {
      width: 10 + kickExpand * 0.5, fill: SKY, edge: GOLD, alpha: (0.16 + 0.14 * prog) * k.calm,
    });

    pianoHorizonRules(k, hy, m.at(9, 0), { maxLen: 58, alpha: 0.72 });
    bellAfterimages(k, hy, { alpha: 0.46 });
    snareEditorialSlices(k, hy, { alpha: 0.36 });

    ctx.save();
    ctx.strokeStyle = FG; ctx.lineWidth = 1.1; ctx.globalAlpha = 0.72 * k.calm;
    ctx.beginPath(); ctx.moveTo(rect.l, hy); ctx.lineTo(rect.r, hy); ctx.stroke();
    ctx.restore();
    readout(k, [`GLOW // BAR ${String(barIn + 9).padStart(2, '0')}/64`, `AFTERIMAGE LAYERS ${rows}/08`, `HARMONY ${k.chord?.name ?? ''}`], rect.l + 16, rect.t + 30);
    chartType(k);
  },

  /** 17–32 BARS: First radiant climax — pale-blue editorial color field, sky collage, 9-band gold sun + 3-step bell echoes + arp constellation. */
  'light-a'(k) {
    const { ctx, rect, W, H, t, m, hy, barIn, span } = k;
    const kickPulse = k.motion && k.kick.age < 0.32 ? V.expoOut(1 - k.kick.age / 0.32) : 0;
    const litBand = Math.max(0, k.kick.i) % 8;
    harmonyAtmosphere(k, hy, 0.13);
    marginLightLeak(ctx, W, H, rect, GOLD, 0.16 + kickPulse * 0.08, 'right');

    // Wide asymmetric Pale Blue sky plate + cropped summer sky photographic collage
    const skyX = rect.l + rect.w * 0.32, skyY = rect.t + 16, skyW = rect.w * 0.64, skyH = Math.max(60, hy - skyY - 6);
    drawCollageFrame(ctx, 'sky', skyX, skyY, skyW, skyH, { crop: [0.05, 0.05, 0.9, 0.88], alpha: 0.46 * k.calm, borderAlpha: 0.3 * k.calm });
    // Lower-left sunlit prism strip
    drawCollageFrame(ctx, 'prism', rect.l + 12, hy + 14, rect.w * 0.56, Math.min(72, rect.b - hy - 24), {
      crop: [0.08, 0.2, 0.84, 0.6], alpha: 0.36 * k.calm, borderAlpha: 0.22 * k.calm,
    });

    // Oversized editorial background wordmark behind the sun (subtle Ink wire)
    const wSize = T.fit('AFTERLIGHT', rect.h * 0.12, rect.w * 0.92, { aspect: 0.72 });
    T.draw(ctx, 'AFTERLIGHT', k.cx, rect.t + rect.h * 0.07, {
      size: wSize, aspect: 0.72, align: 'center', color: FG, mode: 'wire', lineWidth: 1.1, alpha: 0.12 * k.calm,
    });

    // 9-band segmented Faded Gold sun (top band open = incomplete memory) + delayed pale-blue echoes
    const sx = rect.l + rect.w * 0.46;
    const R = span * (0.29 + kickPulse * 0.018);
    const bellAge = k.bell.age < 0.6 ? V.expoOut(1 - k.bell.age / 0.6) : 0;
    const shift = span * (0.065 + bellAge * 0.035);
    if (k.motion) {
      if (!k.low) sunBands(ctx, sx, hy, R, { bands: 9, missing: 8, fill: SKY, alpha: 0.26 * k.calm, shiftX: shift * 1.9, shiftY: -6 });
      sunBands(ctx, sx, hy, R, { bands: 9, missing: 8, fill: SKY, alpha: 0.48 * k.calm, shiftX: shift, shiftY: -2 });
    }
    sunBands(ctx, sx, hy, R, { bands: 9, missing: 8, fill: GOLD, alpha: 0.64 * k.calm, litBand });

    // Delicate orbital glass arc
    ctx.save();
    ctx.strokeStyle = FG; ctx.lineWidth = 1; ctx.globalAlpha = 0.24 * k.calm;
    ctx.beginPath(); ctx.arc(sx + 10, hy - 8, R * (1.28 + kickPulse * 0.04), -PI * 0.94, -PI * 0.04); ctx.stroke();
    ctx.restore();

    pianoHorizonRules(k, hy, m.at(17, 0), { maxLen: 56, alpha: 0.62 });
    bellAfterimages(k, hy, { alpha: 0.55 });
    snareEditorialSlices(k, hy, { alpha: 0.42 });
    if (barIn >= 8) arpConstellation(k, hy, { alpha: 0.46 }); // bars 25–32 arp sparkles

    // Crisp horizon + 4 motif tick markers
    ctx.save();
    ctx.strokeStyle = FG; ctx.lineWidth = 1.25; ctx.globalAlpha = 0.78 * k.calm;
    ctx.beginPath(); ctx.moveTo(rect.l, hy); ctx.lineTo(rect.r, hy); ctx.stroke();
    ctx.restore();
    readout(k, [`LIGHT A // ${k.chord?.name ?? ''}`, `MOTIF S  B♭ D F E♭`, barIn >= 8 ? 'ARP CONSTELLATION ON' : 'ECHO CANON  +3 STEPS'], rect.l + 16, rect.t + 30);
    chartType(k);
  },

  /** 33–40 BARS: Horizontally mirrored photogram afterimage world — retrograde S (2+3+3), pale-blue ghosts & rim ticks. */
  afterimage(k) {
    const { ctx, rect, W, H, t, m, hy, barIn, span } = k;
    harmonyAtmosphere(k, hy, 0.16);
    marginLightLeak(ctx, W, H, rect, SKY, 0.22, 'left');

    // Mirrored coastal horizon & sky negative strips (retrograde reflection)
    drawCollageFrame(ctx, 'horizon', rect.l + 12, rect.t + rect.h * 0.12, rect.w * 0.66, rect.h * 0.32, {
      crop: [0.06, 0.14, 0.88, 0.72], alpha: 0.42 * k.calm, mirror: true, borderAlpha: 0.26 * k.calm,
    });

    // Mirrored sun: original gold recedes into delicate dashed wire, pale-blue afterimage takes center stage
    const sx = rect.l + rect.w * 0.54, R = span * 0.27;
    sunBands(ctx, sx, hy, R, { bands: 9, missing: 8, stroke: FG, width: 1, alpha: 0.22 * k.calm });
    if (k.motion) {
      const drift = span * (0.07 + 0.02 * Math.sin(t * 1.4));
      sunBands(ctx, sx, hy, R, { bands: 9, missing: 8, fill: SKY, alpha: 0.52 * k.calm, shiftX: drift, mirror: true });
      if (!k.low) sunBands(ctx, sx, hy, R, { bands: 9, missing: 8, fill: SKY, alpha: 0.26 * k.calm, shiftX: drift * 1.9, shiftY: -5, mirror: true });
    }

    // Rimshot 3-step film-sprocket ticks along left/right borders
    const rimHit = V.hits(m.rims, t);
    for (let i = rimHit.i; i >= Math.max(0, rimHit.i - 6); i--) {
      if (i < 0) break;
      const age = t - m.rims[i];
      if (age < 0 || age > 1.2) break;
      const fade = 1 - ease(age / 1.2);
      const ry = rect.t + rect.h * (0.16 + 0.68 * hash(i, 91));
      ctx.save();
      ctx.strokeStyle = FG; ctx.lineWidth = 1; ctx.globalAlpha = 0.48 * fade * k.calm;
      ctx.strokeRect(rect.l + 6, ry - 4, 10, 8);
      ctx.strokeRect(rect.r - 16, ry - 4, 10, 8);
      ctx.restore();
    }

    pianoHorizonRules(k, hy, m.at(33, 0), { maxLen: 60, mirror: true, alpha: 0.7 });
    bellAfterimages(k, hy, { mirror: true, alpha: 0.52 });

    ctx.save();
    ctx.strokeStyle = FG; ctx.lineWidth = 1.1; ctx.setLineDash([6, 4]); ctx.globalAlpha = 0.65 * k.calm;
    ctx.beginPath(); ctx.moveTo(rect.l, hy); ctx.lineTo(rect.r, hy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    readout(k, [`AFTERIMAGE // BAR ${String(barIn + 33).padStart(2, '0')}/64`, 'RETROGRADE  E♭ F D B♭', `SHADOW  ${k.chord?.name ?? ''}`], rect.r - 16, rect.t + 30, { align: 'right' });
    chartType(k);
  },

  /** 41–48 BARS: Light shards & photo slices converge inward toward the rising prism; bar 48 beat 4 freezes in pure white stillness. */
  ascent(k) {
    const { ctx, rect, W, H, t, m, hy, barIn, span } = k;
    const freezeAt = m.at(48, 12);
    // Bar 48 beat 4 (48.12–49.0): complete suspended breath — one razor golden horizon hairline & silence
    if (t >= freezeAt) {
      const fHy = horizonY(rect, 47.75);
      ctx.save();
      ctx.strokeStyle = FG; ctx.lineWidth = 1; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.moveTo(rect.l, fHy); ctx.lineTo(rect.r, fHy); ctx.stroke();
      ctx.fillStyle = GOLD; ctx.globalAlpha = 0.92;
      ctx.fillRect(rect.l + rect.w * 0.12, fHy - 1.5, rect.w * 0.76, 3);
      ctx.restore();
      star4(ctx, k.cx, fHy, 11, { fill: GOLD, stroke: FG, width: 1, alpha: 0.95 });
      M.micro(ctx, '48.4 // BREATH', k.cx, fHy - 18, { size: 7.5, align: 'center', alpha: 0.75, color: FG, weight: 800 });
      return;
    }

    const prog = clamp((t - m.at(41, 0)) / (freezeAt - m.at(41, 0)), 0, 1);
    const e = ease(prog);
    harmonyAtmosphere(k, hy, 0.1 + 0.06 * e);
    // Formant choir golden light columns strictly in the outer margins (zero playfield glare)
    marginLightLeak(ctx, W, H, rect, GOLD, 0.1 + 0.2 * e, 'both');

    // Converging cropped prism & sky shards pulling inward toward the central monument
    const targetY = hy - span * 0.14;
    const shards = [
      { plate: 'prism', fx: 0.04, fy: 0.12, tx: 0.22, ty: 0.18, w: 0.34, h: 0.18 },
      { plate: 'sky',   fx: 0.64, fy: 0.08, tx: 0.44, ty: 0.15, w: 0.36, h: 0.21 },
      { plate: 'horizon', fx: 0.06, fy: 0.62, tx: 0.24, ty: 0.50, w: 0.38, h: 0.15 },
    ];
    for (const s of shards) {
      const x = rect.l + lerp(s.fx, s.tx, e) * rect.w;
      const y = rect.t + lerp(s.fy, s.ty, e) * rect.h;
      drawCollageFrame(ctx, s.plate, x, y, rect.w * s.w, rect.h * s.h, {
        crop: [0.08, 0.1, 0.84, 0.8], alpha: (0.28 + 0.18 * e) * k.calm, borderAlpha: 0.28 * k.calm,
      });
    }

    // Rising vertical gold rules multiplying along the climbing horizon
    const ruleCount = 4 + Math.floor(prog * 14);
    for (let i = 0; i < ruleCount; i++) {
      const u = 0.08 + 0.84 * (i / Math.max(1, ruleCount - 1));
      const rh = (22 + 52 * hash(i, 61)) * (0.4 + 0.6 * e);
      ctx.save();
      ctx.fillStyle = i % 3 === 0 ? SKY : GOLD;
      ctx.globalAlpha = (0.35 + 0.3 * e) * k.calm;
      ctx.fillRect(rect.l + u * rect.w - 1, hy - rh, 2.5, rh);
      ctx.restore();
    }

    // Converging Vectorheart glass rings + radial arp starlight
    const rad = span * lerp(0.46, 0.26, e);
    ctx.save();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.globalAlpha = (0.32 + 0.4 * e) * k.calm;
    ctx.beginPath(); ctx.arc(k.cx, targetY, rad, 0, TAU); ctx.stroke();
    ctx.strokeStyle = FG; ctx.lineWidth = 1; ctx.globalAlpha = 0.35 * k.calm;
    ctx.beginPath(); ctx.arc(k.cx, targetY, rad * 1.25, -PI * 0.8, PI * 0.2); ctx.stroke();
    ctx.restore();
    arpConstellation(k, hy, { radial: true, cx: k.cx, cy: targetY, alpha: 0.52 });

    ctx.save();
    ctx.strokeStyle = FG; ctx.lineWidth = 1.25; ctx.globalAlpha = 0.82 * k.calm;
    ctx.beginPath(); ctx.moveTo(rect.l, hy); ctx.lineTo(rect.r, hy); ctx.stroke();
    ctx.restore();
    readout(k, [`ASCENT // ${Math.round(prog * 100)}%`, 'CHOIR  OO → AH', `HARMONY ${k.chord?.name ?? ''}`], rect.l + 16, rect.t + 30);
    chartType(k);
  },

  /** 49–60 BARS: Transcendent peak (NOT a repeat of LIGHT A!) — completed Vectorheart-Solar Mandala + independent Counter-Melody glass ribbon layer. */
  'light-b'(k) {
    const { ctx, rect, W, H, t, m, hy, barIn, span } = k;
    const kickPulse = k.motion && k.kick.age < 0.34 ? V.expoOut(1 - k.kick.age / 0.34) : 0;
    const goldenLift = barIn >= 8; // bars 57–60: G♭maj7 – A♭add9 – Fsus4 – F apotheosis
    const litBand = Math.max(0, k.kick.i) % 9;
    harmonyAtmosphere(k, hy, goldenLift ? 0.16 : 0.12);
    marginLightLeak(ctx, W, H, rect, GOLD, goldenLift ? 0.28 : 0.18 + kickPulse * 0.06, 'both');

    // Dual editorial collage windows (distinct layout from LIGHT A: sky upper-left + prism lower-right!)
    drawCollageFrame(ctx, 'sky', rect.l + 10, rect.t + 16, rect.w * 0.56, rect.h * 0.28, {
      crop: [0.06, 0.04, 0.88, 0.86], alpha: 0.48 * k.calm, borderAlpha: 0.3 * k.calm,
    });
    drawCollageFrame(ctx, 'prism', rect.r - rect.w * 0.58 - 10, hy + 18, rect.w * 0.58, Math.min(rect.h * 0.32, rect.b - hy - 26), {
      crop: [0.06, 0.1, 0.88, 0.8], alpha: 0.45 * k.calm, borderAlpha: 0.28 * k.calm,
    });

    // Completed 9-band Solar-Mandala centered & elevated (distinct from LIGHT A's open lower-left sun!)
    const cx = k.cx, R = span * (0.31 + kickPulse * 0.022);
    const bellBoost = k.bell.age < 0.5 ? V.expoOut(1 - k.bell.age / 0.5) : 0;
    if (k.motion) {
      const sh = span * (0.055 + bellBoost * 0.03);
      sunBands(ctx, cx, hy, R, { bands: 9, fill: SKY, alpha: 0.42 * k.calm, shiftX: sh, shiftY: -2 });
      if (!k.low) sunBands(ctx, cx, hy, R, { bands: 9, fill: SKY, alpha: 0.26 * k.calm, shiftX: -sh, shiftY: -2 });
    }
    // All 9 bands COMPLETE in LIGHT B!
    sunBands(ctx, cx, hy, R, { bands: 9, fill: GOLD, alpha: (goldenLift ? 0.72 : 0.62) * k.calm, litBand });

    // Sweeping double Vectorheart organic light ribbons framing the mandala (Vectorheart core language)
    const sway = k.motion ? Math.sin(t * 1.1) * 14 : 0;
    glassRibbon(ctx, rect.l - 10, hy + 18, cx - span * 0.35, rect.t + 18 + sway, cx + span * 0.35, hy - span * 0.38 - sway, rect.r + 10, rect.t + rect.h * 0.22, {
      width: 18 + kickPulse * 6, fill: SKY, edge: GOLD, alpha: 0.32 * k.calm,
    });
    if (!k.low) {
      glassRibbon(ctx, rect.l - 10, rect.t + rect.h * 0.36, cx - span * 0.25, hy + 42 - sway, cx + span * 0.3, rect.t + 26 + sway, rect.r + 10, hy + 6, {
        width: 11 + kickPulse * 4, fill: GOLD, edge: FG, alpha: 0.18 * k.calm,
      });
    }

    // Concentric translucent prism ellipses & faceted starlight rays
    ctx.save();
    ctx.translate(cx, hy - R * 0.28);
    ctx.strokeStyle = FG; ctx.lineWidth = 1; ctx.globalAlpha = 0.28 * k.calm;
    ctx.beginPath(); ctx.ellipse(0, 0, R * 1.38, R * 0.52, -0.22, 0, TAU); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.52 * k.calm;
    ctx.beginPath(); ctx.ellipse(0, 0, R * 1.24, R * 0.44, 0.22, 0, TAU); ctx.stroke();
    ctx.restore();

    // INDEPENDENT COUNTER-MELODY GRAPHIC LAYER: elevated luminous ribbon crests + twin 4-pt stars!
    const cHit = V.hits(m.counterTimes, t);
    if (cHit.i >= 0) {
      for (let i = cHit.i; i >= Math.max(0, cHit.i - 4); i--) {
        const cn = m.counter[i], age = t - cn.t;
        if (age < 0 || age > 1.8) break;
        const grow = k.motion ? V.expoOut(clamp(age / 0.32, 0, 1)) : 1;
        const fade = 1 - ease(clamp((age - 0.5) / 1.3, 0, 1));
        const u = clamp((cn.midi - 72) / 18, 0.14, 0.86);
        const px = rect.l + u * rect.w;
        const py = rect.t + rect.h * clamp(0.32 - (cn.midi - 76) * 0.018, 0.08, 0.38);
        ctx.save();
        ctx.strokeStyle = GOLD; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.68 * fade * k.calm;
        ctx.beginPath(); ctx.arc(px, py, (12 + 26 * grow), -PI * 0.85, -PI * 0.15); ctx.stroke();
        ctx.strokeStyle = FG; ctx.lineWidth = 0.9; ctx.globalAlpha = 0.4 * fade * k.calm;
        ctx.beginPath(); ctx.moveTo(px - 22 * grow, py); ctx.lineTo(px + 22 * grow, py); ctx.stroke();
        ctx.restore();
        star4(ctx, px, py, (9 + 6 * (1 - grow)) * fade, { fill: GOLD, stroke: FG, width: 0.8, alpha: 0.92 * fade * k.calm, rot: age * 0.5 });
      }
    }

    pianoHorizonRules(k, hy, m.at(49, 0), { maxLen: 52, alpha: 0.55 });
    bellAfterimages(k, hy, { alpha: 0.52 });
    snareEditorialSlices(k, hy, { alpha: 0.42 });
    arpConstellation(k, hy, { radial: true, cx, cy: hy - R * 0.28, alpha: 0.42 });

    ctx.save();
    ctx.strokeStyle = FG; ctx.lineWidth = 1.4; ctx.globalAlpha = 0.84 * k.calm;
    ctx.beginPath(); ctx.moveTo(rect.l, hy); ctx.lineTo(rect.r, hy); ctx.stroke();
    ctx.restore();
    readout(k, [
      goldenLift ? 'LIGHT B // APOTHEOSIS' : `LIGHT B // BAR ${String(barIn + 49).padStart(2, '0')}/64`,
      'COUNTER MELODY LAYER ACTIVE',
      `HARMONY ${k.chord?.name ?? ''}`,
    ], rect.l + 16, rect.t + 30);
    chartType(k);
  },

  /** 61–64 BARS: Elements fade into pale-blue afterimages leaving generous white space + one quiet framed memory poster. */
  fade(k) {
    const { ctx, rect, t, m, hy } = k;
    const prog = clamp((t - m.at(61, 0)) / (m.at(65, 0) - m.at(61, 0)), 0, 1);
    const keep = 1 - ease(prog * 0.88);

    // One serene framed memory poster resting in the generous paper space
    const pw = rect.w * 0.58, ph = rect.h * 0.34;
    const px = k.cx - pw / 2, py = hy + 26;
    drawCollageFrame(ctx, 'horizon', px, py, pw, ph, {
      crop: [0.08, 0.14, 0.84, 0.72], alpha: (0.28 + 0.32 * keep) * k.calm, borderAlpha: 0.38 * k.calm,
    });
    M.micro(ctx, 'MEMORY // AFTERLIGHT 03', px + 8, py + ph - 10, { size: 7, alpha: 0.65 * k.calm, color: FG, weight: 700 });

    // Dissolving pale-blue sun silhouette drifting quietly upward
    if (keep > 0.08) {
      sunBands(ctx, k.cx, hy, k.span * 0.22, { bands: 9, drawn: Math.ceil(9 * keep), fill: SKY, alpha: 0.42 * keep * k.calm, shiftY: -(1 - keep) * 20 });
    }

    // High quiet horizon
    ctx.save();
    ctx.strokeStyle = FG; ctx.lineWidth = 1; ctx.globalAlpha = 0.65 * k.calm;
    ctx.beginPath(); ctx.moveTo(rect.l, hy); ctx.lineTo(rect.r, hy); ctx.stroke();
    ctx.restore();

    // Unresolved E♭5 (64.0) + lone distant D6 bell echo (64.3)
    const ebAt = m.at(64, 0), d6At = m.at(64, 3);
    if (t >= ebAt) {
      const a = 1 - ease(clamp((t - ebAt) / 3.8, 0, 1));
      star4(ctx, k.cx - 22, hy, 8 * (0.6 + 0.4 * a), { fill: GOLD, stroke: FG, width: 0.8, alpha: 0.9 * a });
      M.micro(ctx, 'Eb5', k.cx - 22, hy - 14, { size: 7.5, align: 'center', alpha: 0.72 * a, color: FG, weight: 700 });
    }
    if (t >= d6At) {
      const a = 1 - ease(clamp((t - d6At) / 4.2, 0, 1));
      star4(ctx, k.cx + 34, hy - 18, 10 * (0.6 + 0.4 * a), { fill: SKY, stroke: FG, width: 0.9, alpha: 0.95 * a });
      M.micro(ctx, 'D6 · ECHO', k.cx + 34, hy - 34, { size: 7, align: 'center', alpha: 0.65 * a, color: FG, weight: 700 });
    }
    chartType(k);
  },
};

// ------------------------------------------------------------------ count-in & final poster
function countIn(k) {
  const { ctx, rect, t } = k;
  const hy = rect.t + rect.h * 0.85;
  ctx.save();
  ctx.strokeStyle = FG; ctx.lineWidth = 1; ctx.globalAlpha = 0.45;
  ctx.beginPath(); ctx.moveTo(rect.l, hy); ctx.lineTo(rect.r, hy); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.globalAlpha = 0.75;
  ctx.fillRect(k.cx - 40, hy - 1.5, 80, 3);
  ctx.restore();
  M.micro(ctx, 'TR.03 AFTERLIGHT · 146 BPM · B♭ MAJOR', k.cx, rect.t + 26, { size: 7.5, align: 'center', alpha: 0.65, color: FG, weight: 700 });
  if (t > -0.5) star4(ctx, k.cx, hy, 7, { fill: GOLD, alpha: 0.75 });
}

function finalPoster(k) {
  const { ctx, rect, hy } = k;
  const pw = rect.w * 0.64, ph = rect.h * 0.36;
  const px = k.cx - pw / 2, py = k.cy - ph / 2;
  drawCollageFrame(ctx, 'horizon', px, py, pw, ph, { crop: [0.06, 0.14, 0.88, 0.72], alpha: 0.58, borderAlpha: 0.45 });
  ctx.save();
  ctx.strokeStyle = FG; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.75;
  ctx.beginPath(); ctx.moveTo(rect.l, hy); ctx.lineTo(rect.r, hy); ctx.stroke();
  ctx.restore();
  const size = T.fit('AFTERLIGHT', rect.h * 0.11, rect.w * 0.88, { aspect: 0.72 });
  T.draw(ctx, 'AFTERLIGHT', k.cx, py - size - 14, { size, aspect: 0.72, align: 'center', color: FG, mode: 'wire', lineWidth: 1.4, alpha: 0.85 });
  star4(ctx, k.cx, hy, 9, { fill: GOLD, stroke: FG, width: 0.8, alpha: 0.9 });
  M.micro(ctx, 'BEAUTIFUL SIGNALS REMAIN', k.cx, py + ph + 18, { size: 8, align: 'center', alpha: 0.8, color: FG, weight: 800 });
}

export const presentation = {
  ownsText: true,
  scheme: () => 'paper',
  // No invertAt: full-screen inversion is forbidden on bright paper ground (photosensitivity safe)
  transitions: {
    'light-a': { mask: 'iris', beats: 1 },
    afterimage: { mask: 'blinds', beats: 1 },
    'light-b': { mask: 'diagonal', beats: 1 },
  },
  furniture: (sec, t) => (t < 0 ? 0.55 : sec?.id === 'fade' ? 0.45 : sec?.id === 'dawn' ? 0.65 : 0.82),

  draw(ctx, rect, t, s, d, space, effects, st, sec) {
    const tr = s.track, m = music(tr.tempo), span = Math.min(rect.w, rect.h);
    const barFloat = Math.max(0, tr.tempo.secToBeat(Math.max(0, t)) / 4);
    const hy = horizonY(rect, barFloat);
    const chordIdx = V.hits(m.chordTimes, Math.max(0, t)).i;
    const k = {
      ctx, rect, t, s, d, spb: st.spb, effects, st, sec, m, span, hy,
      W: st.W, H: st.H, cx: st.cx, cy: st.cy,
      calm: st.calm, motion: st.motion, rich: st.rich, low: st.low,
      fg: st.scheme.fg, bg: st.scheme.bg,
      kick: V.hits(m.kicks, t), snare: V.hits(m.snares, t), bell: V.hits(m.bellTimes, t),
      chord: chordIdx >= 0 ? m.chords[chordIdx] : m.chords[0],
      barIn: sec ? Math.max(0, d.bar - sec.from) : 0,
    };
    drawGrain(ctx, st.W, st.H, st.low);
    if (t < 0) { countIn(k); return; }
    if (s.clearT != null && t >= s.clearT + 0.5) { finalPoster(k); return; }
    (SCENES[sec?.id] ?? SCENES.fade)(k);
  },
  onResonance(ctx, rect, t, st, events = []) {
    if (!ctx || !rect || !st || !events?.length) return false;
    const calm = safeNum(st.calm, 1);
    const motion = st.motion !== false;
    const low = Boolean(st.low);
    const slice = events.slice(-6);
    for (const ev of slice) {
      if (!ev || ev.isHit || !ev.isPositive) continue;
      const age = Math.max(0, t - safeNum(ev.t, t));
      const life = age / (ev.action === 'phase' ? 0.58 : 0.42);
      if (life < 0 || life >= 1) continue;
      const env = (1 - life) * (1 - life);
      const px = safeNum(ev.px, rect.l + safeNum(ev.x, 0.5) * rect.w);
      const py = safeNum(ev.py, rect.t + safeNum(ev.y, 0.5) * rect.h);
      const r = (ev.action === 'phase' ? 28 : 15) + (motion ? 18 * life : 3);
      const alpha = boundedAlpha(0.28 * env * calm, 0.34);
      const drift = motion ? 11 * life : 3;
      if (!low) {
        safeBloomRing(ctx, px + drift, py - drift * 0.35, r * 0.88, {
          color: SKY, accent: FG, bg: BG, alpha: boundedAlpha(alpha * 0.85, 0.3), maxAlpha: 0.3, rings: 1, reducedMotion: !motion, low,
        });
      }
      if (ev.action === 'phase' || ev.cadence) {
        phaseGate(ctx, px, py, r, {
          sides: 6, progress: 1 - life * 0.2, rot: motion ? life * 0.35 : 0, color: FG, accent: GOLD, alpha: boundedAlpha(alpha * 0.9, 0.32), ticks: !low, reducedMotion: !motion,
        });
      }
      if (alpha > 0.04) {
        star4(ctx, px, py, Math.max(4, (ev.cadence ? 9 : 6.5) * (1 - life * 0.5)), {
          fill: GOLD, stroke: FG, width: 0.75, alpha: boundedAlpha(alpha * 0.95, 0.34),
        });
      }
    }
    return false;
  },
};
