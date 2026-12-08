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
test('runtime chart identities separate all six released difficulties, stable across repeated compilation',async()=>{
 const seen=new Set();
 for(const id of ['lost-signal','afterlight']){
  const raw=await trackById(id).load(),a=releaseResync(raw),b=releaseResync(raw);
  for(const [i,d] of a.difficulties.entries()){
   assert.equal(d.recordIdentity,b.difficulties[i].recordIdentity);
   assert.ok(d.recordUnitCount>0);assert.ok(!seen.has(d.recordIdentity));seen.add(d.recordIdentity);
   assert.equal(raw.difficulties[i].recordIdentity,undefined);
  }
 }
 assert.equal(seen.size,6);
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
