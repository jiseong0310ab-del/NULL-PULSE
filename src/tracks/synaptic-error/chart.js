// TRACK 02 — SYNAPTIC ERROR : chart (NORMAL, Lv5)
//
// Hand-authored. Every hazard names the musical event it follows (`cue`) and is checked against
// score.js (tests/synaptic-error-chart.test.mjs): on the note, telegraphed ≥ 2 beats, survivable
// without dashing and escapable after its telegraph on five phone fields.
//
// Mapping (NEURAL OVERLOAD):
//   kick  → crossing beams through a mesh node (the node the two-step rotates to)
//   snare → a ring contracts into a node; its gap turns side on every hit (direction change)
//   arp   → beam runs: synapses firing one after another across the mesh
//   roll  → blocks herd the player toward the centre, then beams converge (pre-drop gap)
//   SWITCH (halftime) → slow, large blocks and one wide ring per bar
//   BREAK (piano)     → sustained notes open gates; almost nothing else
//   last note → clear

const CROSS = [0, 90], X = [45, -45], STAR = [0, 90, 45, -45], H = [0], V = [90];
// Mesh nodes the two-step rotates through (clockwise), and the ring nodes between them
const A = [[0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7]];
const RN = [[0.5, 0.22], [0.78, 0.5], [0.5, 0.78], [0.22, 0.5]];

const ev = [];
const laser = (bar, step, x, y, angles, o = {}) => ev.push({ type: 'laser', at: [bar, step], x, y, angles, ...o });
const beam = (bar, step, x, y, angles, o = {}) => laser(bar, step, x, y, angles, { width: 6, dur: 0.25, ...o });
const block = (bar, step, x, y, size, o = {}) => ev.push({ type: 'block', at: [bar, step], x, y, size, ...o });
const ring = (bar, step, x, y, o = {}) => ev.push({ type: 'ring', at: [bar, step], x, y, cue: 'snare', r0: 0.16, half: 50, width: 6, dur: 1, ...o });
const gate = (bar, step, o) => ev.push({ type: 'gate', at: [bar, step], ...o });
const text = (bar, step, t, style = 'stamp', o = {}) => ev.push({ type: 'text', at: [bar, step], text: t, style, cue: 'accent', ...o });
const space = (bar, step, mode, o = {}) => ev.push({ type: 'space', at: [bar, step], mode, cue: 'accent', ...o });
const pulse = (bar, step, strength = 0.5, o = {}) => ev.push({ type: 'pulse', at: [bar, step], strength, cue: 'none', ...o });
const pitchY = midi => 0.5 - (midi - 80) * 0.025;   // C#5 = 73 … C#6 = 85 → lower … higher

// ---------------------------------------------------------------- INTRO 1–8
space(1, 0, 'grid-in', { dur: 16 });
text(1, 0, 'SYNAPTIC ERROR', 'type', { dur: 8 });
// bars 1–4: the piano states S; each note lights a node (no hazards — listen)
[[1, [0, 3, 6, 8]], [2, [0, 6, 8]], [3, [0, 3, 6, 8, 14]], [4, [0, 6, 8]]]
  .forEach(([b, steps]) => steps.forEach(s => pulse(b, s, 0.25, { cue: 'piano' })));
text(5, 0, 'SYNAPSE', 'stamp', { dur: 6 });
// bars 5–8: the compressed burst arrives — vertical beams step across with the melody
[[5, 0, 0.22], [5, 4, 0.4], [5, 8, 0.6], [5, 12, 0.78]].forEach(([b, s, x]) => beam(b, s, x, 0.5, V, { cue: 'piano', warn: 3 }));
// bar 6–7: horizontal beams at the height of the note (C#6 high … C#5 low)
[[6, 0, 85], [6, 8, 80], [7, 0, 81], [7, 8, 76]].forEach(([b, s, m]) => beam(b, s, 0.5, pitchY(m), H, { cue: 'piano', warn: 3 }));
text(7, 0, 'ERROR', 'stamp', { dur: 6 });
laser(8, 0, 0.35, 0.4, CROSS, { cue: 'piano', warn: 3, group: 'i8a' });
laser(8, 8, 0.65, 0.6, X, { cue: 'piano', warn: 3, group: 'i8b' });

// ---------------------------------------------------------------- BUILD 9–16
space(9, 0, 'grid-dense', { dur: 32 });
const ACC = [0, 3, 6, 8, 11, 14];
ACC.forEach((s, i) => beam(9, s, 0.1 + i * 0.16, 0.5, V, { cue: 'arp' }));
ACC.forEach((s, i) => beam(10, s, 0.5, 0.12 + i * 0.152, H, { cue: 'arp' }));
for (const b of [11, 12]) {
  laser(b, 0, 0.5, b === 11 ? 0.3 : 0.7, H, { cue: 'kick' });
  ring(b, 4, ...RN[b === 11 ? 1 : 3], { gap: b === 11 ? 180 : 0 });
  laser(b, 10, b === 11 ? 0.3 : 0.7, 0.5, V, { cue: 'kick' });
  ring(b, 12, ...RN[b === 11 ? 2 : 0], { gap: b === 11 ? 270 : 90 });
}
laser(13, 0, 0.5, 0.5, CROSS, { cue: 'kick' }); ring(13, 4, 0.22, 0.22, { gap: 45 });
laser(13, 10, 0.5, 0.5, X, { cue: 'kick' }); ring(13, 12, 0.78, 0.78, { gap: 225 });
laser(14, 0, 0.35, 0.62, CROSS, { cue: 'kick' }); ring(14, 4, 0.78, 0.22, { gap: 135 });
laser(14, 10, 0.65, 0.38, X, { cue: 'kick' }); ring(14, 12, 0.22, 0.78, { gap: 315 });
// snare roll (8ths): blocks travel clockwise around the border, herding toward the centre
[[0.12, 0.12], [0.37, 0.1], [0.63, 0.1], [0.88, 0.12], [0.9, 0.37], [0.9, 0.63], [0.88, 0.88], [0.63, 0.9]]
  .forEach(([x, y], i) => block(15, i * 2, x, y, 0.13, { cue: 'roll' }));
// 16th roll: beams converge from both edges, 32nds close top/bottom → the centre stays safe
[0.04, 0.96, 0.09, 0.91, 0.14, 0.86, 0.19, 0.81, 0.24, 0.76, 0.29, 0.71].forEach((x, s) => beam(16, s, x, 0.5, V, { cue: 'roll' }));
[[12, 0.1], [12.5, 0.9], [13, 0.18], [13.5, 0.82]].forEach(([s, y]) => beam(16, s, 0.5, y, H, { cue: 'roll' }));
text(16, 12, 'OVERLOAD', 'glitch', { dur: 1 });

// ---------------------------------------------------------------- DROP A 17–32 / DROP B 49–64
function drop(from, { dense }) {
  const impact = from === 17 ? 'dropA' : 'dropB';
  laser(from, 0, 0.5, 0.5, dense ? STAR : CROSS, { cue: 'impact', width: 14, dur: 0.75, group: impact });
  for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) block(from, 0, x, y, 0.15, { cue: 'impact', dur: 0.75, group: impact });
  space(from, 0, 'shatter'); text(from, 0, 'SYNAPTIC ERROR', 'split', { dur: 4 });
  for (let b = from; b < from + 16; b++) {
    const i = (b - from) % 4, a0 = A[i], a2 = A[(i + 2) % 4], half = b - from >= 8;
    const fill = (b - from) % 8 === 7;
    const arpRun = (dense || half) && (b - from) % 4 === 2 && !fill;
    if (b !== from) laser(b, 0, a0[0], a0[1], CROSS, { cue: 'kick', width: 12 });
    // snare on 2: the ring closes on the next node; its gap faces where the next kick is not
    const rn = RN[(i + 1) % 4];
    ring(b, 4, rn[0], rn[1], { gap: (i * 90 + 180) % 360, r0: 0.15 });
    pulse(b, 7, 0.3, { cue: 'snare' });
    if (arpRun) {
      // synapses fire in a line across the mesh on the 3+3+2 accents of the arp
      const dir = (b >> 1) % 2 ? 1 : -1;
      [8, 11, 14].forEach((s, k) => beam(b, s, 0.5 + dir * (k - 1) * 0.28, 0.5, V, { cue: 'arp' }));
      continue;
    }
    if (fill) { // tom fill: blocks fall along the diagonal, high tom → low tom
      laser(b, 10, a2[0], a2[1], X, { cue: 'kick' });
      [[12, 0.2], [13, 0.4], [14, 0.6], [15, 0.8]].forEach(([s, p]) => block(b, s, p, p, 0.11, { cue: 'tom' }));
      continue;
    }
    laser(b, 10, a2[0], a2[1], X, { cue: 'kick' });
    if (dense && b % 2 === 0) ring(b, 12, ...RN[(i + 3) % 4], { gap: (i * 90) % 360, r0: 0.13 });
    else block(b, 12, ...A[(i + 1) % 4], 0.16, { cue: 'snare' });
  }
}
drop(17, { dense: false });
space(25, 0, 'rotate45'); text(25, 0, 'NEURAL', 'huge', { dur: 2 });

// ---------------------------------------------------------------- SWITCH 33–40 (halftime)
// Same tempo, drums at half speed: one slow heavy block on the kick, one wide ring on the snare.
laser(33, 0, 0.5, 0.5, CROSS, { cue: 'impact', width: 16, dur: 1, group: 'switch' });
space(33, 0, 'invert-grid'); text(33, 0, 'HALFTIME', 'huge', { dur: 3 });
for (let b = 33; b <= 40; b++) {
  const left = b % 2 === 1;
  if (b !== 33) block(b, 0, left ? 0.27 : 0.73, b % 4 < 2 ? 0.3 : 0.7, 0.3, { cue: 'kick', dur: 1.25, warn: 2.5 });
  ring(b, 8, 0.5, 0.5, { r0: 0.34, half: 55, gap: left ? 180 : 0, dur: 1.75, width: 8, warn: 2.5 });
  laser(b, 11, left ? 0.82 : 0.18, 0.5, V, { cue: 'kick', width: 8, dur: 0.5 });
}

// ---------------------------------------------------------------- BREAK 41–48 (piano)
space(41, 0, 'drift', { dur: 16 }); text(41, 0, 'AFTERIMAGE', 'fade', { dur: 8 });
// the augmented motif: each long note opens a passage on the other half of the field
for (const [bar, step, x, gap] of [[41, 8, 0.22, 0.62], [42, 0, 0.78, 0.38], [42, 8, 0.22, 0.34], [43, 0, 0.78, 0.66], [44, 0, 0.22, 0.4]]) {
  gate(bar, step, { cue: 'piano', axis: 'y', x, gap, open: 0.3, depth: 0.5, warn: 4, dur: 0.65 });
}
text(45, 0, 'RECONNECT', 'type', { dur: 8 });
[0, 4, 8, 12].forEach((s, k) => beam(45, s, 0.2 + k * 0.2, 0.5, V, { cue: 'arp', warn: 3 }));
[0, 4, 8, 12].forEach((s, k) => beam(46, s, 0.5, 0.2 + k * 0.2, H, { cue: 'arp', warn: 3 }));
[[0.12, 0.12], [0.37, 0.1], [0.63, 0.1], [0.88, 0.12], [0.9, 0.37], [0.9, 0.63], [0.88, 0.88], [0.63, 0.9]]
  .forEach(([x, y], i) => block(47, i * 2, x, y, 0.13, { cue: 'roll' }));
[0.04, 0.96, 0.09, 0.91, 0.14, 0.86, 0.19, 0.81, 0.24, 0.76, 0.29, 0.71].forEach((y, s) => beam(48, s, 0.5, y, H, { cue: 'roll' }));
text(48, 12, '+1', 'glitch', { dur: 1 });

drop(49, { dense: true });
space(57, 0, 'rotate45'); text(57, 0, 'OVERLOAD', 'huge', { dur: 2 });

// ---------------------------------------------------------------- OUTRO 65–68
laser(65, 0, 0.5, 0.5, STAR, { cue: 'impact', warn: 3, dur: 1, width: 10, group: 'outro' });
space(65, 0, 'collapse', { dur: 12 }); text(65, 0, 'SIGNAL OVERLOAD', 'type', { dur: 6 });
// the tape stops (bar 66): silence. Then S alone, in D minor — the beams follow it once more.
[[0, 0.3], [3, 0.5], [6, 0.7]].forEach(([s, x]) => beam(67, s, x, 0.5, V, { cue: 'piano', warn: 3 }));
ev.push({ type: 'clear', at: [68, 0], cue: 'last-note' });
text(68, 0, 'SYNAPSE RESTORED // STAGE CLEAR', 'type', { dur: 8 });
space(68, 0, 'void');

export const SYNAPTIC_ERROR_CHART = Object.freeze(ev.map(e => Object.freeze(e)));
