import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGravitySketch, SPB, BARS } from '../src/tracks/gravity-well/sketch-score.js';
import { validateRhythmV2 } from '../src/chart/rhythm-v2-schema.js';
import { RhythmV2 } from '../src/engine/rhythm/engine.js';
import { arenaRect, toPx } from '../src/chart/geometry.js';

test('gravity sketch is isolated, deterministic and aligned to the composed bell onsets', () => {
 const s=buildGravitySketch();
 assert.deepEqual(s,buildGravitySketch());
 assert.equal(s.duration, BARS*4*SPB);
 assert.equal(s.notes.length,40);
 assert.equal(validateRhythmV2(s.notes),s.notes);
 for(const n of s.notes){
   assert.ok(s.events.some(e=>e.kind==='bell'&&Math.abs(e.beat*SPB-n.at)<1e-8&&e.midi===n.midi));
 }
 assert.ok(s.events.every(e=>e.beat>=0&&e.beat+e.duration<=BARS*4+1e-8));
});
test('gravity sketch PULSE scoring uses production RE:SYNC V2 across representative sizes',()=>{
 const s=buildGravitySketch();
 for(const [w,h] of [[320,418],[390,664],[430,900]]){
   const rect=arenaRect(w,h), engine=new RhythmV2(s.notes);
   for(const [seq,n] of s.notes.entries()){
     const [x,y]=toPx(rect,n.x,n.y);
     const hit=engine.down({seq,pointerId:seq+1,x,y,audioTime:n.at},rect,n.at);
     assert.equal(hit?.rating,'PERFECT');
   }
   engine.finish();
   assert.equal(engine.accuracy,1);
   assert.equal(engine.maxCombo,40);
 }
});
