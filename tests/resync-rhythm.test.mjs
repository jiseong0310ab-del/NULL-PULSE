import test from 'node:test';
import assert from 'node:assert/strict';
import {RhythmV2} from '../src/engine/rhythm/engine.js';
import {grade} from '../src/engine/rhythm/timing.js';
import {arenaRect,toPx} from '../src/chart/geometry.js';
import {validateRhythmV2} from '../src/chart/rhythm-v2-schema.js';
const rect=arenaRect(390,664),n=(id,type,at,x=.5,y=.5,extra={})=>({id,type,at,warnAt:at-.6,x,y,...extra});
const touch=(note,t=note.at,seq=0,pointerId=1)=>{const [x,y]=toPx(rect,note.x,note.y);return {x,y,audioTime:t,seq,pointerId};};
const core=(x,y)=>({x,y,dashAt:-Infinity,dashUntil:-Infinity});
test('PULSE boundary, repeated taps and BAD score',()=>{
 const a=n('a','pulse',1),b=n('b','pulse',1.075);
 const r=new RhythmV2([a,b]);
 assert.equal(r.down(touch(a,1),rect,1).rating,'PERFECT');
 assert.equal(r.down(touch(b,1.075,0),rect,1.075),null);
 assert.equal(r.down(touch(b,1.075,1),rect,1.075).rating,'PERFECT');
 assert.equal(r.accuracy,1);assert.equal(r.maxCombo,2);
 assert.equal(grade('pulse',.18),'BAD');assert.equal(grade('pulse',.181),'MISS');
});
test('FLOW cannot be tapped or awarded by standing, but movement crosses',()=>{
 const a=n('a','flow',1),r=new RhythmV2([a]),[x,y]=toPx(rect,a.x,a.y);
 assert.equal(r.down(touch(a),rect,1),null);
 assert.deepEqual(r.step(.99,.01,x,y,core(x,y),rect),[]);
 const out=r.step(1,.01,x-40,y,core(x,y),rect);
 assert.equal(out[0].action,'flow');assert.equal(out[0].rating,'PERFECT');
});
test('TRACE owns a contact, requires both finger and core, and recovers later checkpoints',()=>{
 const a=n('a','trace',1,.3,.4,{group:'g'}),b=n('b','trace-point',1.4,.5,.4,{group:'g'}),c=n('c','trace-point',1.8,.7,.4,{group:'g'});
 const r=new RhythmV2([a,b,c]);assert.equal(r.down(touch(a),rect,1).action,'trace');
 assert.equal(r.traceMove(touch(b,1.4,1,2)),false);
 const [bx,by]=toPx(rect,b.x,b.y);
 assert.deepEqual(r.step(1.4,.01,bx,by,core(bx,by),rect),[]);
 r.step(1.63,.01,bx,by,core(bx,by),rect);
 assert.equal(r.events.get('b').rating,'MISS');
 r.traceMove(touch(c,1.8,2));const [cx,cy]=toPx(rect,c.x,c.y);
 assert.equal(r.step(1.8,.01,cx,cy,core(cx,cy),rect)[0].rating,'PERFECT');
 assert.equal(r.accuracy,2/3);r.release(1);assert.equal(r.trace,null);
});
test('schema rejects incomplete/overlapping traces and invalid coordinates',()=>{
 assert.throws(()=>validateRhythmV2([n('a','trace',1,.5,.5,{group:'x'})]),/Invalid trace/);
 assert.throws(()=>validateRhythmV2([n('a','flow',1,2)]),/Invalid/);
});
test('finish settles unresolved once, never promotes misses to score',()=>{
 const r=new RhythmV2([n('a','pulse',1),n('b','flow',2)]);
 r.finish();r.finish();assert.equal(r.counts.MISS,2);assert.equal(r.accuracy,0);
});
