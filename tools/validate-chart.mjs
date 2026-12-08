#!/usr/bin/env node
// usage: node tools/validate-chart.mjs [track-id] [NORMAL|HARD|EXPERT]   (default track: lost-signal)
import { existsSync } from 'node:fs';
import { checkSync, checkTelegraphs, simulateReachability, checkEscape, densityProfile, checkCoverage, checkZones } from '../src/chart/validate.js';

const arenas = [
  // landscape phones: the arena is capped at 0.78 × height (game.css), so 667×300 plays as 234×300
  [320, 418], [375, 517], [390, 613], [430, 689], [480, 550], [234, 300], [430, 760],
  // full-bleed play field (HUD drawn in the canvas): SE, iPhone Safari / standalone, Android
  [375, 553], [390, 664], [390, 800], [412, 780],
];
const args = process.argv.slice(2);
const trackId = args[0] && existsSync(new URL(`../src/tracks/${args[0]}/track.js`, import.meta.url)) ? args.shift() : 'lost-signal';
const only = args[0]?.toUpperCase();
const { TRACK } = await import(`../src/tracks/${trackId}/track.js`);
// E8: an external recording has no score.js — its detected events come from the analysis adapter
const scoreUrl = new URL(`../src/tracks/${trackId}/score.js`, import.meta.url);
const { buildScore } = await import(existsSync(scoreUrl) ? scoreUrl.href : `../src/tracks/${trackId}/analysis.js`);
const score = buildScore(), beatSec = TRACK.tempo.spb(0);
console.log(`${TRACK.no} ${TRACK.title}`);
let failed = false;
for (const difficulty of TRACK.difficulties) {
  const { chart, label, minWarnSec } = difficulty;
  if (only && only !== label) continue;
  const issues = [...checkSync(chart, score), ...checkTelegraphs(chart, { minWarnSec })];
  if (chart.some(e => e.hazard && e.tEnd > TRACK.clearAt)) issues.push('Hazard exceeds clear boundary');
  console.log(label, densityProfile(chart), issues);
  failed ||= issues.length > 0;
  for (const [W, H] of arenas) {
    const escape = checkEscape(chart, { W, H, beatSec });
    // E2 fairness: lethal coverage ≤ 75% at every moment, and every division leaves an open cell.
    const cover = checkCoverage(chart, { W, H, beatSec, cell: 10 }), zones = checkZones(chart, { W, H, beatSec });
    const space = [...cover.errors, ...zones.errors];
    for (const speed of [300, 420]) {
      const reach = simulateReachability(chart, { W, H, beatSec, cell: 5, dt: 5 / speed, speed });
      const ok = reach.ok && escape.errors.length === 0 && space.length === 0;
      failed ||= !ok;
      console.log(`  ${W}×${H} · ${speed}px/s · ${ok ? 'OK' : 'FAIL'}`,
        reach.ok ? `min safe ${(reach.minSafeFrac * 100).toFixed(0)}%` : reach.active,
        escape.errors.length ? escape.errors : `escape uses ≤${Math.ceil(escape.worst.ratio * 100)}% of budget`,
        `· peak cover ${(cover.peak * 100).toFixed(0)}%` + (zones.groups ? ` · zones ${zones.groups}, tightest open cell ${zones.tightest.edge.toFixed(0)}px` : ''),
        space.length ? space.slice(0, 3) : '');
    }
  }
}
process.exitCode = failed ? 1 : 0;
