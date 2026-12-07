// TRACK 03 — AFTERLIGHT : chart (NORMAL, Lv.05)
//
// Hand-authored. Every hazard names the musical event it follows (`cue`) and is validated against
// src/tracks/afterlight/score.js (checkSync, checkTelegraphs >= 2.5 beats = 1.03 s, reachability
// without dashing on 5 phone arenas, escape on 11 fields × 2 speeds).
//
// Mapping ("RADIANT NOSTALGIA — 빛이 남긴 자리를 다시 밟는다"):
//   kick  → PHASE BREAK beams (4 total) & gently gliding HORIZON BEAMs (`slide`)
//   bell  → AFTERIMAGE HAZARDs (`echo: { count: 1 }`) returning 1.5 beats later
//   snare → warm diagonal light-band blocks framing the melody
//   pad/piano → wide slow harmony gates in AFTERIMAGE (bars 33–40)
//   arp   → delicate vertical & horizontal light shafts in ASCENT & LIGHT B
//   bar 48 beat 4 (48.12–49.0) → completely empty (suspended breath)
//   bar 64 beat 1 (64.0, unresolved E♭5) → clear (nothing lethal after)

const H = [0], V = [90], CROSS = [0, 90], X = [45, -45];
const ev = [];

const laser = (bar, step, x, y, angles, o = {}) => ev.push({ type: 'laser', at: [bar, step], x, y, angles, warn: 2.5, dur: 0.45, width: 10, ...o });
const beam  = (bar, step, x, y, angles, o = {}) => laser(bar, step, x, y, angles, { width: 7, dur: 0.32, ...o });
const block = (bar, step, x, y, size, o = {}) => ev.push({ type: 'block', at: [bar, step], x, y, size, warn: 2.5, dur: 0.5, ...o });
const ring  = (bar, step, x, y, o = {}) => ev.push({ type: 'ring', at: [bar, step], x, y, warn: 2.5, r0: 0.2, half: 52, width: 7, dur: 1.1, ...o });
const gate  = (bar, step, o = {}) => ev.push({ type: 'gate', at: [bar, step], warn: 3, dur: 0.75, open: 0.44, depth: 0.24, ...o });
const orb   = (bar, step, x, y, o = {}) => ev.push({ type: 'orb', at: [bar, step], x, y, warn: 2.5, dur: 1.4, radius: 8, r0: 0.34, r1: 0.16, ...o });
const text  = (bar, step, t, style = 'stamp', o = {}) => ev.push({ type: 'text', at: [bar, step], text: t, style, cue: 'accent', ...o });
const space = (bar, step, mode, o = {}) => ev.push({ type: 'space', at: [bar, step], mode, cue: 'accent', ...o });
const pulse = (bar, step, strength = 0.45, o = {}) => ev.push({ type: 'pulse', at: [bar, step], strength, cue: 'none', ...o });

// ---------------------------------------------------------------- DAWN (1–8)
// Bars 1–4 are pure listening: D5 over Dm7 awakens into B♭maj9 at bar 4.
space(1, 0, 'void', { dur: 16 });
text(1, 0, 'AFTERLIGHT', 'type', { dur: 8 });
[[1, 0], [2, 0], [3, 8], [4, 0]].forEach(([b, s]) => pulse(b, s, 0.25, { cue: 'piano' }));
text(4, 0, 'DAWN', 'fade', { dur: 6 });

// Bars 5–8: augmented major S (B♭–D–F–E♭) — sparse gentle horizon rays
beam(5, 0, 0.5, 0.76, H, { cue: 'piano', warn: 3 });
beam(6, 0, 0.5, 0.24, H, { cue: 'piano', warn: 3 });
beam(7, 8, 0.22, 0.5, V, { cue: 'piano', warn: 3 });
beam(8, 0, 0.78, 0.5, V, { cue: 'piano', warn: 3 });

// ---------------------------------------------------------------- GLOW (9–16)
space(9, 0, 'drift', { dur: 32 });
text(9, 0, 'GLOW', 'stamp', { dur: 5 });
// Soft rising & falling HORIZON BEAMs on kicks + light blocks on snares
laser(9, 0, 0.5, 0.78, H, { cue: 'kick', warn: 2.75, dur: 1.0, slide: { dx: 0, dy: -0.18 } });
block(10, 8, 0.78, 0.28, 0.16, { cue: 'snare', warn: 2.75 });
laser(11, 0, 0.5, 0.22, H, { cue: 'kick', warn: 2.75, dur: 1.0, slide: { dx: 0, dy: 0.18 } });
block(12, 8, 0.22, 0.72, 0.16, { cue: 'snare', warn: 2.75 });
// Bars 13–15: breakbeat & first arp shafts + gentle bell afterimage introduction (1 repeat)
beam(13, 3, 0.26, 0.5, V, { cue: 'bell', warn: 2.75, echo: { count: 1, beats: 2, decay: 0.9, dx: 0.16, dy: 0 } });
block(14, 4, 0.76, 0.34, 0.15, { cue: 'snare', warn: 2.5 });
laser(15, 0, 0.5, 0.76, H, { cue: 'kick', warn: 2.75, dur: 0.9, slide: { dx: 0, dy: -0.16 } });
block(15, 12, 0.24, 0.66, 0.15, { cue: 'snare', warn: 2.5 });
[[16, 13, 0.2], [16, 15, 0.8]].forEach(([b, s, x]) => block(b, s, x, 0.22, 0.13, { cue: 'tom', warn: 2.5 }));

// ---------------------------------------------------------------- LIGHT A (17–32)
space(17, 0, 'grid-in', { dur: 32 });
text(17, 0, 'LIGHT', 'huge', { dur: 4 });
// Drop impact (kept clean and fair)
laser(17, 0, 0.5, 0.5, CROSS, { cue: 'impact', warn: 2.75, dur: 0.65, width: 12, group: 'lightA' });
block(17, 0, 0.18, 0.18, 0.14, { cue: 'impact', warn: 2.75, dur: 0.65, group: 'lightA' });
block(17, 0, 0.82, 0.82, 0.14, { cue: 'impact', warn: 2.75, dur: 0.65, group: 'lightA' });

for (let b = 18; b <= 32; b++) {
  const idx = b - 17;
  // PHASE BREAK static horizontal kick beams at bars 21 & 29 (NORMAL = 2 in LIGHT A)
  if (b === 21 || b === 29) {
    laser(b, 0, 0.5, b === 21 ? 0.44 : 0.56, H, { cue: 'kick', warn: 2.75, dur: 0.5, width: 11, phase: true });
    continue;
  }
  // Alternating HORIZON BEAMs on kicks
  if (b % 2 === 0) {
    const fromTop = (idx >> 1) % 2 === 0;
    laser(b, 0, 0.5, fromTop ? 0.2 : 0.8, H, {
      cue: 'kick', warn: 2.75, dur: 1.0, width: 9,
      slide: { dx: 0, dy: fromTop ? 0.2 : -0.2 },
    });
  } else {
    // Odd bars: bell AFTERIMAGE HAZARD (1 repeat on NORMAL, returning 1.5 beats later)
    const left = b % 4 === 3;
    beam(b, 3, left ? 0.24 : 0.76, 0.5, V, {
      cue: 'bell', warn: 2.5, width: 8,
      echo: { count: 1, beats: 1.5, decay: 0.9, dx: left ? 0.14 : -0.14, dy: 0 },
    });
  }
  // Snare diagonal light-band blocks on beat 2 or beat 4 (sparse & readable)
  if (b !== 24 && b !== 32) {
    const cornerX = b % 2 === 0 ? 0.78 : 0.22;
    const cornerY = b % 4 < 2 ? 0.26 : 0.74;
    block(b, b % 2 === 0 ? 12 : 4, cornerX, cornerY, 0.16, { cue: 'snare', warn: 2.5, dur: 0.48 });
  }
  // Bars 25–32: subtle arp sparkles
  if (b >= 25 && b % 2 === 1 && b < 32) {
    beam(b, 8, 0.5, b % 4 === 1 ? 0.22 : 0.78, H, { cue: 'arp', warn: 2.5, width: 6 });
  }
  if (b === 24 || b === 32) {
    block(b, 13, 0.22, 0.24, 0.13, { cue: 'tom', warn: 2.5 });
    block(b, 15, 0.78, 0.76, 0.13, { cue: 'tom', warn: 2.5 });
  }
}
text(25, 0, 'RADIANT', 'stamp', { dur: 4 });

// ---------------------------------------------------------------- AFTERIMAGE (33–40)
space(33, 0, 'drift', { dur: 32 });
text(33, 0, 'AFTERIMAGE', 'fade', { dur: 6 });
laser(33, 0, 0.5, 0.2, H, { cue: 'impact', warn: 2.75, dur: 0.65, width: 10, group: 'afterimage' });
// Slow chord-following harmony gates + mirrored 1-repeat bell afterimages
for (const [b, gap] of [[34, 0.62], [36, 0.38], [38, 0.6], [40, 0.42]]) {
  gate(b, 0, { cue: 'piano', axis: 'x', y: b % 4 === 0 ? 0.34 : 0.66, gap, open: 0.46, depth: 0.18, warn: 3, dur: 0.85 });
}
for (const [b, x, dx] of [[35, 0.76, -0.14], [37, 0.24, 0.14], [39, 0.74, -0.14]]) {
  beam(b, 3, x, 0.5, V, { cue: 'bell', warn: 2.5, width: 7, echo: { count: 1, beats: 1.75, decay: 0.9, dx, dy: 0 } });
}

// ---------------------------------------------------------------- ASCENT (41–48)
space(41, 0, 'grid-in', { dur: 30 });
text(41, 0, 'ASCENT', 'stamp', { dur: 5 });
for (let b = 41; b <= 47; b++) {
  const u = (b - 41) / 6;
  // Rising HORIZON BEAMs echoing the ascending horizon line
  if (b % 2 === 1) {
    laser(b, 0, 0.5, +(0.8 - u * 0.26).toFixed(3), H, {
      cue: 'kick', warn: 2.5, dur: 0.85, width: 8, slide: { dx: 0, dy: -0.14 },
    });
  } else {
    ring(b, 0, 0.5, 0.5, { cue: 'kick', warn: 2.5, r0: 0.24, half: 54, gap: b % 4 === 0 ? 180 : 0, dur: 1.0 });
  }
  beam(b, 8, b % 2 ? 0.2 : 0.8, 0.5, V, { cue: 'arp', warn: 2.5, width: 6 });
}
// Bar 48 beats 1–3 build cleanly and END before 48.12 (bar 48 beat 4 is total silence!)
beam(48, 0, 0.16, 0.5, V, { cue: 'roll', warn: 2.5, dur: 0.35 });
beam(48, 4, 0.84, 0.5, V, { cue: 'roll', warn: 2.5, dur: 0.35 });
beam(48, 8, 0.5, 0.18, H, { cue: 'roll', warn: 2.5, dur: 0.35 }); // ends at 48.94 < 48.12!
text(48, 12, 'BREATH', 'fade', { dur: 1 });

// ---------------------------------------------------------------- LIGHT B (49–60)
space(49, 0, 'rotate45', { dur: 32 });
text(49, 0, 'AFTERLIGHT', 'huge', { dur: 4 });
laser(49, 0, 0.5, 0.5, X, { cue: 'impact', warn: 2.75, dur: 0.7, width: 12, group: 'lightB' });
block(49, 0, 0.2, 0.8, 0.14, { cue: 'impact', warn: 2.75, dur: 0.7, group: 'lightB' });
block(49, 0, 0.8, 0.2, 0.14, { cue: 'impact', warn: 2.75, dur: 0.7, group: 'lightB' });

for (let b = 50; b <= 60; b++) {
  // PHASE BREAK beams at bars 53 & 58 (total 4 PHASE BREAKs on NORMAL)
  if (b === 53 || b === 58) {
    laser(b, 0, 0.5, b === 53 ? 0.42 : 0.58, H, { cue: 'kick', warn: 2.75, dur: 0.5, width: 11, phase: true });
    continue;
  }
  if (b === 57) {
    // Golden apotheosis lift impact
    space(57, 0, 'grid-dense', { dur: 16 });
    text(57, 0, 'SUMMER', 'huge', { dur: 4 });
    laser(57, 0, 0.5, 0.5, CROSS, { cue: 'impact', warn: 2.75, dur: 0.65, width: 12, group: 'goldPeak' });
    continue;
  }
  if (b % 2 === 0) {
    const up = b % 4 === 0;
    laser(b, 0, 0.5, up ? 0.78 : 0.22, H, {
      cue: 'kick', warn: 2.75, dur: 0.95, width: 9, slide: { dx: 0, dy: up ? -0.2 : 0.2 },
    });
    if (b < 60) orb(b, 7, 0.5, 0.5, { cue: 'snare', warn: 2.5, angle: up ? 30 : 210, turn: 75, dur: 1.2 });
  } else {
    const left = b % 4 === 1;
    beam(b, 3, left ? 0.22 : 0.78, 0.5, V, {
      cue: 'bell', warn: 2.5, width: 8,
      echo: { count: 1, beats: 1.5, decay: 0.9, dx: left ? 0.14 : -0.14, dy: 0 },
    });
    block(b, 12, left ? 0.78 : 0.22, 0.3, 0.16, { cue: 'snare', warn: 2.5 });
  }
  if (b === 56 || b === 60) {
    block(b, 13, 0.22, 0.76, 0.13, { cue: 'tom', warn: 2.5 });
    block(b, 15, 0.78, 0.24, 0.13, { cue: 'tom', warn: 2.5 });
  }
}

// ---------------------------------------------------------------- FADE (61–64)
space(61, 0, 'collapse', { dur: 16 });
text(61, 0, 'FADE', 'fade', { dur: 6 });
laser(61, 0, 0.5, 0.22, H, { cue: 'impact', warn: 2.75, dur: 0.6, width: 10, group: 'fadeOut' });
beam(62, 0, 0.5, 0.78, H, { cue: 'piano', warn: 3, dur: 0.4 });
ev.push({ type: 'clear', at: [64, 0], cue: 'last-note' });
text(64, 0, 'BEAUTIFUL SIGNALS REMAIN', 'type', { dur: 8 });
space(64, 0, 'void');

export const AFTERLIGHT_CHART = Object.freeze(ev.map(e => Object.freeze(e)));
