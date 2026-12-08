import test from 'node:test';
import assert from 'node:assert/strict';
import {StageRun} from '../src/engine/stage.js';
import {TempoMap} from '../src/engine/tempo-map.js';
import {arenaRect,toPx} from '../src/chart/geometry.js';
const rect=arenaRect(390,664),tempo=new TempoMap({bpm:120});
const n=(id,type,at,x=.5,y=.5,extra={})=>({id,type,at,warnAt:at-.6,x,y,...extra});
const run=(notes,chart=[],integrity=4)=>new StageRun({track:{rhythmRules:'resync-1',rhythm:notes,chart,tempo,clearAt:2.8,endAt:3},rect,from:0,mode:'stage',integrity});
const advance=(r,t)=>{while(r.t+1/240<=t+1e-8&&!r.result)assert.ok(r.advance(Math.min(t,r.t+.05)+1e-9));};
const tap=(r,n,t=n.at,seq=0)=>{const [x,y]=toPx(rect,n.x,n.y);return r.tap({x,y,audioTime:t,seq,pointerId:1});};
test('warp moves core, clears queued movement and does not collect FLOW on the skipped segment',()=>{
 const a=n('a','pulse',1,.8,.5),b=n('b','flow',1,.65,.5),r=run([a,b]);
 advance(r,1);assert.equal(tap(r,a).rating,'PERFECT');const [x,y]=toPx(rect,a.x,a.y);
 assert.equal(r.player.x,x);assert.equal(r.player.tx,x);assert.equal(r.player.ty,y);
 advance(r,1.4);assert.equal(r.rhythm.events.get('b').rating,'MISS');assert.equal(r.keeper.hits,0);
});
test('valid rhythm input during dash ends dash with no refund or immunity at landing',()=>{
 const a=n('a','pulse',1,.8,.5),hazard={id:'h',type:'block',x:.8,y:.5,size:.12,hazard:true,tWarn:.4,tHit:.9,tEnd:1.2};
 const r=run([a],[hazard]);advance(r,.95);assert.ok(r.dash(0,-1,.95));const cool=r.player.coolUntil;
 advance(r,1);assert.equal(tap(r,a).rating,'PERFECT');assert.equal(r.player.coolUntil,cool);
 assert.ok(r.player.dashUntil<=r.t);assert.equal(r.keeper.hits,1);assert.equal(r.score,1000000);
 r.finish(true);assert.equal(r.result.rank,'S');assert.equal(r.result.noHit,false);assert.equal(r.result.ap,true);
});
test('miss does not damage HP; failed run cannot receive clear medals',()=>{
 const r=run([n('a','pulse',1)]);advance(r,1.5);assert.equal(r.keeper.hits,0);r.finish(false);
 assert.equal(r.result.rank,'F');assert.equal(r.result.fc,false);assert.equal(r.result.counts.MISS,1);
});
