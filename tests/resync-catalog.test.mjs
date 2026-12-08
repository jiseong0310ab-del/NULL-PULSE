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
