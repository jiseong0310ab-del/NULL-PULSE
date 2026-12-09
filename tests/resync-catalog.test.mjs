import test from 'node:test';
import assert from 'node:assert/strict';
import {compileResyncDifficulty} from '../src/chart/resync-adapter.js';
import {PROFILES} from '../src/chart/resync-profiles.js';
import {TRACKS} from '../src/tracks/registry.js';
import {validateRhythmV2} from '../src/chart/rhythm-v2-schema.js';
test('remaining four track candidates keep source onsets and hazards, using actual tempo maps',async()=>{
 for(const entry of TRACKS.filter(e=>PROFILES[e.id])){
  const track=await entry.load();
  for(const d of track.difficulties){
   const before=JSON.stringify(d.rhythm),v=compileResyncDifficulty(track,d,PROFILES[entry.id]);
   assert.equal(v.chart,d.chart);validateRhythmV2(v.rhythm);
   assert.ok(v.resyncStats.pulse>0);assert.ok(v.resyncStats.flow>0);assert.ok(v.resyncStats.traceHeads>0,entry.id+' '+d.id);
   for(const n of d.rhythm){
    const unit=v.rhythm.find(o=>o.id===n.id);assert.ok(unit,entry.id+' '+n.id);
    assert.equal(unit.at,n.at);assert.equal(unit.beat,n.beat);
   }
   assert.equal(JSON.stringify(d.rhythm),before);
  }
 }
});

import { releaseResync, resyncVersion } from '../src/chart/resync-release.js';
import { performResync } from '../src/engine/rhythm/reference-player.js';
import { arenaRect } from '../src/chart/geometry.js';

const RELEASED_TRACKS = ['lost-signal', 'synaptic-error', 'afterlight', 'zero-division', 'false-memory'];

test('all five playable tracks release via TrackCapability.resync with 0 hits / 0 misses across 3 difficulties x 4 fields', async () => {
  for (const id of RELEASED_TRACKS) {
    const version = resyncVersion(id);
    assert.equal(typeof version, 'string', `${id} resyncVersion`);
    assert.ok(version.length > 0, `${id} resyncVersion non-empty`);
    const original = await TRACKS.find(t => t.id === id).load();
    assert.equal(resyncVersion(original), version, `${id} loaded resyncVersion`);
    const converted = releaseResync(original);
    for (const [idx, d] of converted.difficulties.entries()) {
      assert.equal(d.chartVersion, version, `${id} ${d.id} chartVersion`);
      assert.equal(d.chart, original.difficulties[idx].chart, `${id} ${d.id} preserves hazards`);
      validateRhythmV2(d.rhythm);
      for (const [w, h] of [[320, 418], [390, 664], [430, 900], [669, 1180]]) {
        const { result, missed } = performResync({ ...converted, chart: d.chart, rhythm: d.rhythm, rhythmRules: d.rhythmRules }, arenaRect(w, h), { hazards: true });
        assert.equal(result.counts.MISS, 0, `${id} ${d.id} ${w}x${h} MISS`);
        assert.equal(missed.length, 0, `${id} ${d.id} ${w}x${h} missed`);
        assert.equal(result.hits, 0, `${id} ${d.id} ${w}x${h} hits`);
      }
    }
  }
});
