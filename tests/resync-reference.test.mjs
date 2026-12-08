import test from 'node:test';
import assert from 'node:assert/strict';
import {TRACK} from '../src/tracks/lost-signal/track.js';
import {lostSignalV2} from '../src/tracks/lost-signal/resync.js';
import {performResync} from '../src/engine/rhythm/reference-player.js';
import {arenaRect} from '../src/chart/geometry.js';
test('TR01 V2 note-only path is reachable on all three charts at reference size',()=>{
 for(const d of TRACK.difficulties){
  const v=lostSignalV2(d),song={...TRACK,chart:v.chart,rhythm:v.rhythm,rhythmRules:v.rhythmRules};
  const a=performResync(song,arenaRect(390,664),{hazards:false});
  assert.equal(a.result.counts.MISS,0,d.id+' '+JSON.stringify(a.missed));
  assert.equal(a.result.cleared,true);assert.equal(a.result.hits,0);
  assert.ok(a.result.byType.trace>.8,d.id+' TRACE');
  assert.ok(a.result.byType.flow>.8,d.id+' FLOW');
  assert.ok(a.result.byType.pulse>.95,d.id+' PULSE');
 }
});

test('TR01 V2 actual hazards: mixed-note route has no misses or hits on four fields',()=>{
 for(const d of TRACK.difficulties){
  const v=lostSignalV2(d),song={...TRACK,chart:v.chart,rhythm:v.rhythm,rhythmRules:v.rhythmRules};
  assert.ok(v.rhythm.some(n=>n.type==='trace'),d.id+' trace family absent');
  for(const [w,h] of [[320,418],[390,664],[430,900],[669,1180]]){
   const a=performResync(song,arenaRect(w,h),{hazards:true});
   assert.equal(a.result.counts.MISS,0,d.id+' '+w+'x'+h+' '+JSON.stringify(a.missed));
   assert.equal(a.result.hits,0,d.id+' '+w+'x'+h+' '+JSON.stringify(a.hitLog));
  }
 }
});
