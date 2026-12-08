import test from 'node:test';
import assert from 'node:assert/strict';
import { LabRun } from '../lab/run.js';
import { WORLD_RECT } from '../lab/world.js';
import { TempoMap } from '../src/engine/tempo-map.js';
import { toPx } from '../src/chart/geometry.js';
const n={id:'tap',type:'node',at:1,warnAt:.3,x:.8,y:.5};
function fixture(chart=[],notes=[n]){
 const tempo=new TempoMap({bpm:120});
 return {id:'test',countIn:0,start:0,end:2,notes,song:{id:'test',tempo,chart,rhythm:notes,clearAt:2,endAt:2}};
}
function advance(run,to){while(run.clock<to-1e-8)assert.ok(run.advance(Math.min(to,run.clock+.05)));}
const event=(t=1,seq=1)=>{const [x,y]=toPx(WORLD_RECT,n.x,n.y);return {seq,pointerId:1,x,y,audioTime:t};};
test('A and B share spatial engine but only B consumes direct taps',()=>{
 const a=new LabRun(fixture(),'A'),b=new LabRun(fixture(),'B');
 advance(a,1);advance(b,1);
 assert.equal(a.tap(event(),26).status,'inactive');
 assert.equal(b.tap(event(),26).event.rating,'PERFECT');
 assert.equal(b.stage.rhythm.notes.length,0);
 assert.equal(b.rhythm.notes.length,1);
 assert.equal(a.rhythm.notes.length,1);
 assert.equal(a.summary().judged,0);
 const [x,y]=toPx(WORLD_RECT,n.x,n.y);
 assert.equal(b.player.x,x);assert.equal(b.player.y,y);
 assert.equal(b.player.tx,x);assert.equal(b.player.ty,y);
 assert.equal(b.summary().warps,1);
 assert.equal(b.stage.keeper.mercyUntil,-1);
 assert.equal(b.player.coolUntil,-Infinity);
});
test('warp lands in danger and keeps rhythm grade independent of hit',()=>{
 const hazard={id:'h',type:'block',x:n.x,y:n.y,size:.12,tWarn:.5,tHit:.9,tEnd:1.2,hazard:true};
 const b=new LabRun(fixture([hazard]),'B');
 advance(b,1);
 const r=b.tap(event(),26);
 assert.equal(r.event.rating,'PERFECT');assert.equal(r.action,'warped');
 assert.equal(b.summary().hits,1);
 assert.equal(b.summary().accuracy,1);
 assert.ok(b.stage.keeper.mercyUntil>1);
});
test('ordinary warp crosses a distant obstacle without granting immunity',()=>{
 const hazard={id:'wall',type:'block',x:.65,y:.5,size:.08,tWarn:.5,tHit:.9,tEnd:1.2,hazard:true};
 const b=new LabRun(fixture([hazard]),'B');advance(b,1);
 assert.equal(b.tap(event(),26).action,'warped');
 assert.equal(b.summary().hits,0);
 assert.equal(b.stage.keeper.mercyUntil,-1);
});
test('tap during dash scores but does not overwrite dash trajectory or cooldown',()=>{
 const b=new LabRun(fixture(),'B');advance(b,.95);
 assert.equal(b.dash(.95),true);advance(b,1);
 const pos={x:b.player.x,y:b.player.y,cool:b.player.coolUntil};
 const r=b.tap(event(),26);
 assert.equal(r.event.rating,'PERFECT');assert.equal(r.action,'dash-active');
 assert.equal(b.player.x,pos.x);assert.equal(b.player.y,pos.y);
 assert.equal(b.player.coolUntil,pos.cool);assert.equal(b.summary().warps,0);
 assert.equal(b.summary().deniedWarps,1);
});
test('clock gap and stale inputs are rejected, no missed-time skipping',()=>{
 const b=new LabRun(fixture(),'B');
 assert.equal(b.advance(.5),false);assert.equal(b.clock,0);
 advance(b,1.12);
 assert.equal(b.tap(event(1),26).status,'inactive');
 assert.equal(b.tap(event(1.12),26).status,'hit');
 advance(b,2);
 assert.equal(b.summary().complete,true);
 assert.equal(b.summary().judged,1);
 assert.equal(b.tap(event(1.2,2),26).status,'inactive');
});
test('finish marks unplayed notes, preserves source data, and is idempotent',()=>{
 const f=fixture(),before=JSON.stringify(f.notes);
 for(const mode of ['A','B']){
   const r=new LabRun(f,mode);advance(r,2);
   assert.equal(r.summary().complete,true);
   assert.equal(r.summary().counts.MISS,1);
   assert.equal(r.finish().counts.MISS,1);
 }
 assert.equal(JSON.stringify(f.notes),before);
});

test('B2 BAD still warps, does not damage integrity, and preserves next-note recovery',()=>{
 const b=new LabRun(fixture(),'B2');advance(b,.84);
 const r=b.tap(event(.84),32);
 assert.equal(r.event.rating,'BAD');assert.equal(r.action,'warped');
 assert.equal(b.summary().hits,0);assert.equal(b.summary().accuracy,.1);
 assert.equal(b.tap(event(.84,2),32).status,'ignored');
 advance(b,2);assert.equal(b.summary().complete,true);
});
test('B2 valid tap interrupts active dash without refund or inherited immunity',()=>{
 const hazard={id:'h',type:'block',x:n.x,y:n.y,size:.12,tWarn:.5,tHit:.9,tEnd:1.2,hazard:true};
 const b=new LabRun(fixture([hazard]),'B2');advance(b,.95);
 assert.equal(b.dash(.95),true);advance(b,1);
 const cool=b.player.coolUntil;
 assert.equal(b.tap(event(),32).action,'warped');
 assert.equal(b.player.coolUntil,cool);assert.ok(b.player.dashUntil<=b.stage.t);
 assert.equal(b.summary().hits,1);assert.equal(b.summary().accuracy,1);
});

import { makeFixture } from '../lab/fixture.js';
import { PointerRouter, eventAudioTime } from '../lab/input-router.js';
test('B2 all authored consecutive taps warp at full tempo, same identifier and alternating fingers',()=>{
  for(const diff of ['normal','hard']){
    const f=makeFixture(diff),run=new LabRun(f,'B2');
    const router=new PointerRouter({mode:'B2',onTap:e=>run.tap(e,60)});
    let seq=0;
    for(const n of f.notes){
      // One coherent clock sample, with a real 12ms event-delivery delay.
      const now=n.at+.012;
      advance(run,now);
      const t=eventAudioTime(1000,1012,now);
      const [x,y]=toPx(WORLD_RECT,n.x,n.y);
      const id=-(seq%2)-1;
      const result=router.down({pointerId:id,x,y,seq:seq++,audioTime:t});
      assert.equal(result.tap?.event?.id,n.id,diff+' '+n.id);
      assert.equal(result.tap?.event?.rating,'PERFECT');
      assert.equal(result.tap?.action,'warped');
      router.up(id);
    }
    advance(run,f.end);
    assert.equal(run.summary().warps,f.notes.length);
    assert.equal(run.summary().counts.MISS,0);
    assert.equal(run.summary().accuracy,1);
  }
});
test('B2 rapid same-position taps are independent even within overlapping windows',()=>{
 const notes=Array.from({length:8},(_,i)=>({...n,id:'r'+i,at:.5+i*.075,warnAt:0}));
 const b=new LabRun(fixture([],notes),'B2');
 const router=new PointerRouter({mode:'B2',onTap:e=>b.tap(e,32)});
 for(let i=0;i<notes.length;i++){
   const t=notes[i].at;advance(b,t);
   const r=router.down({...event(t,i),pointerId:-1});
   assert.equal(r.tap.event.id,notes[i].id);assert.equal(r.tap.action,'warped');router.up(-1);
 }
 assert.equal(b.summary().warps,8);assert.equal(b.summary().accuracy,1);
});
