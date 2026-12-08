// TRACK 05 — FALSE MEMORY : PHANTOM (Concept C — Batch 02 Multi-Asset Art & Choreography).
//
// Scoped strictly to TRACK 05 experimental evaluation (CREATIVE_DIRECTION.md C05 / D07).
// Preserves original abstract FALSE MEMORY 100% — PHANTOM activates only when enabled via the
// TR05 library pilot toggle or URL `?phantom=1`, and remains OFF in Node/headless tests by default.
//
// Multi-Asset Architecture (zero single-image reuse):
//   keyart   assets/art/phantom-keyart.jpg  (1:1  flagship album jacket illustration)
//   stage    assets/art/phantom-stage.jpg   (3:4  serene full-figure in-game architectural plate)
//   vocal    assets/art/phantom-vocal.png   (3:4  true-alpha emotional portrait for vocal phrases)
//   echo     assets/art/phantom-echo.png    (3:4  true-alpha RGBA divergent eyes-closed memory echo)
//   poster   assets/art/phantom-poster.jpg  (4:5  intimate editorial close-up for collectible poster)
//   climax   assets/art/phantom-climax.jpg  (3:4  prismatic convergence scene for FALSE MEMORY climax)
//
// Visual discipline:
// - Palette strictly bound to FALSE MEMORY: photo paper #F3EEE6, ink #1B1724, periwinkle #8E9BFF,
//   lavender #9C8FCB, pale mint #CFE3C8. Hot pink (#FF1E56) is NEVER used on PHANTOM.
// - In-game PHANTOM is drawn strictly in the MID layer beneath hazards and notes, attenuated by
//   st.calm, retreating to <= 4.5% echo contour during vocal-free EXPOSURE drop.
// - True dual-memory double exposure: `echo` (eyes closed, turned away) diverges from `stage`
//   (eyes open, anchored) during drift and snaps into registration on player PERFECT/GREAT hits,
//   converging into `climax` during the FALSE MEMORY finale.
import * as M from '../../render/motifs.js';
import * as V from '../../render/motion.js';
import { MANIFEST } from './manifest.js';

const { clamp, ease, lerp } = M;
const { ink: INK, paper: PAPER, accent: PERI, second: MINT } = MANIFEST.theme;
const LAVENDER = '#9C8FCB';
const STORAGE_KEY = 'nullpulse.tr05.phantom';
let modeOverride = null;

const PLATE_FILES = Object.freeze({
  keyart: 'phantom-keyart.jpg',
  stage: 'phantom-stage.jpg',
  vocal: 'phantom-vocal.png',
  echo: 'phantom-echo.png',
  poster: 'phantom-poster.jpg',
  climax: 'phantom-climax.jpg',
  room: 'phantom-room.jpg',
  recall: 'phantom-room-recall.jpg',
  station: 'phantom-station.jpg',
  memory01: 'phantom-memory-01.jpg',
  memory02: 'phantom-memory-02.jpg',
  memory03: 'phantom-memory-03.jpg',
});

const plates = {};
const listeners = new Set();

function loadPlate(name) {
  if (typeof Image === 'undefined') return null;
  const file = PLATE_FILES[name];
  if (!file) return null;
  if (!plates[name]) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { for (const fn of listeners) try { fn(name); } catch { /* ignore */ } };
    img.src = new URL(`../../../assets/art/${file}`, import.meta.url).href;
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
  // The core set drives the cover and result screen. Scene plates load on demand.
  for (const name of ['keyart', 'stage', 'vocal', 'echo', 'poster', 'climax']) loadPlate(name);
}

export function phantomPlate(name) {
  return loadPlate(name);
}

/** Whether TR05 PHANTOM visual pilot is active (browser opt-in; always false in Node tests). */
export function isPhantomMode() {
  if (typeof window === 'undefined') return false;
  if (modeOverride !== null) return modeOverride;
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
  modeOverride = Boolean(on);
  try { window.localStorage?.setItem(STORAGE_KEY, on ? '1' : '0'); } catch { /* private mode */ }
  if (on) preloadPhantomPlates();
  for (const fn of listeners) try { fn('mode'); } catch { /* ignore */ }
}

/** Short poetic narrative whisper for library intro and count-in. */
export const PHANTOM_WHISPER = 'FRAME 05 // THROUGH THE PRISM, TWO MEMORIES SHARE ONE SILHOUETTE.';

/**
 * Draw a PHANTOM photo plate (plus optional divergent transparent `echo` overlay) via the shared
 * Pen API (album cover, library backdrop, collectible result poster). Gracefully falls back to
 * architectural vector silhouette in SvgPen / Node tests / cold network load.
 */
export function drawPhantomPrint(p, x, y, w, h, {
  plate = 'keyart', alpha = 1, slipX = 0, slipY = 0, rotDeg = 0,
  ghostAlpha = 0, echo = false, crop = [0, 0, 1, 1],
} = {}) {
  const img = phantomPlate(plate);
  const echoImg = echo ? phantomPlate('echo') : null;
  if (img) {
    p.photo(img, x, y, w, h, { alpha, crop, fallback: PAPER });
    if (ghostAlpha > 0.01) {
      const ghost = echoImg ?? img;
      p.group({
        clip: [x, y, w, h],
        translate: [x + w / 2 + slipX, y + h / 2 + slipY],
        rotate: rotDeg * Math.PI / 180,
        alpha: ghostAlpha * alpha,
      }, q => {
        q.photo(ghost, -w / 2, -h / 2, w, h, { alpha: echoImg ? 0.92 : 0.65, crop: echoImg ? [0, 0, 1, 1] : crop });
        if (!echoImg) q.rect(-w / 2, -h / 2, w, h, { fill: PERI, alpha: 0.14 });
      });
    }
  } else {
    // Graceful vector-signal silhouette fallback (Node / SvgPen / cold image load)
    p.rect(x, y, w, h, { fill: PAPER, alpha });
    p.rect(x + w * 0.06, y + h * 0.08, w * 0.24, h * 0.72, { fill: MINT, alpha: 0.44 * alpha });
    p.disc(x + w * 0.52, y + h * 0.34, w * 0.14, { stroke: INK, width: 1.5, alpha: 0.55 * alpha });
    if (ghostAlpha > 0.01 || Math.abs(slipX) > 0.2) {
      p.disc(x + w * 0.52 + slipX * 1.3, y + h * 0.34 + slipY, w * 0.14, { stroke: LAVENDER, width: 1.2, alpha: 0.46 * alpha });
    }
    p.rect(x + w * 0.36, y + h * 0.44, w * 0.12, h * 0.075, { stroke: PERI, width: 1.3, alpha: 0.7 * alpha });
  }
}

/**
 * Compute player-driven registration alignment (0..1) and combo resonance (0..1) from resolved hits
 * and active TRACE/HOLD. Strictly visual — never reads or mutates scoring.
 */
function playerResonance(s, t) {
  let align = 0;
  let perfectPulse = 0;
  for (const r of s?.resolved ?? []) {
    const age = t - r.t;
    if (age < 0 || age > 0.48) continue;
    const u = 1 - age / 0.48;
    if (r.event?.rating === 'PERFECT') {
      align = Math.max(align, u);
      perfectPulse = Math.max(perfectPulse, u * u);
    } else if (r.event?.rating === 'GREAT') {
      align = Math.max(align, 0.68 * u);
    } else if (r.event?.rating === 'GOOD') {
      align = Math.max(align, 0.35 * u);
    }
  }
  if (s?.trace) align = Math.max(align, 0.78);
  const combo = clamp((s?.hud?.combo ?? 0) / 24, 0, 1);
  return { align: clamp(align, 0, 1), perfectPulse: clamp(perfectPulse, 0, 1), combo };
}

/** Find active vocal phrase energy and normalized pitch (0..1) at time t from real analysis data. */
function vocalState(m, t) {
  const vh = V.hits(m.voiceTimes, t);
  const pulse = vh.age < 0.52 ? 1 - vh.age / 0.52 : 0;
  let pitch = 0.5;
  if (vh.index >= 0 && m.voice[vh.index]) {
    const v = m.voice[vh.index];
    if (t <= v.end + 0.35) pitch = clamp((v.midi - 56) / 22, 0, 1);
  }
  let inPhrase = false;
  let envelope = 0;
  for (const ph of m.phrases ?? []) {
    if (t >= ph.t0 - 0.1 && t <= ph.t1 + 0.2) inPhrase = true;
    const attack = ease(clamp((t - ph.t0) / 0.35, 0, 1));
    const release = ease(clamp((ph.t1 - t) / 0.35, 0, 1));
    envelope = Math.max(envelope, attack * release);
  }
  return { pulse, pitch, inPhrase, envelope };
}

const MEMORY_PLATES = ['memory01', 'memory02', 'memory03'];

export function phantomMemoryPlate(index) {
  return phantomPlate(MEMORY_PLATES[index % MEMORY_PLATES.length]);
}

const SCENE_PLATES = Object.freeze({ rewind: 'station', room: 'room', 'deja-vu': 'recall' });

/** Quiet location plate underneath the scene furniture; nothing reads or writes gameplay state. */
export function drawPhantomLocation({ ctx, rect, t, sec, m, calm, motion, low }) {
  if (!isPhantomMode() || low || t < 0 || !Object.hasOwn(SCENE_PLATES, sec?.id)) return false;
  const img = phantomPlate(SCENE_PLATES[sec.id]);
  if (!img || rect.w <= 0 || rect.h <= 0) return false;
  const start = m.at(sec.from), end = m.at(sec.to + 1);
  const fade = motion ? ease(clamp(Math.min(t - start, end - t) / 0.85, 0, 1)) : 1;
  const alpha = 0.13 * clamp(calm, 0, 1) * fade;
  if (alpha < 0.008) return false;

  // Cover without stretching. Cap the luminance change on both orientations.
  const scale = Math.max(rect.w / img.naturalWidth, rect.h / img.naturalHeight);
  const sw = rect.w / scale, sh = rect.h / scale;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh,
    rect.l, rect.t, rect.w, rect.h);
  ctx.restore();
  return true;
}

/**
 * In-game MID-layer PHANTOM multi-asset visual choreography tied to FALSE MEMORY's real analysis
 * sections (`rewind`, `room`, `deja-vu`, `latent`, `exposure`, `fade`, `false-memory`, `stop`),
 * live vocal pitch/phrases, and player input registration.
 */
export function drawPhantomStage(k) {
  if (!isPhantomMode()) return false;
  const { ctx, rect, t, s, sec, m, calm, motion, low } = k;
  const stageImg = phantomPlate('stage');
  const echoImg = phantomPlate('echo');
  const climaxImg = phantomPlate('climax');
  const vocalImg = low ? null : phantomPlate('vocal');
  const { align, perfectPulse, combo } = playerResonance(s, t);
  const vocal = vocalState(m, t);

  const id = sec?.id ?? (t < 0 ? 'countin' : 'stop');
  const secStart = sec ? m.at(sec.from) : 0;
  const secEnd = sec ? m.at(sec.to + 1) : 1;
  const u = sec ? clamp((t - secStart) / Math.max(0.1, secEnd - secStart), 0, 1) : 1;

  // Per-section narrative cinematography parameters
  let stageAlpha = 0.25;
  let echoAlpha = 0.14;
  let climaxMix = 0;
  let driftX = 12;
  let driftY = -4;
  let rotDeg = 2.0;
  let developWipe = 1;  // 0..1 bottom-up darkroom reveal
  let sliceDissolve = 0; // 0..1 horizontal film strip separation
  let rayStrength = 0;

  if (id === 'countin') {
    const lead = Math.min(4 * k.spb, 2.4);
    const cu = clamp(1 + t / lead, 0, 1);
    stageAlpha = 0.08 * ease(cu);
    echoAlpha = 0.26 * cu;
    driftX = (1 - cu) * 14 + 6;
    rotDeg = (1 - cu) * 2.5 + 1.0;
    developWipe = 0.25 + 0.75 * ease(cu);
  } else if (id === 'rewind') {
    // Darkroom emergence: echo floats first while stage develops upward with keys
    developWipe = ease(u);
    stageAlpha = lerp(0.06, 0.24, u);
    echoAlpha = lerp(0.24, 0.16, u);
    driftX = lerp(16, 10, u);
    rotDeg = lerp(3.0, 1.8, u);
  } else if (id === 'room') {
    stageAlpha = 0.26 + 0.05 * vocal.pulse;
    echoAlpha = 0.17 + 0.06 * (1 - align);
    driftX = 11;
    rotDeg = 1.6;
    rayStrength = 0.25 * vocal.pulse;
  } else if (id === 'deja-vu') {
    // Bars 17–20 are drumless: divergent echo drifts wide until drums return at bar 21
    const drumless = k.bar >= 17 && k.bar <= 20;
    stageAlpha = drumless ? 0.19 : 0.26;
    echoAlpha = drumless ? 0.25 + 0.06 * vocal.pulse : 0.18;
    driftX = drumless ? 20 : 12;
    driftY = drumless ? -8 : -4;
    rotDeg = drumless ? 3.6 : 2.1;
    rayStrength = 0.22 * vocal.pulse;
  } else if (id === 'latent') {
    // Vocal peak: clearest portrait + prismatic climax glow bleeding through on high notes
    stageAlpha = 0.29 + 0.07 * vocal.pulse;
    echoAlpha = 0.15 * (1 - align * 0.7);
    climaxMix = clamp(0.18 + 0.42 * vocal.pulse * (0.5 + 0.5 * vocal.pitch) + 0.22 * align, 0, 0.72);
    driftX = 7;
    rotDeg = 1.1;
    rayStrength = 0.45 + 0.4 * vocal.pulse;
  } else if (id === 'exposure') {
    // Vocal-free drop: figure withdraws to faint <= 4.5% echo contour so gameplay owns 100% of field
    stageAlpha = 0;
    echoAlpha = 0.045;
    climaxMix = 0;
    driftX = 14;
    rotDeg = 0;
  } else if (id === 'fade') {
    // Reverse bleach: horizontal emulsion strips drift apart as echo lingers
    stageAlpha = lerp(0.24, 0.03, u);
    echoAlpha = lerp(0.14, 0.20, Math.sin(u * Math.PI));
    driftX = lerp(8, 22, u);
    rotDeg = lerp(1.2, 3.8, u);
    sliceDissolve = ease(u);
  } else if (id === 'false-memory') {
    // CLIMAX RECONSTRUCTION: divergent eyes-closed echo pulls into 0px register and blooms into `climax`
    const converge = ease(u);
    stageAlpha = 0.26 * (1 - converge * 0.75);
    climaxMix = clamp(0.28 + 0.72 * converge + 0.15 * vocal.pulse, 0, 1);
    echoAlpha = 0.22 * (1 - converge * 0.88) * (1 - align * 0.55);
    driftX = 16 * (1 - converge * 0.94);
    driftY = -6 * (1 - converge);
    rotDeg = 3.2 * (1 - converge);
    rayStrength = 0.55 + 0.45 * Math.max(converge, vocal.pulse, align);
  } else if (id === 'stop') {
    stageAlpha = 0.12 * (1 - u * 0.5);
    climaxMix = 0.85;
    echoAlpha = 0.04 * (1 - u);
    driftX = 2 * (1 - u);
    rotDeg = 0.5 * (1 - u);
    rayStrength = 0.25 * (1 - u);
  }

  // Player hits & kick transients pull the misaligned memory magnetically into crisp focus
  const kickPull = k.kick.age < 0.3 ? (1 - k.kick.age / 0.3) * 0.48 : 0;
  const pull = motion ? clamp(Math.max(align * 0.88, kickPull, combo * 0.25), 0, 1) : 1;
  const dx = motion ? driftX * (1 - pull) : 0;
  const dy = motion ? driftY * (1 - pull) : 0;
  const rot = motion ? rotDeg * (1 - pull) * Math.PI / 180 : 0;

  const maxCeil = id === 'false-memory' ? 0.42 : id === 'exposure' ? 0.048 : 0.34;
  const sAlpha = clamp(stageAlpha * calm * (1 + align * 0.16), 0, maxCeil);
  const cAlpha = clamp((id === 'false-memory' ? 0.36 : 0.30) * climaxMix * calm * (1 + align * 0.18 + combo * 0.08), 0, maxCeil);
  const eAlpha = clamp(echoAlpha * calm, 0, id === 'exposure' ? 0.048 : 0.30);
  // Crossfade within the existing stage alpha budget, never above the note/hazard layer.
  const vocalMix = vocalImg && ['room', 'deja-vu', 'latent'].includes(id)
    ? clamp(vocal.envelope * (motion ? 0.55 + 0.30 * vocal.pulse : 0.65), 0, 0.85)
    : 0;
  if (sAlpha <= 0.008 && cAlpha <= 0.008 && eAlpha <= 0.008) return true;

  // 3:4 portrait frame anchored cleanly in lower-center arena breathing space
  const targetH = Math.min(rect.h * 0.88, rect.w * 1.28);
  const targetW = targetH * 0.75;
  const px = k.cx - targetW * 0.5;
  const py = rect.b - targetH * 0.99;

  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.l, rect.t, rect.w, rect.h);
  ctx.clip();

  // 1) Radiant pale-mint & periwinkle architectural light shafts behind figure during vocal peaks / climax
  if (!low && rayStrength > 0.04 && id !== 'exposure') {
    const prismX = px + targetW * 0.39;
    const prismY = py + targetH * 0.37;
    const beamSpan = Math.max(rect.w, rect.h) * 0.95;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const ang = (-0.52 + i * 0.24) + (motion ? Math.sin(t * 0.6 + i) * 0.03 : 0);
      const spread = 0.065 + 0.025 * i;
      const g = ctx.createLinearGradient(prismX, prismY, prismX + Math.cos(ang) * beamSpan, prismY + Math.sin(ang) * beamSpan);
      const col = i === 1 ? PERI : MINT;
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(243,238,230,0)');
      ctx.fillStyle = g;
      ctx.globalAlpha = (0.09 + 0.12 * rayStrength + 0.08 * perfectPulse) * calm;
      ctx.beginPath();
      ctx.moveTo(prismX, prismY);
      ctx.lineTo(prismX + Math.cos(ang - spread) * beamSpan, prismY + Math.sin(ang - spread) * beamSpan);
      ctx.lineTo(prismX + Math.cos(ang + spread) * beamSpan, prismY + Math.sin(ang + spread) * beamSpan);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 2) Primary figure (`stage`) — supports darkroom bottom-up wipe (REWIND) and horizontal slices (FADE)
  if ((stageImg || (vocalImg && vocalMix > 0)) && sAlpha > 0.008) {
    if (stageImg && sliceDissolve > 0.04 && !low && motion) {
      const bands = 7;
      const bh = targetH / bands;
      const sbh = stageImg.naturalHeight / bands;
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      for (let i = 0; i < bands; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const shift = dir * sliceDissolve * (10 + 18 * Math.abs(M.hash(i, 19)));
        const lift = -sliceDissolve * (4 + i * 2.5);
        ctx.globalAlpha = sAlpha * clamp(1 - sliceDissolve * 0.65 * Math.abs(M.hash(i, 7)), 0.1, 1);
        ctx.drawImage(
          stageImg,
          0, i * sbh, stageImg.naturalWidth, sbh,
          px + shift, py + i * bh + lift, targetW, bh + 0.5,
        );
      }
      ctx.restore();
    } else {
      ctx.save();
      if (developWipe < 0.995) {
        const wy = py + targetH * (1 - developWipe);
        ctx.beginPath();
        ctx.rect(rect.l, wy, rect.w, rect.b - wy);
        ctx.clip();
      }
      ctx.globalCompositeOperation = 'multiply';
      if (stageImg) {
        ctx.globalAlpha = sAlpha * (1 - vocalMix);
        ctx.drawImage(stageImg, px, py, targetW, targetH);
      }
      if (vocalImg && vocalMix > 0.008) {
        ctx.globalAlpha = sAlpha * vocalMix;
        ctx.drawImage(vocalImg, px, py, targetW, targetH);
      }
      ctx.restore();
    }
  }

  // 3) Climax convergence plate (`climax`) — blooms seamlessly during LATENT IMAGE peaks & FALSE MEMORY climax
  if (climaxImg && cAlpha > 0.008) {
    const scale = motion ? 1 + (id === 'false-memory' ? 0.025 * u + 0.015 * perfectPulse : 0.01 * vocal.pulse) : 1;
    const cw = targetW * scale, ch = targetH * scale;
    const cx0 = k.cx - cw * 0.5, cy0 = py - (ch - targetH) * 0.45;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = cAlpha;
    ctx.drawImage(climaxImg, cx0, cy0, cw, ch);
    ctx.restore();
  }

  // 4) True Transparent Divergent Memory Echo (`phantom-echo.png` — eyes closed, turning away!)
  if (echoImg && eAlpha > 0.008 && (!low || id === 'exposure')) {
    ctx.save();
    ctx.globalAlpha = eAlpha;
    ctx.translate(k.cx + dx, k.cy + dy);
    ctx.rotate(rot);
    ctx.translate(-k.cx, -k.cy);
    ctx.drawImage(echoImg, px, py, targetW, targetH);
    ctx.restore();
  }

  // 5) Editorial optical viewfinder brackets, climax floating glass planes & vocal pitch scanlines
  if (!low && id !== 'exposure') {
    const fw = targetW * 0.62, fh = targetH * 0.58;
    const fx = k.cx - fw / 2, fy = py + targetH * 0.16;
    const snap = (1 - align) * 9;
    M.brackets(ctx, fx - snap, fy - snap, fw + snap * 2, fh + snap * 2, 11, {
      color: align > 0.35 || id === 'false-memory' ? PERI : LAVENDER,
      width: align > 0.35 ? 1.6 : 1,
      alpha: (0.20 + 0.44 * Math.max(align, id === 'false-memory' ? 0.35 : 0)) * calm,
    });

    // Climax expanding translucent photographic frames on kick/vocal peaks (no flash, subtle geometry)
    if (id === 'false-memory' && motion) {
      const kAge = clamp(k.kick.age / 0.55, 0, 1);
      const pulseR = V.expoOut(kAge) * 26;
      ctx.save();
      ctx.strokeStyle = PERI;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = (1 - kAge) * 0.28 * calm;
      ctx.strokeRect(fx - pulseR, fy - pulseR * 0.8, fw + pulseR * 2, fh + pulseR * 1.6);
      if (perfectPulse > 0.15) {
        M.micro(ctx, 'REGISTER // 00 PX', k.cx, fy - 7, {
          size: 7, align: 'center', color: PERI, alpha: 0.72 * perfectPulse * calm, weight: 800,
        });
      }
      ctx.restore();
    }

    // Vocal pitch-tracking refraction lines & active TRACE resonance rail
    if (vocal.pulse > 0.08 || sliceDissolve > 0.12 || s?.trace) {
      const lines = sliceDissolve > 0.12 ? 7 : 4;
      ctx.save();
      ctx.strokeStyle = s?.trace || id === 'false-memory' ? PERI : LAVENDER;
      ctx.lineWidth = s?.trace ? 1.35 : 1;
      for (let i = 0; i < lines; i++) {
        const pitchOffset = (0.5 - vocal.pitch) * fh * 0.18;
        const ly = fy + fh * (0.16 + i * 0.15) + pitchOffset;
        const span = fw * (0.34 + 0.58 * Math.abs(M.hash(i, Math.floor(t * 4))));
        ctx.globalAlpha = (0.14 + 0.26 * Math.max(vocal.pulse, align, s?.trace ? 0.6 : 0)) * calm;
        ctx.beginPath();
        ctx.moveTo(k.cx - span / 2 + dx * 0.7, ly);
        ctx.lineTo(k.cx + span / 2 + dx * 0.7, ly);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Count-in poetic whisper fragment
  if (id === 'countin') {
    M.micro(ctx, PHANTOM_WHISPER, k.cx, rect.t + rect.h * 0.165, {
      size: 7.5, align: 'center', color: INK, alpha: 0.76, weight: 700,
    });
  }

  ctx.restore();
  return true;
}
