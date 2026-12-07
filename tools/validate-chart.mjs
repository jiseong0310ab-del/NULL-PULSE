#!/usr/bin/env node
// node tools/validate-chart.mjs [lost-signal]
// Prints sync / telegraph / reachability / escape / density reports for a track chart.
import { TRACK } from '../src/tracks/lost-signal/track.js';
import { buildScore } from '../src/tracks/lost-signal/score.js';
import { checkSync, checkTelegraphs, simulateReachability, checkEscape, densityProfile } from '../src/chart/validate.js';
import { chartStats } from '../src/chart/schema.js';

export const ARENAS = [
  { name: 'iPhone SE (1st)', W: 320, H: 568 },
  { name: 'iPhone SE 2/3', W: 375, H: 667 },
  { name: 'iPhone 14/15', W: 390, H: 763 },
  { name: 'iPhone Pro Max', W: 430, H: 839 },
  { name: 'tablet / desktop column', W: 480, H: 700 },
];

const chart = TRACK.chart, beatSec = TRACK.tempo.spb(0);
const score = buildScore();
const out = { stats: chartStats(chart), density: densityProfile(chart) };
out.sync = checkSync(chart, score);
out.telegraph = checkTelegraphs(chart, { minWarnSec: TRACK.difficulty.minWarnSec });
out.arenas = ARENAS.map(a => {
  const r = simulateReachability(chart, { ...a, beatSec });
  const e = checkEscape(chart, { ...a, beatSec });
  return { name: a.name, reach: r.ok ? `ok (min reachable ${r.minReachableCells}/${r.cells} cells @${r.minReachAt.toFixed(2)}s, min safe ${(r.minSafeFrac * 100).toFixed(0)}% @${r.minSafeAt.toFixed(2)}s)` : `FAIL @${r.failAt.toFixed(2)}s ${r.active.join(', ')}`,
    escape: e.errors.length ? e.errors : `ok (worst ${(e.worst.ratio * 100).toFixed(0)}% of budget at ${e.worst.at?.join(':')})` };
});
console.log(JSON.stringify(out, null, 1));
const failed = out.sync.length || out.telegraph.length || out.arenas.some(a => a.reach.startsWith('FAIL') || Array.isArray(a.escape));
process.exit(failed ? 1 : 0);
