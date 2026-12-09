// TITLE DIRECTOR — the storyboard as data. A pure function of time: state(t) for the opening and
// syncState(t) for the touch transition. No frame counting, no randomness, no DOM: the same input
// time gives the same picture in the game, the Look Lab and the capture tool.
//
// Shot grammar (T2 RHYTHMIC CUT): hard cuts, each shot owns its camera and graphic language; the
// sculpture, palette and NP GRID identity carry across cuts. Micro-cuts inside a shot reset light
// trails and trigger audio cues.
import { DEFAULT_POST } from '../gfx/compositor.js';
import { track, sequence, merge, clamp, lerp, EASE, heartbeat } from '../gfx/timeline.js';

export const BPM = 130;
const BEAT = 60 / BPM, E8 = BEAT / 2, E16 = BEAT / 4;
export const HEART = BEAT * 2; // organism heartbeat: half-time of the brand tempo

export const OPENING_END = 3.4;
export const SYNC_END = 1.5;
/** A returning player sees the opening from RESONANCE on (shorter, same final frame). */
export const RETURN_START = 1.9;

// print region edge: tilted like a cut sheet, lower third of the frame
export const PRINT_EDGE = { angle: Math.PI / 2 + 0.12, split: -0.2 };

export const DEFAULT_STATE = Object.freeze({
  shot: 'S05', cut: 0,
  camera: { target: [0, 0.1, 0], yaw: 0, pitch: 0, dist: 12, fov: 30, roll: 0, frame: null, shiftY: 0 },
  sculpture: {
    explode: 0, spread: 0, frame: 0, open: 0.45, shatter: 0, shell: 1,
    pulse: 0, glow: 1, agitation: 0.35, coreScale: 1, membrane: 1, coreLight: 1, slit: 1,
    orbits: 1, orbitSpin: 0, orbitTilt: 0, orbitGlow: 1, orbitScale: 1,
    register: 0, panels: 1, panelExplode: 0, drift: 1,
    rotX: 0, rotY: 0, rotZ: 0, scale: 1,
  },
  light: { key: 1.6, rim: 2.4, fill: 0.25, env: 1.0 },
  post: { ...DEFAULT_POST },
  graphic: { opacity: 0, color: '#FFFFFF', grid: 0, marks: 0, slate: 0, shot: 'S05', timecode: '', state: 'NOT CONNECTED', headline: null, motif: 0 },
  ui: { phase: 'opening', reveal: 0, activator: 0 },
});

const tc = t => {
  const s = Math.max(0, t);
  return `00:0${Math.floor(s)}:${String(Math.floor((s % 1) * 24)).padStart(2, '0')}`; // seconds:frames @24
};
const beatPulse = (t, period = HEART, gain = 1) => heartbeat(t, period) * gain;

// ---------------------------------------------------------------- opening shots
const shots = [
  {
    id: 'S01', label: 'ABSENCE', start: 0, end: 0.5,
    // macro: the cracks of the closed shell, chrome edge, first pink leaking through
    sample(l, u, t) {
      const glow = track([[0, 0.0], [0.22, 0.05], [0.5, 0.75, 'expoIn']])(l);
      return {
        camera: { target: [0.42, 0.55, 0.5], yaw: track([[0, 0.62], [0.5, 0.5, 'out']])(l), pitch: -0.08, dist: track([[0, 1.85], [0.5, 1.55, 'out']])(l), fov: 24, roll: 0.05 },
        sculpture: { open: 0, glow, pulse: 0, agitation: 0.2, orbits: 0.0, panels: 0, rotY: 0.0 },
        light: { key: 0.25, rim: 1.6, fill: 0.04, env: 0.42 },
        post: { exposure: 0.95, bloom: 0.9, threshold: 0.9, halation: 0.35, grain: 0.075, vignette: 0.75, ca: 0.004, letterbox: 0.35, scatter: 0.78 },
        graphic: { opacity: 0.75, slate: 1, marks: 0, grid: 0 },
      };
    },
  },
  {
    id: 'S02a', label: 'FRACTURE', start: 0.5, end: 0.8,
    sample(l) {
      const ex = track([[0, 0.12], [0.3, 0.58, 'expoOut']])(l);
      return {
        camera: { target: [0, 0, 0], yaw: track([[0, -0.72], [0.3, -0.58, 'out']])(l), pitch: 0.2, dist: track([[0, 7.6], [0.3, 7.0, 'out']])(l), fov: 36, roll: -0.12 },
        sculpture: { explode: ex, frame: ex * 1.2, shatter: ex * 0.75, open: 1, glow: 1.3, pulse: track([[0, 1], [0.2, 0.1, 'out']])(l), panelExplode: ex * 0.6, orbits: 0.6, orbitTilt: ex, rotY: 0.2 },
        light: { key: 1.2, rim: 3.0, fill: 0.12, env: 0.9 },
        post: { exposure: 1.0, bloom: 0.75, threshold: 1.0, trail: 0.72, grain: 0.06, vignette: 0.5, ca: 0.006, letterbox: track([[0, 0.35], [0.3, 0.0, 'expoOut']])(l) },
        graphic: { opacity: 0.8, slate: 1 },
      };
    },
  },
  {
    id: 'S02b', label: 'FRACTURE', start: 0.8, end: 1.1,
    sample(l) {
      const ex = track([[0, 0.66], [0.3, 0.82, 'out']])(l);
      return {
        camera: { target: [0.2, 0.1, 0], yaw: track([[0, 0.95], [0.3, 1.1]])(l), pitch: -0.55, dist: 6.2, fov: 30, roll: 0.18 },
        sculpture: { explode: ex, frame: ex * 1.3, shatter: ex * 0.8, open: 1, glow: 1.5, pulse: track([[0, 0.9], [0.25, 0.15, 'out']])(l), panelExplode: ex * 0.7, orbits: 0.8, orbitTilt: ex * 1.2, rotY: 0.35 },
        light: { key: 1.0, rim: 3.4, fill: 0.1, env: 0.8 },
        post: { exposure: 1.0, bloom: 0.8, threshold: 1.0, trail: 0.7, grain: 0.06, vignette: 0.5, ca: 0.006 },
        graphic: { opacity: 0.8, slate: 1, marks: 0.6 },
      };
    },
  },
  {
    id: 'S03a', label: 'REGISTRATION', start: 1.1, end: 1.5,
    // flat: the whole frame becomes print; the form re-assembles in press steps
    sample(l) {
      const re = EASE.steps8(clamp(l / 0.36));
      return {
        camera: { target: [0, 0.05, 0], yaw: 0, pitch: 0, fov: 14, frame: [6.4, 7.6], roll: 0 },
        sculpture: { explode: lerp(0.82, 0.0, re), frame: lerp(0.9, 0, re), shatter: lerp(0.8, 0, re), open: 0.6, glow: 1.2, register: EASE.steps4(clamp(l / 0.32)), panels: 1, orbits: 0.0, rotY: 0, drift: 0 },
        light: { key: 2.2, rim: 2.0, fill: 0.5, env: 1.2 },
        post: { print: 1, printScale: 5.2, misregister: track([[0, 3.5], [0.4, 1.0, 'out']])(l), grain: 0.03, vignette: 0, ca: 0, bloom: 0.2, exposure: 1.15, trail: 0 },
        graphic: { opacity: 1, color: '#09090B', grid: 1, marks: 1, slate: 1, motif: EASE.steps4(clamp(l / 0.4)), headline: { text: 'NULL', reveal: EASE.steps8(clamp(l / 0.3)), y: 0.5, mode: 'fill', color: '#09090B', caption: 'NOT CONNECTED — REGISTRATION 1/2' } },
      };
    },
  },
  {
    id: 'S03b', label: 'REGISTRATION', start: 1.5, end: 1.9,
    sample(l) {
      return {
        camera: { target: [0, 0.05, 0], yaw: 0.0, pitch: 0, fov: 14, frame: [5.4, 6.4], roll: 0 },
        sculpture: { explode: 0, open: 0.6, glow: 1.4, register: track([[0, 1], [0.4, 0.55, 'inOut']])(l), panels: 1, orbits: 0, drift: 0 },
        light: { key: 2.2, rim: 2.0, fill: 0.5, env: 1.2 },
        post: { print: 1, printScale: 4.6, misregister: 1.0, grain: 0.03, vignette: 0, ca: 0, bloom: 0.2, exposure: 1.15, invert: l < E16 ? 1 : 0 },
        graphic: { opacity: 1, color: '#09090B', grid: 1, marks: 1, slate: 1, motif: 1, headline: { text: 'SYNCHRONIZE', reveal: EASE.steps8(clamp(l / 0.28)), y: 0.83, mode: 'stencil', color: '#09090B', offset: track([[0, 1], [0.3, 0, 'out']])(l), caption: 'INPUT — REGISTRATION 2/2' } },
      };
    },
  },
  {
    id: 'S04', label: 'RESONANCE', start: 1.9, end: 2.7,
    // back into depth: through the glass, the organism wakes, orbits resonate
    sample(l, u, t) {
      return {
        camera: { target: [0, 0.05, 0.05], yaw: track([[0, -0.78], [0.8, -0.52, 'inOut']])(l), pitch: track([[0, 0.12], [0.8, 0.04]])(l), dist: track([[0, 3.6], [0.8, 3.1, 'out']])(l), fov: 32, roll: -0.04 },
        sculpture: { explode: 0, open: track([[0, 0.15], [0.8, 0.6, 'out']])(l), glow: track([[0, 1.1], [0.8, 1.35]])(l), pulse: beatPulse(t), agitation: 0.42, orbits: 1, orbitSpin: l * 0.35, orbitGlow: 1.3, panels: 1, register: 0, rotY: 0.1 },
        light: { key: 1.4, rim: 2.6, fill: 0.18, env: 1.0 },
        post: { exposure: 1.02, bloom: 0.7, threshold: 1.05, halation: 0.3, grain: 0.05, vignette: 0.45, ca: 0.004, trail: 0.35 },
        graphic: { opacity: 0.7, slate: 1, marks: 0.6 },
      };
    },
  },
  {
    id: 'S05', label: 'STANDBY', start: 2.7, end: OPENING_END,
    sample(l, u, t) { return standby(t, clamp(l / 0.7)); },
  },
];

const OPENING = sequence(shots);
export const SHOTS = shots.map(s => ({ id: s.id, label: s.label, start: s.start, end: s.end }));

/** TRANSFORMING POSTER standby. `settle` 0→1 is the entrance into the final composition. */
function standby(t, settle = 1) {
  const s = EASE.out(settle);
  const sway = Math.sin(t * 0.42) * 0.07;
  return {
    camera: { target: [0, lerp(0.35, 0.12, s), 0], yaw: 0.34 + sway * 0.5, pitch: 0.05, fov: 26, frame: [lerp(5.6, 5.1, s), 11.4], roll: 0, shiftY: 0.02 },
    sculpture: {
      explode: 0, open: 0.55, pulse: beatPulse(t), glow: 1.15, agitation: 0.36,
      orbits: 1, orbitSpin: t * 0.06, orbitGlow: 1, panels: 1, register: 0, drift: 1, rotY: sway, rotX: 0.02,
    },
    light: { key: 1.6, rim: 2.4, fill: 0.22, env: 1.0 },
    post: {
      exposure: 1.0, bloom: 0.55, threshold: 1.1, halation: 0.22, grain: 0.045, vignette: 0.38, ca: 0.0025, trail: 0.15,
      printRegion: EASE.inOut(clamp(settle * 1.4)), printAngle: PRINT_EDGE.angle, printSplit: lerp(-0.62, PRINT_EDGE.split, EASE.expoOut(settle)), printScale: 4.8, printEdge: 1.0,
    },
    graphic: { opacity: 0.85, slate: 1, marks: 0.8, grid: 0.25, motif: 0, state: 'NOT CONNECTED' },
    ui: { phase: 'standby', reveal: s, activator: clamp(settle * 1.6 - 0.3) },
  };
}

/** Opening state at absolute time t (0..OPENING_END; beyond that = steady standby). */
export function openingState(t) {
  if (t >= OPENING_END) {
    const st = merge(DEFAULT_STATE, standby(t, 1));
    st.shot = 'S05'; st.cut = shots.length - 1;
    st.graphic.shot = 'S05'; st.graphic.timecode = '';
    return st;
  }
  const { shot, local, u } = OPENING.at(t);
  const st = merge(DEFAULT_STATE, shot.sample(local, u, t));
  st.shot = shot.id.slice(0, 3); st.cut = shots.indexOf(shot);
  st.graphic.shot = st.shot; st.graphic.timecode = tc(t);
  if (!st.ui || st.ui.phase !== 'standby') st.ui = { phase: 'opening', reveal: 0, activator: 0 };
  return st;
}

// ---------------------------------------------------------------- SHOT 06 — SYNCHRONIZATION
// Runs only after the player's touch. Times are on the 130 BPM grid: the sound logo is the motif S
// (F, A♭, C … B♭ left hanging — the album resolves it only in TR.13), and every note is a cut.
export const SYNC_CUES = [
  { t: 0, note: 'F', cut: 1 },
  { t: E8, note: 'Ab', cut: 2 },
  { t: E8 + E16, note: 'C', cut: 3 },
  { t: BEAT, note: 'Bb', cut: 4, sustain: true },
  { t: BEAT * 2.5, wipe: true, cut: 5 },
];

export function syncState(t, from = null, { reduced = false } = {}) {
  const base = merge(DEFAULT_STATE, standby(t + 10, 1));
  base.ui = { phase: 'sync', reveal: 1, activator: 1 };
  if (reduced) {
    // no cuts, no camera motion: the organism flares, then a calm fade to ink
    const k = clamp(t / 0.45);
    return merge(base, {
      shot: 'S06', cut: 0,
      sculpture: { glow: lerp(1.15, 2.2, k), pulse: 1 - k },
      post: { wipe: 0, flash: 0, exposure: lerp(1, 0.0, EASE.in(k)), trail: 0 },
      ui: { phase: 'sync', reveal: 1 - k, activator: 1 },
    });
  }
  const tw = BEAT * 2.5;
  let cut = 0; for (const c of SYNC_CUES) if (t >= c.t) cut = c.cut;
  const st = merge(base, { shot: 'S06', cut });
  if (t < E8) {
    // 1 — the touch lands: heartbeat at full, the shell opens completely, a small push in
    const l = t / E8;
    Object.assign(st.camera, { yaw: base.camera.yaw, dist: null, frame: [lerp(5.1, 4.2, EASE.out(l)), lerp(11.4, 9.6, EASE.out(l))] });
    Object.assign(st.sculpture, { pulse: 1 - l * 0.4, glow: 2.2, open: lerp(0.55, 1, EASE.expoOut(l)), agitation: 0.55 });
    Object.assign(st.post, { bloom: 0.95, exposure: 1.08, printSplit: lerp(PRINT_EDGE.split, -0.42, EASE.expoOut(l)) });
  } else if (t < E8 + E16) {
    // 2 — cut: macro on the core through the lifted shards
    const l = (t - E8) / E16;
    Object.assign(st.camera, { target: [0, 0.05, 0.05], yaw: -0.4, pitch: 0.18, dist: lerp(2.6, 2.3, l), fov: 30, frame: null, roll: 0.1 });
    Object.assign(st.sculpture, { pulse: 1, glow: 2.6, open: 1, shatter: 0.35 * l, agitation: 0.7 });
    Object.assign(st.post, { printRegion: 0, bloom: 1.1, trail: 0.6, letterbox: 0.3, ca: 0.008 });
  } else if (t < BEAT) {
    // 3 — registration flash: one beat-fraction as pure print
    Object.assign(st.camera, { target: [0, 0.05, 0], yaw: 0, pitch: 0, fov: 14, frame: [5.0, 6.0], roll: 0 });
    Object.assign(st.sculpture, { pulse: 1, glow: 2.4, open: 1, shatter: 0.5, register: 1 });
    Object.assign(st.post, { print: 1, printScale: 7, misregister: 4, bloom: 0.2, invert: 0 });
    Object.assign(st.graphic, { opacity: 1, color: '#09090B', marks: 1, grid: 1, motif: 0.75, headline: { text: 'SYNC', reveal: 1, y: 0.5, mode: 'stencil', color: '#09090B', caption: 'F — A♭ — C —' } });
  } else {
    // 4 — B♭ hangs: the form disassembles outward, the camera falls into the organism
    const l = clamp((t - BEAT) / (SYNC_END - BEAT));
    const e = EASE.expoOut(clamp((t - BEAT) / 0.6));
    Object.assign(st.camera, { target: [0, 0.05, 0.05], yaw: lerp(0.3, 0.05, e), pitch: lerp(0.1, 0, e), dist: lerp(6.5, 0.9, EASE.inOut(l)), fov: lerp(30, 44, l), frame: null, roll: lerp(-0.08, 0.04, l) });
    Object.assign(st.sculpture, { explode: lerp(0.1, 1.1, e), frame: lerp(0.2, 1.4, e), shatter: lerp(0.5, 1.4, e), open: 1, panelExplode: e * 1.6, glow: lerp(2.4, 4.2, l), pulse: 1 - l * 0.5, orbitTilt: e, orbitScale: lerp(1, 1.6, e), agitation: lerp(0.6, 0.9, l) });
    Object.assign(st.post, { printRegion: 0, bloom: lerp(0.9, 1.6, l), threshold: 0.9, trail: 0.8, exposure: lerp(1.05, 1.3, l), ca: 0.006, wipe: t >= tw ? EASE.expoIn(clamp((t - tw) / (SYNC_END - tw - 0.05))) : 0 });
    Object.assign(st.graphic, { opacity: 0.85, slate: 1, marks: 1, state: 'SYNCHRONIZED' });
    st.ui = { phase: 'sync', reveal: 1 - e, activator: 1 };
  }
  st.graphic.shot = 'S06'; st.graphic.timecode = tc(t);
  return st;
}

/** Cues (cuts) of the opening, used by title-audio on returning visits when audio is live. */
export const OPENING_CUES = shots.map((s, i) => ({ t: s.start, shot: s.id, cut: i }));
