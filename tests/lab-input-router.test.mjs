import test from 'node:test';
import assert from 'node:assert/strict';
import { PointerRouter,eventAudioTime } from '../lab/input-router.js';
const p=(pointerId,x=100,y=100,seq=pointerId)=>({pointerId,x,y,seq,audioTime:1});
test('A uses one relative drag owner, does not call tap judge',()=>{
  let taps=0,release=0,moves=[];
  const r=new PointerRouter({mode:'A',onTap:()=>{taps++;},onMove:(x,y)=>moves.push([x,y]),onRelease:()=>release++});
  assert.equal(r.down(p(1)).status,'move');
  assert.equal(r.down(p(2)).status,'idle');
  r.move(p(2,140));r.move(p(1,120,110));
  assert.deepEqual(moves,[[20,10]]);
  assert.equal(taps,0);
  r.up(2);assert.equal(release,0);
  r.up(1);assert.equal(release,1);
});
test('B taps immediately even while a separate finger owns movement',()=>{
  const hits=[],moves=[];
  const r=new PointerRouter({mode:'B',onTap:e=>{hits.push(e.seq);return {status:e.x===100?'hit':'ignored'};},onMove:(x,y)=>moves.push([x,y])});
  assert.equal(r.down(p(1,200)).status,'move');
  assert.equal(r.down(p(2,100)).status,'tap');
  r.move(p(2,130));r.move(p(1,210));
  assert.deepEqual(hits,[1,2]);assert.deepEqual(moves,[[10,0]]);
  assert.equal(r.motionOwner,1);
});
test('tap can deliberately become drag, no first-displacement jerk',()=>{
  const moves=[],r=new PointerRouter({mode:'B',onTap:()=>({status:'hit'}),onMove:(x,y)=>moves.push([x,y])});
  r.down(p(1));
  assert.equal(r.move(p(1,105)).status,'tap');
  assert.equal(r.move(p(1,108)).status,'promoted');
  assert.deepEqual(moves,[]);
  r.move(p(1,111,104));assert.deepEqual(moves,[[3,4]]);
});
test('duplicate active pointer ignored; cancellation/reset releases ownership only once',()=>{
  let n=0,taps=0;
  const r=new PointerRouter({mode:'B',onTap:()=>{taps++;return {status:'ignored'};},onRelease:()=>n++});
  assert.equal(r.down(p(1)).status,'move');
  assert.equal(r.down(p(1,100,100,2)).status,'duplicate-pointer');
  assert.equal(taps,1);
  assert.equal(r.cancel(1),true);assert.equal(n,1);
  assert.equal(r.cancel(1),false);r.reset();assert.equal(n,1);
  assert.equal(r.down(p(1,100,100,3)).status,'move');
  r.reset();assert.equal(n,2);assert.equal(r.pointers.size,0);
});
test('invalid and out-of-world input cannot create a pointer role',()=>{
  const r=new PointerRouter({mode:'B'});
  assert.equal(r.down(p(1,NaN)).status,'invalid');
  assert.equal(r.down(p(1,-1)).status,'invalid');
  assert.equal(r.down({...p(1),audioTime:Infinity}).status,'invalid');
  assert.equal(r.move(p(1)).status,'unknown');
  assert.equal(r.pointers.size,0);
});
test('timestamp maps to audible clock without granting synthetic accuracy for stale events',()=>{
  assert.ok(Math.abs(eventAudioTime(950,1000,4)-3.95)<1e-12);
  assert.ok(Math.abs(eventAudioTime(900,1000,4)-3.9)<1e-12);
  assert.equal(eventAudioTime(899,1000,4),null);
  assert.equal(eventAudioTime(1003,1000,4),null);
  assert.equal(eventAudioTime(NaN,1000,4),null);
  const origin=1700000000000;
  assert.ok(Math.abs(eventAudioTime(origin+950,1000,4,{timeOrigin:origin})-3.95)<1e-12);
  assert.equal(eventAudioTime(origin+950,1000,4),null);
});

test('B2 routes direct taps and free drag independently',()=>{
 const r=new PointerRouter({mode:'B2',onTap:()=>({status:'hit'})});
 assert.equal(r.down(p(1)).status,'tap');
 assert.equal(r.down(p(2)).status,'tap');
 assert.equal(r.motionOwner,null);
});
