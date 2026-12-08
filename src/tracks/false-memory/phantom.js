// TRACK 05 — FALSE MEMORY : PHANTOM (Concept C) character pilot renderer & asset loader.
//
// Scoped strictly to TRACK 05 experimental evaluation (CREATIVE_DIRECTION.md C05 / D07).
// Preserves original abstract FALSE MEMORY 100% — PHANTOM activates only when enabled via the
// TR05 library pilot toggle or URL `?phantom=1`, and remains OFF in Node/headless tests by default.
//
// Visual discipline:
// - Palette strictly bound to FALSE MEMORY: photo paper #F3EEE6, ink #1B1724, periwinkle #8E9BFF,
//   lavender #9C8FCB, pale mint #CFE3C8. Hot pink (#FF1E56) is NEVER used on PHANTOM.
// - In-game PHANTOM is drawn strictly in the MID layer beneath hazards and notes, attenuated by
//   st.calm, retreating to <= 6% ghost presence during the vocal-free EXPOSURE drop.
// - Successful player hits (PERFECT/GREAT) pull the double-exposure into momentary crisp register.
import * as M from '../../render/motifs.js';
import * as V from '../../render/motion.js';
import { MANIFEST } from './manifest.js';

const { clamp, ease, lerp } = M;
const { ink: INK, paper: PAPER, accent: PERI, second: MINT } = MANIFEST.theme;
const LAVENDER = '#9C8FCB';
const STORAGE_KEY = 'nullpulse.tr05.phantom';

const plates = {};
const listeners = new Set();

function loadPlate(name) {
  if (typeof Image === 'undefined') return null;
  if (!plates[name]) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { for (const fn of listeners) try { fn(); } catch { /* ignore */ } };
    img.src = new URL(`../../../assets/art/phantom-${name}.jpg`, import.meta.url).href;
    plates[name] = img;
  }
  const img = plates[name];
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function onPhantomReady(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function preloadPhantomPlates() {
  if (typeof Image === 'undefined') return;
  loadPlate('keyart');
  loadPlate('stage');
}

export function phantomPlate(name) {
  return loadPlate(name);
}

/** Whether TR05 PHANTOM visual pilot is active (browser opt-in; always false in Node tests). */
export function isPhantomMode() {
  if (typeof window === 'undefined') return false;
  try {
    const q = new URLSearchParams(window.location.search).get('phantom');
    if (q === '1' || q === 'true') return true;
    if (q === '0' || q === 'false') return false;
    return window.localStorage?.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setPhantomMode(on) {
  if (typeof window === 'undefined') return;
  try { window.localStorage?.setItem(STORAGE_KEY, on ? '1' : '0'); } catch { /* private mode */ }
  if (on) preloadPhantomPlates();
  for (const fn of listeners) try { fn(); } catch { /* ignore */ }
}

/** Short poetic narrative whisper for library intro and count-in. */
export const PHANTOM_WHISPER = 'FRAME 05 // SOMEONE STOOD BY THE WINDOW BEFORE THE ROOM WAS BUILT.';

/**
 * Draw PHANTOM inside a photo print via the shared Pen API (used by album cover, library backdrop,
 * and collectible result poster). Gracefully falls back to minimalist architectural silhouette in SvgPen/Node.
 */
export function drawPhantomPrint(p, x, y, w, h, {
  plate = 'keyart', alpha = 1, slipX = 0, slipY = 0, ghostAlpha = 0.28, crop = [0, 0, 1, 1],
} = {}) {
  const img = phantomPlate(plate);
  if (img) {
    p.photo(img, x, y, w, h, { alpha, crop, fallback: PAPER });
    if (ghostAlpha > 0.01 && (Math.abs(slipX) > 0.2 || Math.abs(slipY) > 0.2)) {
      p.group({ clip: [x, y, w, h], translate: [slipX, slipY], alpha: ghostAlpha * alpha }, q => {
        q.photo(img, x, y, w, h, { alpha: 0.72, crop });
        q.rect(x, y, w, h, { fill: PERI, alpha: 0.14 });
      });
    }
  } else {
    // Graceful vector-signal silhouette fallback (Node / SvgPen / cold image load)
    p.rect(x, y, w, h, { fill: PAPER, alpha });
    p.rect(x + w * 0.06, y + h * 0.1, w * 0.22, h * 0.68, { fill: MINT, alpha: 0.42 * alpha });
    p.disc(x + w * 0.52, y + h * 0.34, w * 0.14, { stroke: INK, width: 1.5, alpha: 0.5 * alpha });
    p.disc(x + w * 0.52 + slipX * 1.4, y + h * 0.34 + slipY, w * 0.14, { stroke: LAVENDER, width: 1.2, alpha: 0.42 * alpha });
    p.rect(x + w * 0.45, y + h * 0.56, w * 0.08, h * 0.1, { stroke: INK, width: 1.2, alpha: 0.6 * alpha });
  }
}

/**
 * Compute player-driven registration alignment (0..1) from recent resolved hits and active TRACE.
 * Strictly visual — never reads or mutates scoring.
 */
function playerAlignment(s, t) {
  let align = 0;
  for (const r of s?.resolved ?? []) {
    const age = t - r.t;
    if (age < 0 || age > 0.42) continue;
    if (r.event?.rating === 'PERFECT') align = Math.max(align, 1 - age / 0.42);
    else if (r.event?.rating === 'GREAT') align = Math.max(align, 0.65 * (1 - age / 0.42));
  }
  if (s?.trace) align = Math.max(align, 0.72);
  return clamp(align, 0, 1);
}

/**
 * In-game MID-layer PHANTOM visual choreography tied to FALSE MEMORY's real analysis sections
 * (`rewind`, `room`, `deja-vu`, `latent`, `exposure`, `fade`, `false-memory`, `stop`) and player hits.
 */
export function drawPhantomStage(k) {
  if (!isPhantomMode()) return false;
  const { ctx, rect, t, s, sec, m, calm, motion, low } = k;
  const img = phantomPlate('stage');
  const align = playerAlignment(s, t);
  const vh = V.hits(m.voiceTimes, t);
  const voicePulse = vh.age < 0.45 ? 1 - vh.age / 0.45 : 0;

  // Section-specific visibility, offset, and convergence rules (EXPOSURE retreats to <= 5%)
  const id = sec?.id ?? (t < 0 ? 'countin' : 'stop');
  const secStart = sec ? m.at(sec.from) : 0;
  const secEnd = sec ? m.at(sec.to + 1) : 1;
  const u = sec ? clamp((t - secStart) / Math.max(0.1, secEnd - secStart), 0, 1) : 1;

  let baseAlpha = 0.24;
  let driftPx = 7;
  let rotDeg = 1.6;
  let dissolve = 0;

  if (id === 'countin') {
    const lead = Math.min(4 * k.spb, 2.4);
    const cu = clamp(1 + t / lead, 0, 1);
    baseAlpha = 0.30 * cu;
    driftPx = (1 - cu) * 8;
    rotDeg = (1 - cu) * 2.2;
  } else if (id === 'rewind') {
    baseAlpha = lerp(0.10, 0.24, u);
    driftPx = 9 * (1 - 0.3 * u);
    rotDeg = 2.4 * (1 - 0.4 * u);
  } else if (id === 'room') {
    baseAlpha = 0.25 + 0.05 * voicePulse;
    driftPx = 6;
    rotDeg = 1.2;
  } else if (id === 'deja-vu') {
    baseAlpha = 0.24 + 0.05 * voicePulse;
    driftPx = 10;
    rotDeg = 2.6;
  } else if (id === 'latent') {
    // Vocal peak: PHANTOM develops most clearly behind the vocal phrases
    baseAlpha = 0.28 + 0.09 * voicePulse;
    driftPx = 5;
    rotDeg = 0.9;
  } else if (id === 'exposure') {
    // Vocal-free drop: gracefully withdraw so spatial action & contact sheet own 100% of field
    baseAlpha = 0.055;
    driftPx = 12;
    rotDeg = 0;
  } else if (id === 'fade') {
    baseAlpha = lerp(0.24, 0.05, u);
    driftPx = lerp(6, 15, u);
    rotDeg = lerp(1, 3, u);
    dissolve = u;
  } else if (id === 'false-memory') {
    // Climax reconstruction: misaligned prints converge cleanly into crystal focus on vocal peaks
    const converge = ease(u);
    baseAlpha = 0.26 + 0.11 * Math.max(converge * 0.7, voicePulse);
    driftPx = 11 * (1 - converge * 0.92);
    rotDeg = 2.8 * (1 - converge);
  } else if (id === 'stop') {
    baseAlpha = lerp(0.32, 0.24, u);
    driftPx = 2 * (1 - u);
    rotDeg = 0.6 * (1 - u);
  }

  // Player PERFECT/TRACE pulls double exposure momentarily into razor-sharp register
  const pull = motion ? clamp(Math.max(align * 0.85, k.kick.age < 0.3 ? (1 - k.kick.age / 0.3) * 0.55 : 0), 0, 1) : 1;
  const dx = motion ? driftPx * (1 - pull) : 0;
  const dy = motion ? -driftPx * 0.35 * (1 - pull) : 0;
  const rot = motion ? rotDeg * (1 - pull) * Math.PI / 180 : 0;
  const alpha = clamp(baseAlpha * calm * (1 + align * 0.16), 0, 0.38);
  if (alpha <= 0.01) return true;

  // Preserve 3:4 portrait aspect centered harmoniously in the lower-middle negative space
  const targetH = Math.min(rect.h * 0.86, rect.w * 1.24);
  const targetW = targetH * 0.75;
  const px = k.cx - targetW * 0.48;
  const py = rect.b - targetH * 0.98;

  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.l, rect.t, rect.w, rect.h);
  ctx.clip();

  if (img) {
    // Primary silver-halide figure (blends seamlessly on warm #F3EEE6 paper via multiply)
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, px, py, targetW, targetH);
    ctx.restore();

    // Secondary misaligned double-exposure print (skips in low-spec mode)
    if (!low && (Math.abs(dx) > 0.4 || Math.abs(rot) > 0.002)) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = alpha * 0.48;
      ctx.translate(k.cx + dx, k.cy + dy);
      ctx.rotate(rot);
      ctx.translate(-k.cx, -k.cy);
      ctx.drawImage(img, px, py, targetW, targetH);
      ctx.restore();
    }
  }

  // Player-synced viewfinder crop marks & delicate periwinkle signal resonance lines
  if (!low && id !== 'exposure') {
    const fw = targetW * 0.64, fh = targetH * 0.62;
    const fx = k.cx - fw / 2, fy = py + targetH * 0.18;
    const snap = align * 6;
    M.brackets(ctx, fx - snap, fy - snap, fw + snap * 2, fh + snap * 2, 10, {
      color: align > 0.35 ? PERI : LAVENDER,
      width: align > 0.35 ? 1.5 : 1,
      alpha: (0.22 + 0.42 * align) * calm,
    });
    // Delicate horizontal signal scanlines across silhouette when vocal or trace resonates
    if (voicePulse > 0.1 || dissolve > 0.15 || s?.trace) {
      const lines = dissolve > 0.15 ? 7 : 4;
      ctx.strokeStyle = s?.trace ? PERI : LAVENDER;
      ctx.lineWidth = 1;
      for (let i = 0; i < lines; i++) {
        const ly = fy + fh * (0.18 + i * 0.14);
        const span = fw * (0.35 + 0.55 * Math.abs(M.hash(i, Math.floor(t * 4))));
        ctx.globalAlpha = (0.14 + 0.24 * Math.max(voicePulse, align)) * calm;
        ctx.beginPath();
        ctx.moveTo(k.cx - span / 2 + dx, ly);
        ctx.lineTo(k.cx + span / 2 + dx, ly);
        ctx.stroke();
      }
    }
  }

  // Count-in poetic memory fragment whisper
  if (id === 'countin') {
    M.micro(ctx, PHANTOM_WHISPER, k.cx, rect.t + rect.h * 0.18, {
      size: 7.5, align: 'center', color: INK, alpha: 0.72, weight: 700,
    });
  }

  ctx.restore();
  return true;
}
