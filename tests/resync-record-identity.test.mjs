import test from 'node:test';
import assert from 'node:assert/strict';
import {canonical,fingerprint,chartIdentity,rulesFingerprint} from '../src/chart/record-identity.js';
import {releaseResync} from '../src/chart/resync-release.js';
import {trackById} from '../src/tracks/registry.js';
import {TempoMap} from '../src/engine/tempo-map.js';
test('canonical ordering, precision and array ordering',()=>{
 assert.equal(fingerprint({b:1,a:[2,3]}),fingerprint({a:[2,3],b:1}));
 assert.equal(canonical(.30000000000000004),canonical(.3));
 assert.notEqual(fingerprint([1,2]),fingerprint([2,1]));assert.throws(()=>canonical(NaN),/Nonfinite/);
 assert.match(rulesFingerprint(),/^[0-9a-f]{16}$/);
});
const RELEASED_IDS=['lost-signal','synaptic-error','afterlight','zero-division','false-memory'];
test('runtime chart identities separate all fifteen released difficulties, stable across repeated compilation',async()=>{
 const seen=new Set();
 for(const id of RELEASED_IDS){
  const raw=await trackById(id).load(),a=releaseResync(raw),b=releaseResync(raw);
  for(const [i,d] of a.difficulties.entries()){
   assert.equal(d.recordIdentity,b.difficulties[i].recordIdentity);
   assert.ok(d.recordUnitCount>0);assert.ok(!seen.has(d.recordIdentity));seen.add(d.recordIdentity);
   assert.equal(raw.difficulties[i].recordIdentity,undefined);
  }
 }
 assert.equal(seen.size,15);
});
test('identity changes with gameplay inputs, not title/theme/presentation',async()=>{
 const track=releaseResync(await trackById('lost-signal').load()),d=track.difficulties[0];
 const key=(t,c=d)=>chartIdentity(t,c).recordIdentity,base=key(track);
 assert.equal(base,key({...track,title:'new title',theme:{},presentation:{}},{...d,description:'new copy'}));
 assert.notEqual(base,key({...track,audio:{...track.audio,mp3Sha256_16:'1234567890abcdef'}}));
 assert.notEqual(base,key({...track,tempo:new TempoMap({bpm:131})}));
 assert.notEqual(base,key(track,{...d,rhythm:d.rhythm.map((n,i)=>i===0?{...n,x:n.x+.001}:n)}));
 assert.notEqual(base,key(track,{...d,chart:d.chart.map((n,i)=>n.hazard&&i===d.chart.findIndex(e=>e.hazard)?{...n,tHit:n.tHit+.001}:n)}));
 assert.notEqual(base,key(track,{...d,chartVersion:d.chartVersion+'-new'}));
});

import {performResync} from '../src/engine/rhythm/reference-player.js';
import {arenaRect} from '../src/chart/geometry.js';
import {createResyncStore} from '../src/engine/rhythm/records.js';
test('fifteen actual full-chart runs round-trip through versioned records and backup restore',async()=>{
 const make=()=>{const data=new Map();return createResyncStore(()=>({get length(){return data.size;},key:i=>[...data.keys()][i]??null,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}));};
 const store=make(),restored=make(),expected=[];
 for(const id of RELEASED_IDS){
  const track=releaseResync(await trackById(id).load());
  for(const d of track.difficulties){
   const {result}=performResync({...track,chart:d.chart,rhythm:d.rhythm,rhythmRules:d.rhythmRules},arenaRect(390,664),{hazards:true});
   assert.equal(result.cleared,true);assert.equal(result.mode,'stage');assert.equal(result.hits,0);
   const saved=store.put(id,d.id,result,d.recordIdentity,d);
   assert.equal(saved.status,'saved',id+' '+d.id);assert.equal(saved.newBest,true);
   expected.push({id,d,result});
  }
 }
 const backup=JSON.parse(JSON.stringify(store.exportBackup()));
 assert.equal(backup.entries.length,15);assert.equal(backup.issues.length,0);
 assert.equal(restored.importBackup(backup,{dryRun:false}).status,'restored');
 for(const {id,d,result} of expected){
  const r=restored.get(id,d.id,d.recordIdentity,d);
  assert.equal(r.score,result.score);assert.deepEqual(r.counts,result.counts);assert.equal(r.medals.noHit,true);
 }
});
