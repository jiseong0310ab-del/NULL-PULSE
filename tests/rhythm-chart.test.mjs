import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK } from '../src/tracks/lost-signal/track.js';
import { buildScore } from '../src/tracks/lost-signal/score.js';
import { arenaRect } from '../src/chart/geometry.js';
import { perform } from './helpers/rhythm-route.mjs';

for (const d of TRACK.difficulties) {
  test(d.label+' has a no-hit full-PERFECT touch route at mobile field sizes', () => {
    const score = buildScore();
    for (const n of d.rhythm) {
      const source = score[n.cue] ?? score.drums[n.cue];
      assert.ok(source.some(e=>e.pos === n.beat*4), n.id);
    }
    for (const [w,h] of [[320,418],[390,664],[430,900],[667,300],[375,812],[390,613],[480,850]]) {
      const r = perform({...TRACK, chart:d.chart, rhythm:d.rhythm},arenaRect(w,h));
      assert.equal(r.result.hits,0);
      assert.equal(r.result.counts.PERFECT,d.rhythm.length);
      assert.equal(r.result.score,1_000_000);
      assert.equal(r.result.rank,'S');
    }
  });
}
