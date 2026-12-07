// TRACK 03 — AFTERLIGHT : independent HARD (Lv.08) and EXPERT (Lv.11) charts.
//
// Each chart is authored independently with its own spatial geometry and echo rhythm:
//   HARD   (Lv.08, minWarn 2.0 beats = 0.82 s): 2-repeat AFTERIMAGE HAZARDs, moving light-band
//          blocks, chord-tracking sliding gates, 6 PHASE BREAKs, calm peak density.
//   EXPERT (Lv.11, minWarn 1.5 beats = 0.62 s): 3-repeat AFTERIMAGE HAZARDs creating memory
//          corridors, dual-axis HORIZON BEAMs, break-ghost orbs, rotating rings, 8 PHASE BREAKs.
//
// Both charts leave bar 48 beat 4 (48.12–49.0) completely clear and end all hazards by 64.0.

const H = [0], V = [90], CROSS = [0, 90], X = [45, -45], DIAG_A = [35], DIAG_B = [-35];

function makeBuilder() {
  const ev = [];
  return {
    ev,
    laser: (bar, step, x, y, angles, o = {}) => ev.push({ type: 'laser', at: [bar, step], x, y, angles, dur: 0.45, width: 10, ...o }),
    beam:  (bar, step, x, y, angles, o = {}) => ev.push({ type: 'laser', at: [bar, step], x, y, angles, width: 7, dur: 0.3, ...o }),
    block: (bar, step, x, y, size, o = {}) => ev.push({ type: 'block', at: [bar, step], x, y, size, dur: 0.5, ...o }),
    ring:  (bar, step, x, y, o = {}) => ev.push({ type: 'ring', at: [bar, step], x, y, r0: 0.2, half: 48, width: 7, dur: 1.05, ...o }),
    gate:  (bar, step, o = {}) => ev.push({ type: 'gate', at: [bar, step], dur: 0.8, open: 0.4, depth: 0.18, ...o }),
    orb:   (bar, step, x, y, o = {}) => ev.push({ type: 'orb', at: [bar, step], x, y, dur: 1.35, radius: 8, r0: 0.36, r1: 0.15, ...o }),
    text:  (bar, step, t, style = 'stamp', o = {}) => ev.push({ type: 'text', at: [bar, step], text: t, style, cue: 'accent', ...o }),
    space: (bar, step, mode, o = {}) => ev.push({ type: 'space', at: [bar, step], mode, cue: 'accent', ...o }),
    pulse: (bar, step, strength = 0.45, o = {}) => ev.push({ type: 'pulse', at: [bar, step], strength, cue: 'none', ...o }),
    clear: (bar, step) => ev.push({ type: 'clear', at: [bar, step], cue: 'last-note' }),
  };
}

// ========================================================================= HARD (Lv.08)
function buildHard() {
  const { ev, laser, beam, block, ring, gate, orb, text, space, pulse, clear } = makeBuilder();
  const W = 2.0;

  // DAWN (1–8)
  space(1, 0, 'void', { dur: 16 });
  text(1, 0, 'AFTERLIGHT', 'type', { dur: 8 });
  [[1, 0], [2, 0], [4, 0]].forEach(([b, s]) => pulse(b, s, 0.25, { cue: 'piano' }));
  text(4, 0, 'DAWN', 'fade', { dur: 6 });
  beam(5, 0, 0.28, 0.5, V, { cue: 'piano', warn: 2.5 });
  beam(6, 0, 0.72, 0.5, V, { cue: 'piano', warn: 2.5 });
  beam(7, 8, 0.5, 0.32, H, { cue: 'piano', warn: 2.5 });
  beam(8, 8, 0.5, 0.68, H, { cue: 'piano', warn: 2.5 });

  // GLOW (9–16): angled light bands + 2-repeat bell afterimage intro
  space(9, 0, 'drift', { dur: 32 });
  text(9, 0, 'GLOW', 'stamp', { dur: 5 });
  laser(9, 0, 0.5, 0.28, H, { cue: 'kick', warn: 2.25, dur: 1.0, slide: { dx: 0, dy: 0.22 } });
  block(10, 8, 0.26, 0.26, 0.16, { cue: 'snare', warn: 2.25, move: { dx: 0.08, dy: 0.06 } });
  laser(11, 0, 0.5, 0.72, H, { cue: 'kick', warn: 2.25, dur: 1.0, slide: { dx: 0, dy: -0.22 } });
  beam(12, 3, 0.74, 0.5, V, { cue: 'bell', warn: 2.25, echo: { count: 2, beats: 1.5, decay: 0.9, dx: -0.14, dy: 0 } });
  ring(13, 4, 0.32, 0.34, { cue: 'snare', warn: 2.25, gap: 45 });
  ring(14, 12, 0.68, 0.66, { cue: 'snare', warn: 2.25, gap: 225 });
  laser(15, 0, 0.22, 0.5, V, { cue: 'kick', warn: 2.25, dur: 0.9, slide: { dx: 0.2, dy: 0 } });
  block(16, 13, 0.78, 0.22, 0.14, { cue: 'tom', warn: 2.25 });
  block(16, 15, 0.22, 0.78, 0.14, { cue: 'tom', warn: 2.25 });

  // LIGHT A (17–32): 3 PHASE BREAKs (19, 23, 27), 2-repeat bell afterimages, moving snare light-bands
  space(17, 0, 'grid-in', { dur: 32 });
  text(17, 0, 'LIGHT', 'huge', { dur: 4 });
  laser(17, 0, 0.5, 0.5, X, { cue: 'impact', warn: 2.5, dur: 0.65, width: 12, group: 'hLightA' });
  block(17, 0, 0.22, 0.78, 0.15, { cue: 'impact', warn: 2.5, dur: 0.65, group: 'hLightA' });
  block(17, 0, 0.78, 0.22, 0.15, { cue: 'impact', warn: 2.5, dur: 0.65, group: 'hLightA' });

  for (let b = 18; b <= 32; b++) {
    if (b === 19 || b === 23 || b === 27) {
      laser(b, 0, 0.5, b === 23 ? 0.62 : 0.38, H, { cue: 'kick', warn: 2.25, dur: 0.5, width: 11, phase: true });
      continue;
    }
    if (b % 2 === 0) {
      const side = b % 4 === 0 ? 0.18 : 0.82;
      laser(b, 0, side, 0.5, V, {
        cue: 'kick', warn: 2.25, dur: 0.95, width: 9,
        slide: { dx: side < 0.5 ? 0.2 : -0.2, dy: 0 },
      });
      if (b !== 24 && b !== 32) {
        block(b, 4, side < 0.5 ? 0.76 : 0.24, 0.28, 0.16, { cue: 'snare', warn: W, move: { dx: 0, dy: 0.08 } });
      }
    } else {
      const top = b % 4 === 1;
      beam(b, 3, 0.5, top ? 0.22 : 0.78, H, {
        cue: 'bell', warn: 2.25, width: 8,
        echo: { count: 2, beats: 1.5, decay: 0.88, dx: 0, dy: top ? 0.14 : -0.14 },
      });
      ring(b, 12, top ? 0.74 : 0.26, top ? 0.72 : 0.28, { cue: 'snare', warn: 2.25, gap: top ? 225 : 45 });
    }
    if (b >= 25 && b % 2 === 0 && b < 32) {
      orb(b, 7, 0.5, 0.5, { cue: 'snare', warn: 2.25, angle: b * 55, turn: 85 });
    }
    if (b === 24 || b === 32) {
      block(b, 13, 0.76, 0.26, 0.13, { cue: 'tom', warn: W });
      block(b, 15, 0.24, 0.74, 0.13, { cue: 'tom', warn: W });
    }
  }
  text(25, 0, 'RADIANT', 'stamp', { dur: 4 });

  // AFTERIMAGE (33–40): sliding harmony gates + 2-repeat mirrored bell afterimages
  space(33, 0, 'drift', { dur: 32 });
  text(33, 0, 'AFTERIMAGE', 'fade', { dur: 6 });
  laser(33, 0, 0.5, 0.78, H, { cue: 'impact', warn: 2.5, dur: 0.65, width: 10, group: 'hAfter' });
  for (const [b, g0, g1] of [[34, 0.32, 0.62], [36, 0.68, 0.38], [38, 0.34, 0.64], [40, 0.64, 0.36]]) {
    gate(b, 0, { cue: 'piano', axis: 'y', x: b % 4 === 0 ? 0.34 : 0.66, gap: g0, gapEnd: g1, open: 0.42, warn: 2.75, dur: 0.95 });
  }
  for (const [b, y, dy] of [[35, 0.22, 0.15], [37, 0.78, -0.15], [39, 0.24, 0.15]]) {
    beam(b, 3, 0.5, y, H, { cue: 'bell', warn: 2.25, echo: { count: 2, beats: 1.5, decay: 0.88, dx: 0, dy } });
  }

  // ASCENT (41–48): diagonal refraction shafts + converging rings, bar 48.12 completely clear!
  space(41, 0, 'grid-in', { dur: 30 });
  text(41, 0, 'ASCENT', 'stamp', { dur: 5 });
  for (let b = 41; b <= 47; b++) {
    if (b % 2 === 1) {
      laser(b, 0, 0.5, 0.5, b % 4 === 1 ? DIAG_A : DIAG_B, { cue: 'kick', warn: 2.25, dur: 0.75, sweep: b % 4 === 1 ? 18 : -18 });
    } else {
      laser(b, 0, 0.5, 0.76, H, { cue: 'kick', warn: 2.25, dur: 0.9, slide: { dx: 0, dy: -0.22 } });
    }
    beam(b, 8, b % 2 ? 0.78 : 0.22, 0.5, V, { cue: 'arp', warn: W });
  }
  beam(48, 0, 0.22, 0.5, V, { cue: 'roll', warn: W, dur: 0.3 });
  beam(48, 4, 0.78, 0.5, V, { cue: 'roll', warn: W, dur: 0.3 });
  beam(48, 8, 0.5, 0.82, H, { cue: 'roll', warn: W, dur: 0.3 }); // ends < 48.12
  text(48, 12, 'BREATH', 'fade', { dur: 1 });

  // LIGHT B (49–60): 3 PHASE BREAKs (51, 55, 59 → 6 total), 2-repeat echoes, sliding horizon beams & orbs
  space(49, 0, 'rotate45', { dur: 32 });
  text(49, 0, 'AFTERLIGHT', 'huge', { dur: 4 });
  laser(49, 0, 0.5, 0.5, CROSS, { cue: 'impact', warn: 2.5, dur: 0.65, width: 12, group: 'hLightB' });
  block(49, 0, 0.22, 0.22, 0.14, { cue: 'impact', warn: 2.5, dur: 0.65, group: 'hLightB' });
  block(49, 0, 0.78, 0.78, 0.14, { cue: 'impact', warn: 2.5, dur: 0.65, group: 'hLightB' });

  for (let b = 50; b <= 60; b++) {
    if (b === 51 || b === 55 || b === 59) {
      laser(b, 0, 0.5, b === 55 ? 0.6 : 0.4, H, { cue: 'kick', warn: 2.25, dur: 0.5, width: 11, phase: true });
      continue;
    }
    if (b === 57) {
      space(57, 0, 'grid-dense', { dur: 16 });
      text(57, 0, 'SUMMER', 'huge', { dur: 4 });
      laser(57, 0, 0.5, 0.5, X, { cue: 'impact', warn: 2.5, dur: 0.65, width: 12, group: 'hGold' });
      continue;
    }
    if (b % 2 === 0) {
      const up = b % 4 === 0;
      laser(b, 0, 0.5, up ? 0.8 : 0.2, H, {
        cue: 'kick', warn: 2.25, dur: 0.95, width: 9, slide: { dx: 0, dy: up ? -0.24 : 0.24 },
      });
      if (b < 60) orb(b, 9, 0.5, 0.5, { cue: 'snare', warn: 2.25, angle: up ? 140 : 320, turn: 90 });
    } else {
      const left = b % 4 === 1;
      beam(b, 3, left ? 0.2 : 0.8, 0.5, V, {
        cue: 'bell', warn: 2.25, width: 8,
        echo: { count: 2, beats: 1.5, decay: 0.88, dx: left ? 0.15 : -0.15, dy: 0 },
      });
      block(b, 12, left ? 0.78 : 0.22, 0.7, 0.16, { cue: 'snare', warn: W });
    }
    if (b === 56 || b === 60) {
      block(b, 13, 0.22, 0.24, 0.13, { cue: 'tom', warn: W });
      block(b, 15, 0.78, 0.76, 0.13, { cue: 'tom', warn: W });
    }
  }

  // FADE (61–64)
  space(61, 0, 'collapse', { dur: 16 });
  text(61, 0, 'FADE', 'fade', { dur: 6 });
  laser(61, 0, 0.5, 0.78, H, { cue: 'impact', warn: 2.5, dur: 0.55, width: 10, group: 'hFade' });
  beam(62, 8, 0.28, 0.5, V, { cue: 'piano', warn: 2.5, dur: 0.35 });
  clear(64, 0);
  text(64, 0, 'BEAUTIFUL SIGNALS REMAIN', 'type', { dur: 8 });
  space(64, 0, 'void');

  return Object.freeze(ev.map(e => Object.freeze(e)));
}

// ========================================================================= EXPERT (Lv.11)
function buildExpert() {
  const { ev, laser, beam, block, ring, gate, orb, text, space, pulse, clear } = makeBuilder();
  const W = 1.5;

  // DAWN (1–8)
  space(1, 0, 'void', { dur: 16 });
  text(1, 0, 'AFTERLIGHT', 'type', { dur: 8 });
  [[1, 0], [3, 8], [4, 0]].forEach(([b, s]) => pulse(b, s, 0.25, { cue: 'piano' }));
  text(4, 0, 'DAWN', 'fade', { dur: 6 });
  beam(5, 0, 0.5, 0.26, H, { cue: 'piano', warn: 2.0 });
  beam(5, 8, 0.26, 0.5, V, { cue: 'piano', warn: 2.0 });
  beam(6, 0, 0.5, 0.74, H, { cue: 'piano', warn: 2.0 });
  beam(6, 8, 0.74, 0.5, V, { cue: 'piano', warn: 2.0 });
  beam(8, 0, 0.5, 0.5, DIAG_A, { cue: 'piano', warn: 2.0 });

  // GLOW (9–16): 3-repeat bell echo corridor introduction + sliding beams
  space(9, 0, 'drift', { dur: 32 });
  text(9, 0, 'GLOW', 'stamp', { dur: 5 });
  laser(9, 0, 0.82, 0.5, V, { cue: 'kick', warn: 2.0, dur: 0.9, slide: { dx: -0.22, dy: 0 } });
  beam(10, 3, 0.2, 0.5, V, { cue: 'bell', warn: 2.0, echo: { count: 3, beats: 1.25, decay: 0.9, dx: 0.14, dy: 0 } });
  laser(11, 0, 0.18, 0.5, V, { cue: 'kick', warn: 2.0, dur: 0.9, slide: { dx: 0.22, dy: 0 } });
  ring(12, 8, 0.5, 0.5, { cue: 'snare', warn: 2.0, gap: 90, r0: 0.22 });
  block(13, 4, 0.26, 0.72, 0.15, { cue: 'snare', warn: 1.75, move: { dx: 0.1, dy: -0.06 } });
  laser(14, 0, 0.5, 0.78, H, { cue: 'kick', warn: 2.0, dur: 0.9, slide: { dx: 0, dy: -0.22 } });
  orb(15, 7, 0.5, 0.5, { cue: 'snare', warn: 2.0, angle: 60, turn: 110 });
  block(16, 13, 0.24, 0.24, 0.13, { cue: 'tom', warn: 1.75 });
  block(16, 15, 0.76, 0.76, 0.13, { cue: 'tom', warn: 1.75 });

  // LIGHT A (17–32): 4 PHASE BREAKs (18, 22, 26, 30), 3-repeat bell echoes, ghost-snare orbs, diagonal blocks
  space(17, 0, 'grid-in', { dur: 32 });
  text(17, 0, 'LIGHT', 'huge', { dur: 4 });
  laser(17, 0, 0.5, 0.5, CROSS, { cue: 'impact', warn: 2.25, dur: 0.6, width: 12, group: 'eLightA' });
  block(17, 0, 0.8, 0.22, 0.14, { cue: 'impact', warn: 2.25, dur: 0.6, group: 'eLightA' });
  block(17, 0, 0.2, 0.78, 0.14, { cue: 'impact', warn: 2.25, dur: 0.6, group: 'eLightA' });

  for (let b = 18; b <= 32; b++) {
    if (b === 18 || b === 22 || b === 26 || b === 30) {
      laser(b, 0, 0.5, b % 8 === 2 ? 0.36 : 0.64, H, { cue: 'kick', warn: 2.0, dur: 0.48, width: 11, phase: true });
      continue;
    }
    if (b % 2 === 1) {
      // 3-repeat AFTERIMAGE HAZARD on bell canon
      const top = b % 4 === 1;
      beam(b, 3, 0.5, top ? 0.18 : 0.82, H, {
        cue: 'bell', warn: 1.75, width: 8,
        echo: { count: 3, beats: 1.25, decay: 0.88, dx: 0, dy: top ? 0.13 : -0.13 },
      });
      if (b < 32) {
        block(b, 12, top ? 0.24 : 0.76, 0.5, 0.14, { cue: 'snare', warn: 1.75, move: { dx: top ? 0.08 : -0.08, dy: 0 } });
      }
    } else {
      const fromRight = b % 4 === 0;
      laser(b, 0, fromRight ? 0.84 : 0.16, 0.5, V, {
        cue: 'kick', warn: 2.0, dur: 0.9, width: 9,
        slide: { dx: fromRight ? -0.22 : 0.22, dy: 0 },
      });
      ring(b, 4, fromRight ? 0.32 : 0.68, 0.42, { cue: 'snare', warn: 2.0, gap: fromRight ? 0 : 180, r0: 0.18 });
      if (b < 32) orb(b, 9, 0.5, 0.5, { cue: 'snare', warn: 2.0, angle: b * 47, turn: 100 });
    }
    if (b >= 25 && b % 2 === 1 && b < 32) {
      beam(b, 12, b % 4 === 1 ? 0.22 : 0.78, 0.5, V, { cue: 'arp', warn: W, width: 6 });
    }
    if (b === 24 || b === 32) {
      block(b, 13, 0.2, 0.76, 0.13, { cue: 'tom', warn: 1.75 });
      block(b, 15, 0.8, 0.24, 0.13, { cue: 'tom', warn: 1.75 });
    }
  }
  text(25, 0, 'RADIANT', 'stamp', { dur: 4 });

  // AFTERIMAGE (33–40): mirrored 3-repeat bell corridors + tighter sliding gates
  space(33, 0, 'drift', { dur: 32 });
  text(33, 0, 'AFTERIMAGE', 'fade', { dur: 6 });
  laser(33, 0, 0.5, 0.5, DIAG_B, { cue: 'impact', warn: 2.25, dur: 0.6, width: 10, group: 'eAfter' });
  for (const [b, g0, g1] of [[34, 0.66, 0.34], [36, 0.34, 0.66], [38, 0.64, 0.36], [40, 0.36, 0.64]]) {
    gate(b, 0, { cue: 'piano', axis: 'x', y: b % 4 === 0 ? 0.66 : 0.34, gap: g0, gapEnd: g1, open: 0.38, warn: 2.25, dur: 0.9 });
  }
  for (const [b, x, dx] of [[35, 0.82, -0.14], [37, 0.18, 0.14], [39, 0.8, -0.14]]) {
    beam(b, 3, x, 0.5, V, { cue: 'bell', warn: 1.75, echo: { count: 3, beats: 1.25, decay: 0.88, dx, dy: 0 } });
  }

  // ASCENT (41–48): alternating diagonal horizon sweeps + arp beams; bar 48 beat 4 totally clear!
  space(41, 0, 'grid-in', { dur: 30 });
  text(41, 0, 'ASCENT', 'stamp', { dur: 5 });
  for (let b = 41; b <= 47; b++) {
    if (b % 2 === 1) {
      laser(b, 0, 0.5, 0.22, H, { cue: 'kick', warn: 2.0, dur: 0.9, slide: { dx: 0, dy: 0.22 } });
    } else {
      ring(b, 0, 0.5, 0.5, { cue: 'kick', warn: 2.0, r0: 0.22, half: 46, gap: b % 4 === 0 ? 270 : 90, dur: 0.95 });
    }
    beam(b, 6, b % 2 ? 0.24 : 0.76, 0.5, V, { cue: 'arp', warn: W, width: 6 });
    beam(b, 12, 0.5, b % 2 ? 0.78 : 0.22, H, { cue: 'arp', warn: W, width: 6 });
  }
  beam(48, 0, 0.18, 0.5, V, { cue: 'roll', warn: W, dur: 0.28 });
  beam(48, 4, 0.82, 0.5, V, { cue: 'roll', warn: W, dur: 0.28 });
  beam(48, 8, 0.5, 0.2, H, { cue: 'roll', warn: W, dur: 0.28 }); // ends < 48.12!
  text(48, 12, 'BREATH', 'fade', { dur: 1 });

  // LIGHT B (49–60): 4 PHASE BREAKs (50, 52, 56, 59 → 8 total), 3-repeat memory echoes, orbs & sliding horizon beams
  space(49, 0, 'rotate45', { dur: 32 });
  text(49, 0, 'AFTERLIGHT', 'huge', { dur: 4 });
  laser(49, 0, 0.5, 0.5, X, { cue: 'impact', warn: 2.25, dur: 0.6, width: 12, group: 'eLightB' });
  block(49, 0, 0.2, 0.24, 0.14, { cue: 'impact', warn: 2.25, dur: 0.6, group: 'eLightB' });
  block(49, 0, 0.8, 0.76, 0.14, { cue: 'impact', warn: 2.25, dur: 0.6, group: 'eLightB' });

  for (let b = 50; b <= 60; b++) {
    if (b === 50 || b === 52 || b === 56 || b === 59) {
      laser(b, 0, 0.5, b % 4 === 0 ? 0.62 : 0.38, H, { cue: 'kick', warn: 2.0, dur: 0.48, width: 11, phase: true });
      continue;
    }
    if (b === 57) {
      space(57, 0, 'grid-dense', { dur: 16 });
      text(57, 0, 'SUMMER', 'huge', { dur: 4 });
      laser(57, 0, 0.5, 0.5, CROSS, { cue: 'impact', warn: 2.25, dur: 0.6, width: 12, group: 'eGold' });
      continue;
    }
    if (b % 2 === 1) {
      const left = b % 4 === 1;
      beam(b, 3, left ? 0.18 : 0.82, 0.5, V, {
        cue: 'bell', warn: 1.75, width: 8,
        echo: { count: 3, beats: 1.25, decay: 0.88, dx: left ? 0.14 : -0.14, dy: 0 },
      });
      orb(b, 7, 0.5, 0.5, { cue: 'snare', warn: 2.0, angle: left ? 45 : 225, turn: 105 });
    } else {
      const up = b % 4 === 0;
      laser(b, 0, 0.5, up ? 0.82 : 0.18, H, {
        cue: 'kick', warn: 2.0, dur: 0.9, width: 9, slide: { dx: 0, dy: up ? -0.24 : 0.24 },
      });
      ring(b, 4, up ? 0.72 : 0.28, 0.5, { cue: 'snare', warn: 2.0, gap: up ? 180 : 0, r0: 0.18 });
      if (b < 60) block(b, 12, up ? 0.24 : 0.76, up ? 0.28 : 0.72, 0.14, { cue: 'snare', warn: 1.75 });
    }
    if (b === 60) {
      block(60, 13, 0.24, 0.76, 0.13, { cue: 'tom', warn: 1.75 });
      block(60, 15, 0.76, 0.24, 0.13, { cue: 'tom', warn: 1.75 });
    }
  }

  // FADE (61–64)
  space(61, 0, 'collapse', { dur: 16 });
  text(61, 0, 'FADE', 'fade', { dur: 6 });
  laser(61, 0, 0.5, 0.5, DIAG_A, { cue: 'impact', warn: 2.25, dur: 0.55, width: 10, group: 'eFade' });
  beam(62, 0, 0.26, 0.5, V, { cue: 'piano', warn: 2.0, dur: 0.35 });
  beam(63, 0, 0.74, 0.5, V, { cue: 'piano', warn: 2.0, dur: 0.35 });
  clear(64, 0);
  text(64, 0, 'BEAUTIFUL SIGNALS REMAIN', 'type', { dur: 8 });
  space(64, 0, 'void');

  return Object.freeze(ev.map(e => Object.freeze(e)));
}

export const HARD = buildHard();
export const EXPERT = buildExpert();
