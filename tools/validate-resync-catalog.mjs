import { releaseResync, resyncVersion } from '../src/chart/resync-release.js';
import { TRACKS } from '../src/tracks/registry.js';
import { performResync } from '../src/engine/rhythm/reference-player.js';
import { arenaRect } from '../src/chart/geometry.js';

const FIELDS = [[320, 418], [390, 664], [430, 900], [669, 1180]];
let runs = 0;
let totalHits = 0;
let totalMisses = 0;
let failures = 0;

for (const e of TRACKS.filter(t => t.status === 'playable')) {
  const raw = await e.load();
  const expectedVer = resyncVersion(raw);
  if (!expectedVer) {
    failures++;
    console.error(JSON.stringify({ track: e.id, error: 'missing resyncVersion' }));
    continue;
  }
  const rel = releaseResync(raw);
  for (const d of rel.difficulties) {
    if (d.chartVersion !== expectedVer) {
      failures++;
      console.error(JSON.stringify({ track: e.id, difficulty: d.id, error: `chartVersion ${d.chartVersion} != ${expectedVer}` }));
    }
    const song = { ...rel, chart: d.chart, rhythm: d.rhythm, rhythmRules: d.rhythmRules };
    for (const [w, h] of FIELDS) {
      for (const hazards of [false, true]) {
        const r = performResync(song, arenaRect(w, h), { hazards });
        runs++;
        totalHits += r.result.hits;
        totalMisses += r.missed.length;
        if (r.result.hits > 0 || r.missed.length > 0) failures++;
        console.log(JSON.stringify({
          track: e.id,
          difficulty: d.id,
          field: [w, h],
          hazards,
          version: d.chartVersion,
          stats: d.resyncStats,
          counts: r.result.counts,
          byType: r.result.byType,
          hits: r.result.hits,
          missed: r.missed,
          hitLog: r.hitLog,
        }));
      }
    }
  }
}

if (runs === 0 || failures > 0 || totalHits > 0 || totalMisses > 0) {
  console.error(`validate-resync-catalog FAILED: runs=${runs}, totalHits=${totalHits}, totalMisses=${totalMisses}, failures=${failures}`);
  process.exitCode = 1;
} else {
  console.error(`validate-resync-catalog OK: runs=${runs}, totalHits=0, totalMisses=0`);
}
