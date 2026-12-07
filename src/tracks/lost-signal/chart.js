// TRACK 01 — LOST SIGNAL : chart (NORMAL)
//
// Hand-authored. Each hazard names the musical event it follows (`cue`); tests/chart.test.mjs
// checks that every cue lands on a real note of score.js, that every hazard is telegraphed
// ≥ 2 beats ahead, and that the whole chart is survivable without dashing on several screen sizes.
//
// Mapping rules used here (from the design brief):
//   kick → laser, snare/clap → glitch block, arpeggio → beam sequence, bass drop → composite,
//   piano break → low density, strong accent → space/typography event, last note → clear.

const CROSS = [0, 90], X = [45, -45], STAR = [0, 90, 45, -45], H = [0], V = [90];
const A = [[0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7]]; // clockwise anchors (drop rotation)

const ev = [];
const laser = (bar, step, x, y, angles, o = {}) => ev.push({ type: 'laser', at: [bar, step], x, y, angles, ...o });
const beam = (bar, step, x, y, angles, o = {}) => laser(bar, step, x, y, angles, { width: 6, dur: 0.25, ...o });
const block = (bar, step, x, y, size, o = {}) => ev.push({ type: 'block', at: [bar, step], x, y, size, ...o });
const text = (bar, step, t, style = 'stamp', o = {}) => ev.push({ type: 'text', at: [bar, step], text: t, style, cue: 'accent', ...o });
const space = (bar, step, mode, o = {}) => ev.push({ type: 'space', at: [bar, step], mode, cue: 'accent', ...o });
const pulse = (bar, step, strength = 0.5, o = {}) => ev.push({ type: 'pulse', at: [bar, step], strength, cue: 'none', ...o });

// ---------------------------------------------------------------- INTRO 1–8
space(1, 0, 'grid-in', { dur: 16 });
text(1, 0, 'LOST SIGNAL', 'type', { dur: 8 });
// bars 1–4: every piano melody note becomes a coordinate tick — no hazards, just listen
[[1, [0, 3, 6, 8]], [2, [0, 6, 8]], [3, [0, 3, 6, 8, 14]], [4, [0, 6, 8]]]
  .forEach(([b, steps]) => steps.forEach(s => pulse(b, s, 0.25, { cue: 'piano' })));
text(5, 0, 'LOST', 'stamp', { dur: 6 });
// motif S as three rising beams (F–Ab–C → left to right)
beam(5, 0, 0.3, 0.5, V, { cue: 'piano', warn: 3 });
beam(5, 3, 0.5, 0.5, V, { cue: 'piano', warn: 3 });
beam(5, 6, 0.7, 0.5, V, { cue: 'piano', warn: 3 });
laser(5, 8, 0.5, 0.5, H, { cue: 'piano', warn: 3 });
laser(6, 0, 0.5, 0.5, [45], { cue: 'piano', warn: 3 });
laser(6, 8, 0.5, 0.5, [-45], { cue: 'piano', warn: 3 });
text(7, 0, 'SIGNAL', 'stamp', { dur: 6 });
beam(7, 0, 0.5, 0.72, H, { cue: 'piano', warn: 3 });
beam(7, 3, 0.5, 0.5, H, { cue: 'piano', warn: 3 });
beam(7, 6, 0.5, 0.28, H, { cue: 'piano', warn: 3 });
laser(7, 8, 0.5, 0.5, V, { cue: 'piano', warn: 3 });
laser(8, 0, 0.35, 0.4, CROSS, { cue: 'piano', warn: 3, group: 'i8a' });
laser(8, 8, 0.65, 0.6, X, { cue: 'piano', warn: 3, group: 'i8b' });

// ---------------------------------------------------------------- BUILD 9–16
space(9, 0, 'grid-dense', { dur: 32 });
const ACC = [0, 3, 6, 8, 11, 14];
ACC.forEach((s, i) => beam(9, s, 0.1 + i * 0.16, 0.5, V, { cue: 'arp' }));
ACC.forEach((s, i) => beam(10, s, 0.9 - i * 0.16, 0.5, V, { cue: 'arp' }));
laser(11, 0, 0.5, 0.3, H, { cue: 'kick' }); laser(11, 8, 0.5, 0.7, H, { cue: 'kick' });
ev.push({ type: 'gate', at: [12, 0], cue: 'kick', y: 0.56, gap: 0.34, open: 0.36, warn: 3 });
ev.push({ type: 'gate', at: [12, 8], cue: 'kick', y: 0.56, gap: 0.66, open: 0.36, warn: 3 });
laser(13, 0, 0.5, 0.5, CROSS, { cue: 'kick' }); block(13, 4, 0.2, 0.2, 0.2, { cue: 'snare' });
laser(13, 8, 0.5, 0.5, X, { cue: 'kick' }); block(13, 12, 0.8, 0.8, 0.2, { cue: 'snare' });
laser(14, 0, 0.35, 0.62, CROSS, { cue: 'kick' }); block(14, 4, 0.8, 0.2, 0.2, { cue: 'snare' });
laser(14, 8, 0.65, 0.38, X, { cue: 'kick' }); block(14, 12, 0.2, 0.8, 0.2, { cue: 'snare' });
// snare roll (8ths): small blocks travel clockwise around the border, herding toward the centre
[[0.12, 0.12], [0.37, 0.1], [0.63, 0.1], [0.88, 0.12], [0.9, 0.37], [0.9, 0.63], [0.88, 0.88], [0.63, 0.9]]
  .forEach(([x, y], i) => block(15, i * 2, x, y, 0.13, { cue: 'roll' }));
// 16th roll: vertical beams converge from both edges, 32nds close top/bottom → centre stays safe
[0.04, 0.96, 0.09, 0.91, 0.14, 0.86, 0.19, 0.81, 0.24, 0.76, 0.29, 0.71].forEach((x, s) => beam(16, s, x, 0.5, V, { cue: 'roll' }));
[[12, 0.1], [12.5, 0.9], [13, 0.18], [13.5, 0.82]].forEach(([s, y]) => beam(16, s, 0.5, y, H, { cue: 'roll' }));
text(16, 14, 'SIGNAL FOUND', 'glitch', { dur: 2 });

// ---------------------------------------------------------------- DROP 17–28
// bass drop: cross through the centre + four glitch blocks; safe = the quadrants around the blocks
laser(17, 0, 0.5, 0.5, CROSS, { cue: 'impact', width: 14, dur: 0.75, group: 'drop' });
for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) block(17, 0, x, y, 0.16, { cue: 'impact', dur: 0.75, group: 'drop' });
space(17, 0, 'shatter'); text(17, 0, 'LOST SIGNAL', 'split', { dur: 4 });
for (let b = 17; b <= 24; b++) {
  const i = (b - 17) % 4, a0 = A[i], a1 = A[(i + 1) % 4], a2 = A[(i + 2) % 4];
  if (b !== 17) laser(b, 0, a0[0], a0[1], CROSS, { cue: 'kick', width: 12 });
  pulse(b, 4, 0.6, { cue: 'snare' }); pulse(b, 6, 0.4, { cue: 'kick' });
  if (b === 24) { // tom fill: blocks fall along the diagonal, high tom → low tom
    [[8, 0.15], [10, 0.3], [12, 0.45], [13, 0.55], [14, 0.7], [15, 0.85]].forEach(([s, p]) => block(24, s, p, p, 0.12, { cue: 'tom' }));
    continue;
  }
  laser(b, 10, a2[0], a2[1], X, { cue: 'kick' });
  if (b === 20) [12, 13, 14, 15].forEach((s, k) => block(20, s, 0.2 + k * 0.2, 0.5, 0.1, { cue: 'stutter' }));
  else block(b, 12, a1[0], a1[1], 0.18, { cue: 'snare' });
}
// hook B: the lead climbs → arp-accent beams climb (bars 25, 27) / fall (26)
for (const [b, dir] of [[25, -1], [26, 1], [27, -1]]) {
  ACC.forEach((s, k) => beam(b, s, 0.5, dir < 0 ? 0.9 - k * 0.14 : 0.2 + k * 0.14, H, { cue: 'arp' }));
  laser(b, 0, b % 2 ? 0.25 : 0.75, 0.5, V, { cue: 'kick' });
}
text(25, 0, 'CARRIER ↑', 'scroll', { dur: 8 });
// strongest accent of the drop: F6 (sus4) → E6 (major third) on the dominant
laser(28, 0, 0.5, 0.5, CROSS, { cue: 'kick', width: 12 });
laser(28, 8, 0.5, 0.5, X, { cue: 'piano', width: 12 });
space(28, 8, 'rotate45'); text(28, 8, 'SIGNAL', 'huge', { dur: 2 });
for (const [x, y] of [[0.18, 0.18], [0.82, 0.18], [0.82, 0.82], [0.18, 0.82]]) block(28, 12, x, y, 0.18, { cue: 'stutter', group: 'd28s' });

// ---------------------------------------------------------------- BREAKDOWN 29–36 (density drop)
space(29, 0, 'drift', { dur: 24 }); text(29, 0, 'NO CARRIER', 'fade', { dur: 8 });
// Sustained piano notes open alternating passages across the two halves.
for (const [bar, step, x, gap] of [[29, 8, 0.22, 0.62], [30, 8, 0.78, 0.38],
  [31, 0, 0.22, 0.32], [32, 0, 0.78, 0.68]]) {
  ev.push({ type: 'gate', at: [bar, step], cue: 'piano', axis: 'y', x, gap, open: 0.29,
    depth: 0.51, warn: 4, dur: 0.65 });
}
text(31, 0, 'RETRYING', 'fade', { dur: 8 });
text(33, 0, 'ECHO', 'fade', { dur: 8 });
[0.25, 0.5, 0.75].forEach((x, k) => beam(33, [0, 3, 6][k], x, 0.5, V, { cue: 'piano', warn: 3 }));
laser(34, 0, 0.5, 0.35, H, { cue: 'piano', warn: 3 });
laser(34, 8, 0.5, 0.65, H, { cue: 'piano', warn: 3 });
text(35, 0, 'RECONNECT', 'type', { dur: 8 });
laser(35, 0, 0.5, 0.5, CROSS, { cue: 'kick' }); block(35, 4, 0.2, 0.8, 0.16, { cue: 'roll' });
laser(35, 8, 0.5, 0.5, X, { cue: 'kick' }); block(35, 12, 0.8, 0.2, 0.16, { cue: 'roll' });
[0.04, 0.96, 0.09, 0.91, 0.14, 0.86, 0.19, 0.81, 0.24, 0.76, 0.29, 0.71].forEach((y, s) => beam(36, s, 0.5, y, H, { cue: 'roll' }));
[[12, 0.08], [12.5, 0.92], [13, 0.18], [13.5, 0.82]].forEach(([s, x]) => beam(36, s, x, 0.5, V, { cue: 'roll' }));
space(36, 14, 'snap');

// ---------------------------------------------------------------- FINAL DROP 37–44
laser(37, 0, 0.5, 0.5, STAR, { cue: 'impact', width: 12, dur: 0.75, group: 'final' });
space(37, 0, 'shatter'); text(37, 0, 'LOST SIGNAL', 'split', { dur: 4 });
for (let b = 37; b <= 40; b++) {
  const i = (b - 37) % 4, a0 = A[i], a1 = A[(i + 1) % 4], a2 = A[(i + 2) % 4], a3 = A[(i + 3) % 4];
  if (b !== 37) laser(b, 0, a0[0], a0[1], CROSS, { cue: 'kick', width: 12 });
  block(b, 4, a3[0], a3[1], 0.14, { cue: 'snare' });
  laser(b, 6, a1[0], a1[1], V, { cue: 'kick' });
  laser(b, 10, a2[0], a2[1], X, { cue: 'kick' });
  if (b === 40) [12, 13, 14, 15].forEach((s, k) => block(40, s, 0.2 + k * 0.2, 0.2, 0.1, { cue: 'stutter' }));
  else block(b, 12, a1[0], a1[1], 0.18, { cue: 'snare' });
}
// climax: the 3-step poly arpeggio becomes beams that run against the bar line
[2, 5, 8, 11, 14].forEach((s, k) => beam(41, s, 0.15 + k * 0.175, 0.5, V, { cue: 'arp' }));
laser(41, 0, 0.5, 0.5, H, { cue: 'kick' });
[1, 4, 7, 10, 13].forEach((s, k) => beam(42, s, 0.85 - k * 0.175, 0.5, V, { cue: 'arp' }));
laser(42, 0, 0.5, 0.3, H, { cue: 'kick' });
laser(43, 0, 0.5, 0.5, X, { cue: 'kick' });
laser(43, 6, 0.5, 0.5, STAR, { cue: 'piano', width: 12, group: 'peak' }); // C7 — highest note of the song
space(43, 6, 'invert-grid'); text(43, 6, 'NULL//PULSE', 'huge', { dur: 3 });
laser(44, 0, 0.3, 0.3, CROSS, { cue: 'kick' });
laser(44, 6, 0.7, 0.5, V, { cue: 'kick' });
[8, 9, 10, 11].forEach((s, k) => block(44, s, 0.12, 0.2 + k * 0.2, 0.11, { cue: 'tom' }));
[12, 13, 14].forEach((s, k) => block(44, s, 0.5 + k * 0.15, 0.85, 0.11 + k * 0.02, { cue: 'stutter' }));

// ---------------------------------------------------------------- OUTRO 45–48
laser(45, 0, 0.5, 0.5, STAR, { cue: 'impact', warn: 3, dur: 1, width: 10, group: 'outro' });
space(45, 0, 'collapse', { dur: 16 });
// the motif loses one note per bar — so do the beams
[0.3, 0.5, 0.7].forEach((x, k) => beam(46, [0, 3, 6][k], x, 0.5, V, { cue: 'piano', warn: 3 }));
[0.4, 0.6].forEach((x, k) => beam(47, [0, 3][k], x, 0.5, V, { cue: 'piano', warn: 3 }));
ev.push({ type: 'clear', at: [48, 0], cue: 'last-note' });
text(48, 0, 'SIGNAL LOST // STAGE CLEAR', 'type', { dur: 8 });
space(48, 0, 'void');

export const LOST_SIGNAL_CHART = Object.freeze(ev.map(e => Object.freeze(e)));
