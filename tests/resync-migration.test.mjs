import test from 'node:test';
import assert from 'node:assert/strict';
import {TRACK} from '../src/tracks/lost-signal/track.js';
import {lostSignalV2} from '../src/tracks/lost-signal/resync.js';
import {validateRhythmV2,sliceRhythmV2} from '../src/chart/rhythm-v2-schema.js';
import {eventAudioTime} from '../src/engine/rhythm/input.js';
test('first-track migration retains audio timing, source positions, hazards and all non-phase units',()=>{
 const before=JSON.stringify(TRACK.difficulties);
 for(const d of TRACK.difficulties){
  const v=lostSignalV2(d);validateRhythmV2(v.rhythm);
  assert.equal(v.chart,d.chart);assert.equal(v.rhythm.length,d.rhythm.filter(n=>n.type!=='phase').length);
  for(const n of v.rhythm){const old=d.rhythm.find(o=>o.id===n.id);assert.equal(n.at,old.at);assert.equal(n.x,old.x);assert.equal(n.y,old.y);}
  assert.ok(v.rhythm.some(n=>n.type==='flow'));assert.ok(v.rhythm.some(n=>n.type==='pulse'));
  if(d.id!=='expert')assert.ok(v.rhythm.some(n=>n.type==='trace'));
 }
 assert.equal(JSON.stringify(TRACK.difficulties),before);
});
test('practice boundary removes incomplete trace groups',()=>{
 const v=lostSignalV2(TRACK.difficulties[0]),head=v.rhythm.find(n=>n.type==='trace');
 assert.ok(head);assert.equal(sliceRhythmV2(v.rhythm,head.at+.01,head.at+10).some(n=>n.group===head.group),false);
});
test('native contact timing rejects stale or future timestamps',()=>{
 assert.ok(Math.abs(eventAudioTime(950,1000,4)-3.95)<1e-9);
 assert.equal(eventAudioTime(899,1000,4),null);
 assert.equal(eventAudioTime(1003,1000,4),null);
});
