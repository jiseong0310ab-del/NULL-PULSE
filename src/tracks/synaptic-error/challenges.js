// TRACK 02 — SYNAPTIC ERROR : HARD (Lv8) and EXPERT (Lv11) attack charts.
//
// Independent patterns, not NORMAL with more objects. Both share NORMAL's space/text/pulse
// events (the presentation follows the song, not the difficulty).
//
// HARD    the two-step becomes lanes: kick beams stand where the kick lands, snare rings close on
//         the centre with the gap switching side, sweeps on the halftime kick, sliding gates in
//         the BREAK. Tom fills drop tiles along the diagonal.
// EXPERT  overload: rotating orbs on the snare, apertures on the kick, rings with narrow gaps,
//         16th arp beams that run against the bar line, moving blocks in the halftime switch.
import { SYNAPTIC_ERROR_CHART } from './chart.js';

const visual = SYNAPTIC_ERROR_CHART.filter(e => ['space', 'pulse', 'clear', 'text'].includes(e.type));
const attack = (at, cue, type, shape) => ({ at, cue, type, ...shape });
const beam = (at, cue, x, y, angles, extra = {}) => attack(at, cue, 'laser', { x, y, angles, width: 10, ...extra });
const gate = (at, cue, y, gap, gapEnd, extra = {}) => attack(at, cue, 'gate', { y, gap, gapEnd, open: 0.35, ...extra });
const tile = (at, cue, x, y, extra = {}) => attack(at, cue, 'block', { x, y, size: 0.16, ...extra });
const ring = (at, cue, x, y, gap, extra = {}) => attack(at, cue, 'ring', { x, y, gap, r0: 0.2, half: 42, width: 6, dur: 1, ...extra });
const orbit = (at, cue, angle, turn, extra = {}) => attack(at, cue, 'orb', { angle, turn, ...extra });
const DROP_A = [17, 32], DROP_B = [49, 64];
const range = ([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const isFill = b => [24, 32, 56, 64].includes(b);

// =============================================================== HARD
const hard = [
  // INTRO: the burst slides a gate across, the answer phrase sweeps back
  gate([5, 0], 'piano', 0.5, 0.25, 0.7, { warn: 3, dur: 2 }),
  beam([6, 0], 'piano', 0.5, 0.3, [0], { warn: 3 }),
  beam([6, 8], 'piano', 0.5, 0.62, [0], { warn: 3 }),
  gate([7, 0], 'piano', 0.5, 0.72, 0.3, { warn: 3, dur: 2 }),
  beam([8, 0], 'piano', 0.42, 0.5, [90], { warn: 3, sweep: 25, dur: 1.5 }),
  beam([8, 8], 'piano', 0.58, 0.5, [0], { warn: 3, sweep: -25, dur: 1.5 }),
  // BUILD
  beam([11, 0], 'kick', 0.5, 0.48, [20], { sweep: 30, dur: 2 }),
  beam([12, 0], 'kick', 0.5, 0.52, [-20], { sweep: -35, dur: 2 }),
  // drops open with a rotating cross
  beam([17, 0], 'impact', 0.5, 0.5, [0, 90], { sweep: 30, dur: 1.25 }),
  beam([49, 0], 'impact', 0.5, 0.5, [0, 90], { sweep: -40, dur: 1.25, width: 14 }),
  orbit([49, 0], 'impact', 45, 80, { dur: 1.25, r1: 0.3 }),
  orbit([49, 0], 'impact', 225, 80, { dur: 1.25, r1: 0.3 }),
  // SWITCH opens with a slow wide cross
  beam([33, 0], 'impact', 0.5, 0.5, [45, -45], { width: 16, sweep: 20, dur: 1.5 }),
  // OUTRO
  beam([65, 0], 'impact', 0.5, 0.5, [0, 90, 45, -45], { width: 12, sweep: 22, dur: 1, warn: 3 }),
  beam([67, 0], 'piano', 0.35, 0.5, [90], { warn: 3 }),
  beam([67, 6], 'piano', 0.65, 0.5, [90], { warn: 3 }),
];
// BUILD arps 9–10: read the gate, then the accent beams cross the open side
for (const [bar, side] of [[9, 0.33], [10, 0.67]]) {
  hard.push(gate([bar, 0], 'arp', 0.48, side, 1 - side, { dur: 2 }),
    beam([bar, 8], 'arp', side, 0.3, [0], { dur: 0.35 }),
    beam([bar, 14], 'arp', 1 - side, 0.7, [90], { dur: 0.35 }));
}
// BUILD 13–14: kick rows + snare rings closing on the centre, gap switching side
for (const bar of [13, 14]) {
  const dir = bar % 2 ? 1 : -1;
  hard.push(beam([bar, 0], 'kick', 0.5, 0.3, [dir * 15]), beam([bar, 10], 'kick', 0.5, 0.7, [-dir * 15]));
  hard.push(ring([bar, 4], 'snare', 0.5, 0.5, dir > 0 ? 0 : 180, { r0: 0.22 }), ring([bar, 12], 'snare', 0.5, 0.5, dir > 0 ? 180 : 0, { r0: 0.22 }));
}
// rolls 15–16, 47–48: a tile grid fills in on the roll
for (const bar of [15, 16, 47, 48]) {
  const steps = bar === 15 || bar === 47 ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 2, 4, 6, 8, 10];
  for (const [i, step] of steps.entries()) hard.push(tile([bar, step], 'roll', 0.18 + (i % 4) * 0.21, i < 4 ? 0.35 : 0.65, { size: 0.17 }));
}
// DROPS: kick lanes, centre rings on the snare with the gap switching side every hit
for (const bar of [...range(DROP_A), ...range(DROP_B)]) {
  const b0 = bar >= 49 ? 49 : 17, i = bar - b0, dir = i % 2 ? -1 : 1, dense = bar >= 49 || i >= 8;
  const x = dir > 0 ? 0.33 : 0.67;
  if (bar !== b0) hard.push(beam([bar, 0], 'kick', x, 0.5, [90], { width: 18, dur: 0.5 }));
  hard.push(ring([bar, 4], 'snare', 0.5, 0.5, dir > 0 ? 0 : 180, { r0: 0.2, half: 44 }));
  hard.push(beam([bar, 10], 'kick', 1 - x, 0.5, [dir * 35], { dur: 0.45 }));
  if (isFill(bar)) {
    [[12, 0.2], [13, 0.4], [14, 0.6], [15, 0.8]].forEach(([s, p]) => hard.push(tile([bar, s], 'tom', p, dir > 0 ? p : 1 - p, { size: 0.13 })));
  } else if (dense && i % 4 === 2) {
    [0, 3, 6, 8, 11, 14].forEach((s, k) => hard.push(beam([bar, s], 'arp', 0.5, 0.18 + k * 0.128, [0], { width: 6, dur: 0.3 })));
  } else {
    hard.push(tile([bar, 12], 'snare', x, dir > 0 ? 0.25 : 0.75, { size: 0.18 }));
  }
}
// SWITCH 33–40 (halftime): heavy sliding blocks on the kick, wide ring on the snare, sweep on 11
for (const bar of range([33, 40])) {
  const left = bar % 2 === 1;
  if (bar !== 33) hard.push(tile([bar, 0], 'kick', left ? 0.25 : 0.75, 0.5, { size: 0.26, dur: 1.25, warn: 2.5, move: { dx: left ? 0.04 : -0.04, dy: 0 } }));
  hard.push(ring([bar, 8], 'snare', 0.5, 0.5, left ? 180 : 0, { r0: 0.36, half: 48, dur: 1.75, width: 8, warn: 2.5 }));
  hard.push(beam([bar, 11], 'kick', 0.5, 0.5, [left ? 60 : -60], { sweep: left ? -25 : 25, dur: 0.9 }));
}
// BREAK 41–46: the augmented S slides gates; arps return as beams
for (const [bar, step, gap, end] of [[41, 8, 0.3, 0.6], [42, 0, 0.7, 0.4], [42, 8, 0.3, 0.55], [43, 0, 0.65, 0.35], [44, 0, 0.35, 0.65]]) {
  hard.push(gate([bar, step], 'piano', 0.5, gap, end, { warn: 4, dur: 1.5, open: 0.32 }));
}
for (const bar of [45, 46]) [0, 4, 8, 12].forEach((s, k) => hard.push(beam([bar, s], 'arp', bar === 45 ? 0.2 + k * 0.2 : 0.8 - k * 0.2, 0.5, [90], { warn: 3, dur: 0.35 })));

// =============================================================== EXPERT
const expert = [
  gate([5, 0], 'piano', 0.5, 0.3, 0.68, { warn: 3, open: 0.29, dur: 2 }),
  gate([7, 0], 'piano', 0.5, 0.7, 0.32, { warn: 3, open: 0.29, dur: 2 }),
  beam([6, 0], 'piano', 0.5, 0.5, [0], { warn: 3, sweep: 30, dur: 1.2 }),
  beam([8, 0], 'piano', 0.46, 0.5, [45, -45], { warn: 2.5, sweep: 30, dur: 1.3 }),
  // impacts end before the snare ring on 2 lands, so the two never have to be escaped together
  beam([17, 0], 'impact', 0.5, 0.5, [0, 90], { sweep: -34, width: 20, dur: 0.95, warn: 2.5 }),
  gate([17, 0], 'impact', 0.72, 0.7, 0.38, { dur: 0.95, warn: 2.5 }),
  attack([33, 0], 'impact', 'ring', { x: 0.5, y: 0.5, r0: 0.43, gap: 90, half: 48, warn: 3, dur: 3, width: 8 }),
  attack([41, 0], 'impact', 'ring', { x: 0.5, y: 0.5, r0: 0.4, gap: 270, half: 55, warn: 3, dur: 2.5, width: 7 }),
  beam([49, 0], 'impact', 0.5, 0.5, [45, -45], { width: 18, sweep: 20, warn: 3, dur: 0.95 }),
  attack([49, 0], 'impact', 'ring', { x: 0.5, y: 0.5, r0: 0.3, gap: 0, half: 55, warn: 3, dur: 1.5, width: 7 }),
  beam([57, 0], 'impact', 0.5, 0.5, [0, 90, 45, -45], { width: 14, dur: 0.75 }),
  beam([65, 0], 'impact', 0.5, 0.5, [45, -45], { width: 14, sweep: -20, dur: 1, warn: 3 }),
  gate([67, 0], 'piano', 0.55, 0.5, 0.36, { warn: 3, dur: 1.5, open: 0.3 }),
];
// arps: 3+3+2 accents become beams that run diagonally against the bar line
for (const bar of [9, 10, 13, 14, 27, 31, 51, 55, 59, 63]) {
  const dir = bar % 2 ? 1 : -1;
  for (const [index, step] of [0, 3, 6, 8, 11, 14].entries()) {
    if (isFill(bar) && step >= 12) continue;
    expert.push(beam([bar, step], 'arp', 0.5 + dir * (index - 2.5) * 0.145, 0.5 - dir * (index - 2.5) * 0.09,
      [index % 2 ? 0 : 90], { warn: 1.5, dur: 0.3 }));
  }
}
// BUILD 11–12: kick sweeps; snare rings at the corners, gap toward the centre
for (const bar of [11, 12]) {
  const dir = bar % 2 ? 1 : -1;
  expert.push(beam([bar, 0], 'kick', 0.5, 0.5, [dir * 25], { sweep: dir * 32, dur: 0.95 }));
  expert.push(ring([bar, 4], 'snare', dir > 0 ? 0.25 : 0.75, 0.3, dir > 0 ? 45 : 135, { r0: 0.18, half: 36 }));
  expert.push(ring([bar, 12], 'snare', dir > 0 ? 0.75 : 0.25, 0.7, dir > 0 ? 225 : 315, { r0: 0.18, half: 36 }));
  expert.push(beam([bar, 10], 'kick', 0.5, 0.5, [90 - dir * 25], { dur: 0.5 }));
}
// rolls: 8-tile grids with long holds — the free cell moves
for (const bar of [15, 16, 47, 48]) {
  const steps = bar === 15 || bar === 47 ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 2, 4, 6, 8, 10, 11];
  for (const [i, step] of steps.entries()) {
    expert.push(tile([bar, step], 'roll', 0.19 + (i % 4) * 0.205, i < 4 ? 0.37 : 0.63, { size: 0.19, warn: 2, dur: 1.2, group: `grid-${bar}-${step}` }));
  }
}
// DROPS: apertures on the kick, narrow rings on the snare, orbit spirals on the ghost-heavy bars
const apertures = [[19, 0.78, 0.26], [21, 0.22, 0.74], [23, 0.78, 0.7], [26, 0.22, 0.3], [29, 0.78, 0.62], [51, 0.22, 0.26], [53, 0.78, 0.74], [58, 0.22, 0.7], [61, 0.78, 0.3]];
const hasNextAperture = bar => apertures.some(([next]) => next === bar + 1);
for (const bar of [...range(DROP_A), ...range(DROP_B)]) {
  const b0 = bar >= 49 ? 49 : 17, i = bar - b0, dir = i % 2 ? -1 : 1, top = bar >= 49;
  if (bar !== b0) expert.push(beam([bar, 0], 'kick', 0.5 + dir * 0.15, 0.46, [0, 90], { width: 24, dur: 0.6 }));
  // the snare ring closes on the upper node opposite the kick, gap toward the centre line
  expert.push(ring([bar, 4], 'snare', 0.5 - dir * 0.22, 0.3, dir > 0 ? 0 : 180, { r0: 0.2, half: 36, dur: 0.9 }));
  const phase = top || i >= 8;
  expert.push(beam([bar, 10], 'kick', 0.5, 0.5 - dir * 0.18, [dir * 27], { width: phase ? 30 : 22, dur: 0.6, phase }));
  if (isFill(bar)) {
    [12, 13, 14, 15].forEach((s, k) => expert.push(tile([bar, s], 'tom', 0.15 + k / 3 * 0.7, 0.15 + k / 3 * 0.7,
      { size: 0.19, dur: hasNextAperture(bar) ? Math.min(0.9, (16 - s) / 4 - 0.03) : 0.9 })));
  } else if ((top ? [50, 52, 53, 54, 57, 58, 60, 61, 62] : [18, 20, 21, 22, 26, 28, 29, 30]).includes(bar)) {
    const short = hasNextAperture(bar);
    for (const angle of [30, 150, 270]) expert.push(orbit([bar, 12], 'snare', angle, (short ? 58 : 120) * dir,
      { warn: 1.75, dur: short ? 0.92 : 2.2, radius: 10, group: `spiral-${bar}` }));
  }
  if (top && bar % 2 === 0 && !isFill(bar)) expert.push(tile([bar, 13], 'kick', dir > 0 ? 0.82 : 0.18, 0.82, { size: 0.14, dur: 0.4 }));
}
for (const [bar, side, gap] of apertures) {
  const cross = expert.find(e => e.at[0] === bar && e.at[1] === 0 && e.cue === 'kick');
  const group = `expert-aperture-${bar}`;
  cross.warn = 3; cross.group = group;
  expert.push(gate([bar, 0], 'kick', 0.5, gap, 1 - gap, { axis: 'y', x: side, depth: 0.54, dur: 0.65, warn: 3, open: 0.27, group }));
}
// SWITCH: moving heavy blocks + one ring per bar + the halftime kick on 11 as a sweep
for (const bar of range([34, 40])) {
  const left = bar % 2 === 1;
  expert.push(tile([bar, 0], 'kick', left ? 0.2 : 0.8, left ? 0.25 : 0.75, { size: 0.28, dur: 1.5, warn: 2, move: { dx: left ? 0.06 : -0.06, dy: 0 } }));
  expert.push(ring([bar, 8], 'snare', 0.5, 0.5, left ? 0 : 180, { r0: 0.38, half: 40, dur: 1.75, width: 8, warn: 2 }));
  expert.push(beam([bar, 11], 'kick', 0.5, 0.5, [left ? -30 : 30], { sweep: left ? 24 : -24, dur: 1, width: 12 }));
  if (bar % 2 === 0) expert.push(beam([bar, 14], 'kick', left ? 0.15 : 0.85, 0.5, [90], { width: 14, dur: 0.4 }));
}
// BREAK: sliding gates on the long notes, a rotating beam on the climb (bar 48)
for (const [bar, step, gap, end] of [[41, 8, 0.32, 0.62], [42, 0, 0.68, 0.38], [43, 0, 0.3, 0.6], [44, 0, 0.7, 0.4]]) {
  expert.push(gate([bar, step], 'piano', 0.5, gap, end, { warn: 3, dur: 1.4, open: 0.29 }));
}
for (const bar of [45, 46]) [0, 2, 4, 6, 8, 10, 12, 14].forEach((s, k) => expert.push(beam([bar, s], 'arp', 0.5, bar === 45 ? 0.15 + k * 0.1 : 0.85 - k * 0.1, [0], { warn: 2, dur: 0.3, width: 6 })));

export const HARD = [...visual, ...hard];
export const EXPERT = [...visual, ...expert];
