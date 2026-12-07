#!/usr/bin/env node
import { TRACK } from '../src/tracks/lost-signal/track.js';
import { buildScore } from '../src/tracks/lost-signal/score.js';
import { checkSync, checkTelegraphs, simulateReachability, checkEscape, densityProfile } from '../src/chart/validate.js';

const arenas = [
  [320, 418], [375, 517], [390, 613], [430, 689], [480, 550], [667, 300], [430, 760],
  // full-bleed play field (HUD drawn in the canvas): SE, iPhone Safari / standalone, Android
  [375, 553], [390, 664], [390, 800], [412, 780],
];
const score = buildScore(), beatSec = TRACK.tempo.spb(0);
let failed = false;
for (const difficulty of TRACK.difficulties) {
  const { chart, label, minWarnSec } = difficulty;
  if (process.argv[2] && process.argv[2].toUpperCase() !== label) continue;
  const issues = [...checkSync(chart, score), ...checkTelegraphs(chart, { minWarnSec })];
  if (chart.some(e => e.hazard && e.tEnd > TRACK.clearAt)) issues.push('Hazard exceeds clear boundary');
  console.log(label, densityProfile(chart), issues);
  failed ||= issues.length > 0;
  for (const [W, H] of arenas) {
    const escape = checkEscape(chart, { W, H, beatSec });
    for (const speed of [300, 420]) {
      const reach = simulateReachability(chart, { W, H, beatSec, cell: 5, dt: 5 / speed, speed });
      const ok = reach.ok && escape.errors.length === 0;
      failed ||= !ok;
      console.log(`  ${W}×${H} · ${speed}px/s · ${ok ? 'OK' : 'FAIL'}`,
        reach.ok ? `min safe ${(reach.minSafeFrac * 100).toFixed(0)}%` : reach.active,
        escape.errors.length ? escape.errors : `escape uses ≤${Math.ceil(escape.worst.ratio * 100)}% of budget`);
    }
  }
}
process.exitCode = failed ? 1 : 0;
