import test from 'node:test';
import assert from 'node:assert/strict';
import {RhythmV2} from '../src/engine/rhythm/engine.js';
import {StageRun,SIM_STEP} from '../src/engine/stage.js';
import {TempoMap} from '../src/engine/tempo-map.js';
import {arenaRect,toPx} from '../src/chart/geometry.js';
const rect=arenaRect(390,664),[x,y]=toPx(rect,.5,.5);
const notes=[{id:'h',type:'trace',group:'g',at:1,warnAt:.5,x:.5,y:.5},{id:'t',type:'trace-point',group:'g',at:2,warnAt:1,x:.5,y:.5}];
const input=(t,seq,pointerId=1,dx=0)=>({x:x+dx,y,audioTime:t,seq,pointerId});
const core={x,y,dashAt:-Infinity,dashUntil:-Infinity};
function ticks(r,a,b){for(let i=a;i<=b;i++)r.step(1+i/100,.01,x,y,core,rect);}
test('pause detaches contact but preserves coverage; resume requires a fresh down',()=>{
 const r=new RhythmV2(notes);r.down(input(1,0),rect,1);ticks(r,1,50);
 const coverage=r.trace.coverage;r.resetInput();r.resetInput();
 assert.equal(r.trace.pointerId,null);assert.equal(r.trace.coverage,coverage);
 assert.equal(r.traceMove(input(1.5,1)),false);
 assert.equal(r.down(input(1.5,2,2,100),rect,1.5),null);
 assert.deepEqual(r.down(input(1.5,3,2),rect,1.5),{action:'trace',regrab:true});
 assert.equal(r.events.size,1);ticks(r,51,100);
 assert.equal(r.events.get('t').rating,'PERFECT');
 assert.equal(r.counts.PERFECT,2);assert.equal(r.trace,null);
});
test('release gap costs coverage; regrab neither restores score nor backfills time',()=>{
 const r=new RhythmV2(notes);r.down(input(1,0),rect,1);ticks(r,1,20);r.release(1);
 ticks(r,21,70);assert.equal(r.trace.pointerId,null);
 assert.equal(r.down(input(1.7,1,2),rect,1.7).regrab,true);
 ticks(r,71,100);assert.equal(r.events.get('t').rating,'GOOD');
 assert.ok(Math.abs(r.events.get('t').coverage-.5)<1e-8);
 assert.equal(r.events.size,2);
});
test('detached trace expires without contact and cannot be resurrected',()=>{
 const r=new RhythmV2(notes);r.down(input(1,0),rect,1);ticks(r,1,30);r.release(1);ticks(r,31,120);
 assert.equal(r.trace,null);assert.equal(r.events.get('t').rating,'MISS');
 assert.equal(r.down(input(2.2,1,2),rect,2.2),null);
});
test('StageRun regrab does not warp or emit duplicate scoring feedback, and is refused during dash',()=>{
 const feedback=[],tempo=new TempoMap({bpm:120});
 const r=new StageRun({track:{rhythmRules:'resync-1',rhythm:notes,chart:[],tempo,clearAt:2.8,endAt:3},rect,from:0,mode:'stage',feedback:e=>feedback.push(e)});
 while(r.t+SIM_STEP<=1+1e-9)r.step();r.tap(input(1,0));
 while(r.t+SIM_STEP<=1.4+1e-9)r.step();r.resetRhythmInput();
 assert.ok(r.dash(1,0,r.t));assert.equal(r.tap(input(r.t,1,2)),null);
 while(r.t+SIM_STEP<=1.6+1e-9)r.step();
 const px=r.player.x,warp=r.player.warpAt,events=feedback.length;
 assert.equal(r.tap(input(r.t,2,2)).regrab,true);
 assert.equal(r.player.x,px);assert.equal(r.player.warpAt,warp);assert.equal(feedback.length,events);
 assert.equal(r.player.tx,x);assert.equal(r.rhythm.events.size,1);
});
