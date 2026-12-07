import { LOST_SIGNAL_CHART } from './chart.js';

const visual = LOST_SIGNAL_CHART.filter(e => ['space', 'pulse', 'clear', 'text'].includes(e.type));
const attack = (at, cue, type, shape) => ({ at, cue, type, ...shape });
const beam = (at, cue, x, y, angles, extra = {}) =>
  attack(at, cue, 'laser', { x, y, angles, width: 10, ...extra });
const gate = (at, cue, y, gap, gapEnd, extra = {}) =>
  attack(at, cue, 'gate', { y, gap, gapEnd, open: 0.35, ...extra });
const tile = (at, cue, x, y, extra = {}) =>
  attack(at, cue, 'block', { x, y, size: 0.17, ...extra });
const orbit = (at, cue, angle, turn, extra = {}) =>
  attack(at, cue, 'orb', { angle, turn, ...extra });

// HARD: read the gap on the arpeggio, then switch sides on the breakbeat.
// The breakdown rehearses the rotating beam that returns at the climax.
const hard = [
  beam([5, 0], 'piano', 0.5, 0.44, [0], { warn: 3 }),
  beam([6, 8], 'piano', 0.52, 0.5, [90], { warn: 3 }),
  gate([7, 0], 'piano', 0.52, 0.35, 0.6, { warn: 3, dur: 2 }),
  gate([8, 0], 'piano', 0.68, 0.65, 0.4, { warn: 3, dur: 2 }),
  beam([11, 0], 'kick', 0.51, 0.48, [20], { sweep: 30, dur: 2 }),
  beam([12, 0], 'kick', 0.51, 0.48, [-20], { sweep: -35, dur: 2 }),
  beam([17, 0], 'impact', 0.5, 0.5, [0, 90], { sweep: 31, dur: 1.25 }),
  beam([28, 0], 'kick', 0.5, 0.5, [0, 90], { sweep: 45, dur: 1.25 }),
  beam([28, 8], 'piano', 0.5, 0.5, [45, -45], { sweep: -30, dur: 1 }),
  beam([31, 0], 'piano', 0.52, 0.5, [15], { warn: 4, sweep: 24, dur: 2 }),
  beam([32, 0], 'piano', 0.52, 0.5, [-15], { warn: 4, sweep: -24, dur: 2 }),
  beam([37, 0], 'impact', 0.5, 0.5, [0, 90], { width: 14, dur: 1.25 }),
  orbit([37, 0], 'impact', 45, 115, { dur: 2.5 }),
  orbit([37, 0], 'impact', 225, 115, { dur: 2.5 }),
  beam([43, 6], 'piano', 0.5, 0.5, [0, 90], { sweep: 38, dur: 1.5 }),
  beam([44, 10], 'kick', 0.5, 0.56, [0], { width: 28, dur: 0.9, phase: true }),
  gate([45, 0], 'impact', 0.56, 0.35, 0.65, { warn: 3, dur: 2 }),
  beam([46, 6], 'piano', 0.5, 0.5, [90], { warn: 3 }),
];
for (const [bar, side] of [[9, 0.33], [10, 0.67], [25, 0.33], [26, 0.67], [27, 0.4]]) {
  hard.push(gate([bar, 0], 'arp', 0.48, side, 1 - side, { dur: 2 }),
    beam([bar, 8], 'arp', side, 0.53, [0], { dur: 0.35 }),
    beam([bar, 14], 'arp', 1 - side, 0.65, [90], { dur: 0.35 }));
}
for (let bar = 13; bar <= 14; bar++) {
  const dir = bar % 2 ? 1 : -1;
  for (const [step, row] of [[0, 0.35], [8, 0.65]]) hard.push(beam([bar, step], 'kick', 0.48, row, [dir * 18]));
  for (const [step, row] of [[4, 0.35], [12, 0.65]]) hard.push(tile([bar, step], 'snare', 0.5 + 0.22 * dir, row));
}
for (const bar of [15, 16, 36]) {
  for (const [i, step] of [0, 2, 4, 6, 8, 10, 12, bar === 15 ? 14 : 13].entries()) {
    hard.push(tile([bar, step], 'roll', 0.18 + (i % 4) * 0.21, i < 4 ? 0.35 : 0.65, { size: 0.18 }));
  }
}
for (const bar of [18, 19, 20, 21, 22, 23, 38, 39, 40, 41, 42, 43, 44]) {
  const x = bar % 2 ? 0.33 : 0.67;
  hard.push(beam([bar, 0], 'kick', x, 0.46, [90], { width: 18 }),
    beam([bar, 6], 'kick', 1 - x, 0.47, [0, 90], { dur: 0.65 }),
    beam([bar, 10], 'kick', x, 0.57, [bar % 2 ? 35 : -35], { dur: 0.4 }));
}

// EXPERT: the 3+3+2 motifs carve moving lanes into the arena. Broad phase beams
// reward entering on the onset. The edges stay navigable on a no-dash route.
const expertApertures = [[13, 0.78, 0.26], [14, 0.22, 0.74], [18, 0.78, 0.74],
  [20, 0.22, 0.26], [22, 0.78, 0.38], [23, 0.22, 0.62], [39, 0.22, 0.74], [41, 0.78, 0.26]];
const hasNextAperture = bar => expertApertures.some(([next]) => next === bar + 1);

const expert = [
  gate([5, 0], 'piano', 0.5, 0.30, 0.65, { warn: 3, open: 0.29, dur: 2 }),
  gate([7, 0], 'piano', 0.5, 0.70, 0.35, { warn: 3, open: 0.29, dur: 2 }),
  beam([8, 8], 'piano', 0.46, 0.49, [45, -45], { warn: 2.5, sweep: 30, dur: 1.3 }),
  beam([17, 0], 'impact', 0.5, 0.5, [0, 90], { sweep: -34, width: 20, dur: 1.2 }),
  gate([17, 0], 'impact', 0.71, 0.70, 0.39, { dur: 1.2 }),
  attack([29, 0], 'impact', 'ring', { x: 0.5, y: 0.5, r0: 0.43, gap: 90, half: 48, warn: 3, dur: 3 }),
  beam([30, 8], 'piano', 0.5, 0.5, [-35], { warn: 3, sweep: 40, dur: 1.5 }),
  beam([32, 0], 'piano', 0.47, 0.56, [32], { warn: 3, sweep: -45, dur: 1.5 }),
  beam([37, 0], 'impact', 0.5, 0.5, [45, -45], { width: 18, sweep: 28, warn: 3, dur: 1.3 }),
  attack([37, 0], 'impact', 'ring', { x: 0.5, y: 0.5, r0: 0.44, gap: 0, half: 55, warn: 3, dur: 3 }),
  beam([43, 6], 'piano', 0.5, 0.5, [0, 90, 45, -45], { width: 14, sweep: 21, dur: 0.9 }),
  gate([45, 0], 'impact', 0.55, 0.52, 0.36, { warn: 3, dur: 1.5, open: 0.3 }),
  beam([47, 3], 'piano', 0.55, 0.5, [90], { warn: 3, width: 18 }),
];
for (const bar of [9, 10, 25, 26, 27]) {
  const dir = bar % 2 ? 1 : -1;
  for (const [index, step] of [0, 3, 6, 8, 11, 14].entries()) {
    expert.push(beam([bar, step], 'arp', 0.5 + dir * (index - 2.5) * 0.145,
      0.5 - dir * (index - 2.5) * 0.09, [index % 2 ? 0 : 90], { warn: 1.75, dur: 0.32 }));
  }
}
for (const bar of [13, 14, 18, 19, 20, 21, 22, 23, 38, 39, 40, 41, 42, 43, 44]) {
  const dir = bar % 2 ? 1 : -1;
  expert.push(
    beam([bar, 0], 'kick', 0.5 + dir * 0.15, 0.46, [0, 90], { width: 24, dur: 0.65 }),
    gate([bar, bar <= 14 ? 8 : 6], 'kick', 0.53, 0.5 + dir * 0.21, 0.5 - dir * 0.2, { dur: 1.17, open: 0.3 }),
  );
  if (bar > 14) {
    const phase = bar >= 38;
    expert.push(beam([bar, 10], 'kick', 0.5, 0.5 - dir * 0.18, [dir * 27],
      { width: phase ? 30 : 22, dur: 0.6, phase }));
  }
  if ([18, 19, 21, 22, 23, 38, 39, 41, 42, 43].includes(bar)) {
    const short = hasNextAperture(bar);
    for (const angle of [30, 150, 270]) expert.push(orbit([bar, 12], 'snare', angle, (short ? 58 : 125) * dir, {
      warn: 2, dur: short ? 0.92 : 2.5, radius: 10, group: `spiral-${bar}`,
    }));
  }
}
for (const bar of [15, 16, 36]) {
  for (const [i, step] of [0, 2, 4, 6, 8, 10, 12, bar === 15 ? 14 : 13].entries()) {
    expert.push(tile([bar, step], 'roll', 0.19 + i % 4 * 0.205, i < 4 ? 0.37 : 0.63, {
      size: 0.19, warn: 2.25, dur: 1.4, group: `grid-${bar}-${step}`,
    }));
  }
}
for (const [bar, steps, cue] of [[20, [12, 13, 14, 15], 'stutter'], [24, [8, 10, 12, 13, 14, 15], 'tom'],
  [28, [12, 13, 14, 15], 'stutter'], [40, [12, 13, 14, 15], 'stutter'], [44, [8, 9, 10, 11], 'tom']]) {
  for (const [index, step] of steps.entries()) {
    const position = index / (steps.length - 1);
    expert.push(tile([bar, step], cue, 0.15 + position * 0.7, 0.15 + position * 0.7,
      { size: 0.19, dur: hasNextAperture(bar) ? Math.min(0.9, (16 - step) / 4 - 0.03) : 0.9 }));
  }
}

// Each half of the field closes in turn. The aperture follows a different
// register on successive accents so a corner cannot serve as a permanent refuge.
for (const [bar, side, gap] of [[18, 0.22, 0.30], [19, 0.78, 0.70], [20, 0.22, 0.70],
  [21, 0.78, 0.30], [22, 0.22, 0.38], [23, 0.78, 0.62], [38, 0.22, 0.72], [39, 0.78, 0.28]]) {
  const cross = hard.find(e => e.at[0] === bar && e.at[1] === 6);
  const group = `hard-aperture-${bar}`;
  cross.warn = 3.5;
  cross.group = group;
  hard.push(gate([bar, 6], 'kick', 0.5, gap, gap, { axis: 'y', x: side,
    depth: 0.53, dur: 0.60, warn: 3.5, open: 0.25, group }));
}
for (const [bar, side, gap] of expertApertures) {
  const cross = expert.find(e => e.at[0] === bar && e.at[1] === 0);
  const group = `expert-aperture-${bar}`;
  cross.warn = 3.5;
  cross.group = group;
  expert.push(gate([bar, 0], 'kick', 0.5, gap, 1 - gap, { axis: 'y', x: side,
    depth: 0.54, dur: 0.65, warn: 3.5, open: 0.27, group }));
}

export const HARD = [...visual, ...hard];
export const EXPERT = [...visual, ...expert];
