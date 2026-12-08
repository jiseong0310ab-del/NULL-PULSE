import test from 'node:test';
import assert from 'node:assert/strict';
import {RhythmV2} from '../src/engine/rhythm/engine.js';
import {pickPulse} from '../src/engine/rhythm/pulse.js';
import {TraceCoverage,tracePosition} from '../src/engine/rhythm/trace.js';
import {ContactRouter} from '../src/engine/rhythm/contact-router.js';
import {bindResync} from '../src/engine/rhythm/input.js';
import {ScoreV2} from '../src/engine/rhythm/score.js';
import {WINDOWS,grade,radius} from '../src/engine/rhythm/timing.js';
import {StageRun} from '../src/engine/stage.js';
import {TempoMap} from '../src/engine/tempo-map.js';
import {arenaRect,toPx} from '../src/chart/geometry.js';

const rect=arenaRect(390,664);
const n=(id,type,at,x=.5,y=.5,extra={})=>({id,type,at,warnAt:at-.6,x,y,...extra});
const core=(x,y)=>({x,y,dashAt:-Infinity,dashUntil:-Infinity});

function naiveCombo(notes,events){
 let streak=0,peak=0,last=0;
 for(const unit of notes){
  const hit=events.get(unit.id);
  if(!hit){streak=0;continue;}
  streak=hit.rating==='MISS'||hit.rating==='BAD'?0:streak+1;
  last=streak;
  peak=Math.max(peak,streak);
 }
 return {combo:last,maxCombo:peak};
}

function naiveVisible(notes,events,first,t){
 return notes.slice(first)
  .filter(u=>!events.has(u.id)&&t>=u.warnAt&&t<=u.at+WINDOWS[u.type][3])
  .map(u=>({...u,progress:Math.min(1,Math.max(0,(t-u.warnAt)/(u.at-u.warnAt))),late:Math.max(0,t-u.at)}));
}

function naivePickPulse(notes,events,input,rRect,traceActive=false){
 const {x,y,audioTime:t}=input;
 if(![x,y,t].every(Number.isFinite)||x<0||y<0||x>rRect.W||y>rRect.H)return null;
 let best=null;
 for(const u of notes){
  if((u.type!=='pulse'&&u.type!=='trace')||events.has(u.id)||t<u.warnAt||traceActive)continue;
  const error=t-u.at,rad=radius(u.type,rRect),[cx,cy]=toPx(rRect,u.x,u.y),dist=Math.hypot(x-cx,y-cy);
  if(dist>rad||grade(u.type,error)==='MISS')continue;
  const key=[dist>rad*.5?1:0,Math.abs(error),dist,u.id];
  if(!best||key.some((v,i)=>key.slice(0,i).every((p,j)=>p===best.key[j])&&v<best.key[i]))best={n:u,error,key};
 }
 return best;
}

function createEmitter(){
 const listeners=new Map();
 return {
  addEventListener(type,fn){
   if(!listeners.has(type))listeners.set(type,new Set());
   listeners.get(type).add(fn);
  },
  removeEventListener(type,fn){
   listeners.get(type)?.delete(fn);
  },
  dispatch(type,event={}){
   for(const fn of [...(listeners.get(type)??[])])fn(event);
  },
  listenerCount(type){return listeners.get(type)?.size??0;},
 };
}

function createMockCanvas(){
 const emitter=createEmitter();
 const captures=new Set();
 return {
  ...emitter,
  getBoundingClientRect(){return {left:0,top:0,width:rect.W,height:rect.H};},
  setPointerCapture(id){captures.add(id);},
  hasPointerCapture(id){return captures.has(id);},
  releasePointerCapture(id){captures.delete(id);},
  dropCaptureSilently(id){captures.delete(id);},
 };
}

test('RhythmV2 pre-indexes indexById and groups at construction, including empty charts',()=>{
 const empty=new RhythmV2([]);
 assert.equal(empty.indexById.size,0);
 assert.equal(empty.groups.size,0);
 assert.deepEqual(empty.visible(1),[]);

 const notes=[
  n('p0','pulse',1,.3,.4),
  n('t0','trace',2,.4,.4,{group:'g1'}),
  n('t1','trace-point',2.5,.6,.4,{group:'g1'}),
  n('t2','trace-point',3.0,.7,.5,{group:'g1',sustain:false}),
  n('f0','flow',3.5,.8,.5),
  n('h0','trace',4.0,.5,.5,{group:'g2'}),
  n('h1','trace-point',5.0,.5,.5,{group:'g2',sustain:true}),
 ];
 const r=new RhythmV2(notes);
 assert.equal(r.indexById.size,notes.length);
 for(let i=0;i<notes.length;i++)assert.equal(r.indexById.get(notes[i].id),i);
 assert.equal(r.groups.size,2);
 assert.deepEqual(r.groups.get('g1'),[notes[1],notes[2],notes[3]]);
 assert.deepEqual(r.groups.get('g2'),[notes[5],notes[6]]);
});

test('RhythmV2 settle() matches naive reference calculation for monotonic, gapped, and out-of-order sequences',()=>{
 const notes=[
  n('n0','pulse',1),n('n1','pulse',2),n('n2','flow',3),n('n3','pulse',4),
  n('n4','trace',5,.5,.5,{group:'g'}),n('n5','trace-point',6,.5,.5,{group:'g'}),
  n('n6','pulse',7),n('n7','pulse',8),n('n8','flow',9),n('n9','pulse',10),
 ];

 // 1. Monotonic in-order settlement across PERFECT/GREAT/GOOD/BAD/MISS/TRACE-capped
 const inOrder=new RhythmV2(notes);
 const scoreIn=new ScoreV2({rhythm:inOrder,hazardCount:0,beatSec:.5});
 const actions=[
  [0,0,'TAP',1,null],[1,.06,'TAP',2,null],[2,-.09,'FLOW',3,null],[3,.15,'TAP',4,null],
  [4,.01,'TAP',5,null],[5,0,'TRACE',6,.8],[6,0,'TAP',7,null],[7,null,'TIMEOUT',8.3,null],
  [8,0,'FLOW',9,null],[9,-.02,'TAP',10,null],
 ];
 for(const [i,err,reason,t,cov] of actions){
  const ev=inOrder.settle(notes[i],err,reason,t,cov);
  const expected=naiveCombo(notes,inOrder.events);
  assert.equal(inOrder.combo,expected.combo);
  assert.equal(inOrder.maxCombo,expected.maxCombo);
  assert.equal(ev.combo,expected.combo);
 }
 assert.equal(inOrder.combo,2);
 assert.equal(inOrder.maxCombo,3);
 const finIn=scoreIn.finish(true);
 assert.equal(finIn.combo,2);
 assert.equal(finIn.maxCombo,3);

 // 2. Forced out-of-order settlement (including gaps, backfill bridging, BAD breaking, synthetic extra note)
 const outOrder=new RhythmV2(notes);
 const order=[
  [2,0,'FLOW',3,null],
  [5,0,'TRACE',6,1],
  [4,0,'TAP',5,null],
  [0,0,'TAP',1,null],
  [3,0,'TAP',4,null],
  [1,.05,'TAP',2,null], // bridges 0..5 into a 6-combo!
  [8,0,'FLOW',9,null],  // forward gap past 6,7 -> combo resets to 1, maxCombo stays 6
  [9,0,'TAP',10,null], // contiguous after 8 -> combo 2
  [6,0,'TAP',7,null],  // backfill
  [7,.16,'TAP',8.16,null], // BAD breaks bridge between 6 and 8..9 -> combo stays 2, maxCombo 6
 ];
 for(const [i,err,reason,t,cov] of order){
  const ev=outOrder.settle(notes[i],err,reason,t,cov);
  const expected=naiveCombo(notes,outOrder.events);
  assert.equal(outOrder.combo,expected.combo,'out-of-order combo mismatch at '+i);
  assert.equal(outOrder.maxCombo,expected.maxCombo,'out-of-order maxCombo mismatch at '+i);
  assert.equal(ev.combo,expected.combo);
 }
 // Duplicate settle returns null and synthetic note outside chart preserves exact combo
 assert.equal(outOrder.settle(notes[0],0,'TAP',1),null);
 const extraEv=outOrder.settle({id:'synthetic',type:'pulse',at:99,warnAt:98,x:.5,y:.5},0,'TAP',99);
 assert.equal(extraEv.combo,naiveCombo(notes,outOrder.events).combo);
 assert.equal(outOrder.combo,2);
 assert.equal(outOrder.maxCombo,7);

 // 3. Real StageRun out-of-order: flow collected before earlier pulse times out
 const tempo=new TempoMap({bpm:120});
 const latePulse=n('lp','pulse',1,.2,.5);
 const earlyFlow=n('ef','flow',1.1,.5,.5);
 const nextPulse=n('np','pulse',1.5,.5,.5);
 const run=new StageRun({track:{rhythmRules:'resync-1',rhythm:[latePulse,earlyFlow,nextPulse],chart:[],tempo,clearAt:2.5,endAt:3},rect,from:.8,mode:'stage'});
 const [fx,fy]=toPx(rect,earlyFlow.x,earlyFlow.y);
 run.player.x=run.player.tx=fx-40;run.player.y=run.player.ty=fy;
 while(run.t<1.09)run.step();
 run.drag(50,0);
 while(run.t<1.35)run.step();
 const expectedStage=naiveCombo(run.rhythm.notes,run.rhythm.events);
 assert.equal(run.rhythm.combo,expectedStage.combo);
 assert.equal(run.rhythm.maxCombo,expectedStage.maxCombo);
 assert.equal(run.rhythm.events.get('ef').rating,'PERFECT');
 assert.equal(run.rhythm.events.get('lp').rating,'MISS');
});

test('RhythmV2 visible(t) view pool matches naive output across sliding windows without stale key leakage',()=>{
 const notes=[
  {id:'p1',type:'pulse',at:1.0,warnAt:0.4,x:.2,y:.3,midi:60,cadence:true,intensity:1.2},
  {id:'f1',type:'flow',at:1.5,warnAt:0.9,x:.5,y:.5},
  {id:'p2',type:'pulse',at:2.0,warnAt:0.2,x:.8,y:.4}, // earlier warnAt than f1 despite later at!
  {id:'t1',type:'trace',at:2.6,warnAt:1.8,x:.4,y:.6,group:'g'},
  {id:'t2',type:'trace-point',at:3.2,warnAt:2.4,x:.6,y:.6,group:'g',sustain:false},
 ];
 const r=new RhythmV2(notes);

 const arrRef=r.visible(0.25);
 assert.equal(arrRef.length,1);
 assert.equal(arrRef[0].id,'p2');
 const p2View=arrRef[0];
 assert.deepEqual(arrRef,naiveVisible(notes,r.events,r.first,0.25));

 // Slide forward across dense steps and settle p1 midway
 for(let step=0;step<=40;step++){
  const t=step*0.1;
  if(step===10)r.settle(notes[0],0,'TAP',t);
  if(step===15)r.settle(notes[1],0,'FLOW',t);
  const view=r.visible(t);
  assert.equal(view,arrRef,'visible(t) should reuse pooled output array');
  assert.deepEqual(view,naiveVisible(notes,r.events,r.first,t),'mismatch at t='+t.toFixed(2));
  for(const item of view){
   if(item.id==='p2')assert.equal(item,p2View,'view pool should reuse per-note wrapper object');
   if(item.id==='f1'){
    assert.equal('cadence' in item,false);
    assert.equal('midi' in item,false);
    assert.equal('sustain' in item,false);
   }
  }
 }

 assert.deepEqual(r.visible(NaN),[]);
 assert.deepEqual(r.visible(-Infinity),[]);
 assert.deepEqual(r.visible(Infinity),[]);
});

test('pickPulse handles startIndex, dense charts, simultaneous chords, and exact timing/radius boundaries',()=>{
 const dense=[];
 for(let i=0;i<3000;i++)dense.push(n('d'+i,'pulse',i*0.05,(i%10)/10,.5));
 // Add a simultaneous chord at t=100.0 with inner-vs-outer radius and ID tie-break
 const chordAt=100.0;
 const chordIndex=dense.findIndex(u=>u.at>=chordAt);
 const cA=n('c-outer-exact','pulse',chordAt,.50,.50); // exact time, outer radius
 const cB=n('c-inner-early','pulse',chordAt+.02,.52,.50); // slight error, inner 50% radius -> wins!
 const cC=n('c-inner-tie-b','pulse',chordAt+.02,.52,.50);
 const cD=n('c-inner-tie-a','pulse',chordAt+.02,.52,.50);
 dense.splice(chordIndex,0,cA,cB,cC,cD);
 // Ensure monotonic `at` ordering for chord test
 dense.sort((a,b)=>a.at-b.at||(a.id<b.id?-1:1));

 const events=new Map();
 for(let i=0;i<chordIndex;i++)events.set(dense[i].id,{id:dense[i].id});

 // Tap near cB/cC/cD center (within inner 50% of cB/cC/cD, outside inner 50% of cA if shifted)
 const [tx,ty]=toPx(rect,.53,.50);
 const rPulse=radius('pulse',rect);
 const [ax]=toPx(rect,.50,.50);
 // Verify geometry assumption: tap is inside rPulse for cA, outside .5*rPulse for cA if delta > .5*rPulse, or test explicit chord
 assert.ok(Math.abs(tx-ax)<rPulse);

 const chordNotes=[
  n('z-outer-exact','pulse',10,.5,.5),
  n('a-inner-slight','pulse',10.02,.5+.075,.5), // tap at .5+.075 puts outer-exact at .075*W > 0.5*rPulse!
 ];
 const [tapX,tapY]=toPx(rect,.5+.07,.5);
 const hit1=pickPulse(chordNotes,new Map(),{x:tapX,y:tapY,audioTime:10},rect,false,0);
 const naive1=naivePickPulse(chordNotes,new Map(),{x:tapX,y:tapY,audioTime:10},rect,false);
 assert.equal(hit1.n.id,naive1.n.id);
 assert.equal(hit1.n.id,'a-inner-slight');

 // Exact boundary checks: ±0.18s BAD vs ±0.180001s MISS, and warnAt boundary
 const bNotes=[n('b0','pulse',10,.5,.5)];
 const [bx,by]=toPx(rect,.5,.5);
 assert.equal(pickPulse(bNotes,new Map(),{x:bx,y:by,audioTime:10.18},rect,false,0)?.n.id,'b0');
 assert.equal(pickPulse(bNotes,new Map(),{x:bx,y:by,audioTime:9.82},rect,false,0)?.n.id,'b0');
 assert.equal(pickPulse(bNotes,new Map(),{x:bx,y:by,audioTime:10.18001},rect,false,0),null);
 assert.equal(pickPulse(bNotes,new Map(),{x:bx,y:by,audioTime:9.399},rect,false,0),null); // before warnAt=9.4

 // Dense array check with startIndex matching naive reference
 const [dx,dy]=toPx(rect,.52,.50);
 for(const t of [99.85,100.0,100.02,100.18,149.95]){
  const input={x:dx,y:dy,audioTime:t};
  const got=pickPulse(dense,events,input,rect,false,chordIndex);
  const exp=naivePickPulse(dense,events,input,rect,false);
  assert.deepEqual(got?.n.id??null,exp?.n.id??null);
  assert.equal(got?.error,exp?.error);
 }

 // traceActive suppresses pulse pick, out-of-bounds startIndex returns null
 assert.equal(pickPulse(dense,events,{x:dx,y:dy,audioTime:100},rect,true,chordIndex),null);
 assert.equal(pickPulse(dense,events,{x:dx,y:dy,audioTime:100},rect,false,dense.length),null);

 // RhythmV2._pulseCursor skips leading flow notes without skipping simultaneous chord notes
 const mixed=[
  n('f0','flow',1,.2,.5),
  n('p0','pulse',1.1,.5,.5),
  n('p1','pulse',1.1,.7,.5),
 ];
 const rv2=new RhythmV2(mixed);
 const [p1x,p1y]=toPx(rect,.7,.5);
 const [p0x,p0y]=toPx(rect,.5,.5);
 assert.equal(rv2.down({x:p1x,y:p1y,audioTime:1.1,seq:0,pointerId:1},rect,1.1).id,'p1');
 assert.equal(rv2._pulseCursor,1); // still points at unsettled p0 (skipped f0!)
 assert.equal(rv2.down({x:p0x,y:p0y,audioTime:1.1,seq:1,pointerId:1},rect,1.1).id,'p0');
});

test('TraceCoverage uses indexById lookup for multi-segment chains and unknown/head queries',()=>{
 const pts=[
  {id:'p0',x:.2,y:.2,at:1},
  {id:'p1',x:.4,y:.2,at:2},
  {id:'p2',x:.6,y:.4,at:3},
  {id:'p3',x:.8,y:.4,at:4},
 ];
 const cov=new TraceCoverage(pts,1);
 assert.equal(cov.indexById.get('p0'),0);
 assert.equal(cov.indexById.get('p3'),3);
 assert.equal(cov.fraction('missing'),0);
 assert.equal(cov.fraction('p0'),0);

 // Sample segment 1 fully (1..2) and segment 2 halfway (2..2.5), skip 2.5..3.0, cover 3..3.8
 for(let i=1;i<=300;i++){
  const t=1+i*0.01;
  if(t>2.5&&t<=3.0)continue;
  let a=pts[0],b=pts[1];
  if(t>2&&t<=3){a=pts[1];b=pts[2];}
  else if(t>3){a=pts[2];b=pts[3];}
  const [x,y]=tracePosition(a,b,t,rect);
  cov.sample(t,0.01,{x,y},{x,y},{x,y},rect,true);
 }
 assert.ok(Math.abs(cov.fraction('p1')-1)<1e-8);
 assert.ok(Math.abs(cov.fraction('p2')-.5)<1e-8);
 assert.ok(Math.abs(cov.fraction('p3')-1)<1e-8);
});

test('ContactRouter filters iOS micro-jitter while preserving slow continuous drags and trace lock',()=>{
 const log=[];
 let response=null,trace=false;
 const router=new ContactRouter({
  down:e=>{log.push(['down',e.pointerId,e.seq]);return response;},
  traceMove:e=>{log.push(['traceMove',e.x,e.y]);return trace;},
  traceActive:()=>trace,
  drag:(dx,dy)=>log.push(['drag',dx,dy]),
  release:()=>log.push(['release']),
  releasePointer:id=>log.push(['end',id]),
  resetTrace:()=>{trace=false;log.push(['reset']);},
 });

 // 1. Stationary jitter during active drag emits zero drag deltas
 router.start(-1,{x:100,y:100},1.0);
 router.move(-1,{x:100.8,y:99.4},1.01);
 router.move(-1,{x:99.2,y:100.7},1.02);
 router.move(-1,{x:100.4,y:100.2},1.03);
 assert.deepEqual(log,[['down',-1,0]]);

 // 2. Slow continuous drag accumulates cleanly against anchor without dropping motion
 router.move(-1,{x:100.9,y:100},1.04); // < 1.5
 router.move(-1,{x:101.8,y:100},1.05); // 1.8 >= 1.5 -> emits drag(1.8, 0)
 const lastDrag=log.at(-1);
 assert.equal(lastDrag[0],'drag');
 assert.ok(Math.abs(lastDrag[1]-1.8)<1e-12);
 assert.equal(lastDrag[2],0);
 router.end(-1);

 // 3. Stationary multi-touch: trace holds lock while second idle finger jitters; releasing trace leaves idle finger jitter suppressed
 log.length=0;
 response={action:'trace'};trace=true;
 router.start(-1,{x:200,y:200},2.0);
 response=null;
 router.start(-2,{x:50,y:50},2.01);
 assert.equal(router.owner,-1);
 assert.equal(router.contacts.get(-2).role,'idle');
 // Sub-threshold jitter on trace finger and idle finger
 router.move(-1,{x:200.6,y:199.5},2.02);
 router.move(-2,{x:50.9,y:49.5},2.02);
 assert.equal(log.filter(x=>x[0]==='traceMove'||x[0]==='drag').length,0);
 assert.equal(router.owner,-1);
 // Trace finger lifts; idle finger jitter still must NOT hijack ownership or emit micro-drags
 router.end(-1);
 trace=false;
 assert.equal(router.owner,null);
 router.move(-2,{x:50.8,y:50.5},2.05);
 assert.equal(router.owner,null);
 assert.equal(log.some(x=>x[0]==='drag'),false);
 // Intentional move (> 1.5px) takes over cleanly
 router.move(-2,{x:54,y:50},2.06);
 assert.equal(router.owner,-2);
 assert.deepEqual(log.at(-1),['drag',4,0]);
});

test('ContactRouter isolates rapid pointerId reuse across frames via seq/generation tokens',()=>{
 const log=[];
 const router=new ContactRouter({
  down:e=>{log.push(['down',e.pointerId,e.seq]);return null;},
  traceMove:()=>false,
  traceActive:()=>false,
  drag:(dx,dy)=>log.push(['drag',dx,dy]),
  release:()=>log.push(['release']),
  releasePointer:id=>log.push(['end',id]),
  resetTrace:()=>log.push(['reset']),
 });

 assert.equal(router.start(1,{x:10,y:10},1.0),true);
 const tok0=router.contactToken(1);
 assert.deepEqual(tok0,{generation:0,seq:0});
 router.end(1,tok0);

 // Immediate reuse of pointerId=1 on next frame
 assert.equal(router.start(1,{x:80,y:80},1.016),true);
 const tok1=router.contactToken(1);
 assert.deepEqual(tok1,{generation:0,seq:1});

 // Stale token or stale timestamp from contact #0 cannot move or end contact #1
 assert.equal(router.move(1,{x:90,y:80},1.02,tok0),false);
 assert.equal(router.move(1,{x:90,y:80},1.01),false);
 assert.equal(router.end(1,tok0),false);
 assert.equal(router.contacts.has(1),true);

 // After reset(), generation increments and tok1 cannot touch a newly started contact #2
 router.reset();
 assert.equal(router.start(1,{x:20,y:20},2.0),true);
 const tok2=router.contactToken(1);
 assert.deepEqual(tok2,{generation:1,seq:2});
 assert.equal(router.end(1,tok1),false);
 assert.equal(router.move(1,{x:30,y:20},2.01,tok1),false);
 assert.equal(router.move(1,{x:30,y:20},2.01,tok2),true);
 assert.deepEqual(log.at(-1),['drag',10,0]);
});

test('bindResync handles pointercancel, touchcancel, lostpointercapture, blur, visibilitychange, contextmenu, and rapid ID reuse',()=>{
 const canvas=createMockCanvas();
 const win=createEmitter();
 const doc=createEmitter();
 doc.hidden=false;
 doc.visibilityState='visible';

 let traceLocked=false;
 const traceNotes=[
  n('h','trace',1,.5,.5,{group:'g'}),
  n('t','trace-point',2,.5,.5,{group:'g',sustain:true}),
 ];
 const rhythm=new RhythmV2(traceNotes);
 let nowT=1.0;
 const events=[];

 const reset=bindResync(canvas,{
  window:win,
  document:doc,
  snapshot:()=>nowT,
  down:e=>{
   const res=rhythm.down(e,rect,nowT);
   if(res?.action==='trace')traceLocked=true;
   events.push(['down',e.pointerId,res?.action??null]);
   return res;
  },
  traceMove:e=>rhythm.traceMove(e),
  traceActive:id=>rhythm.trace?.pointerId===id,
  drag:(dx,dy)=>events.push(['drag',dx,dy]),
  release:()=>events.push(['release']),
  releasePointer:id=>{rhythm.release(id);traceLocked=rhythm.trace?.pointerId!=null;events.push(['releasePointer',id]);},
  resetTrace:()=>{rhythm.resetInput();traceLocked=false;events.push(['resetTrace']);},
 });

 const [hx,hy]=toPx(rect,.5,.5);

 // 1. Touch trace -> touchcancel releases cleanly with no phantom MISS
 canvas.dispatch('touchstart',{
  timeStamp:100,
  preventDefault(){},
  touches:[{identifier:0,clientX:hx,clientY:hy}],
  changedTouches:[{identifier:0,clientX:hx,clientY:hy}],
 });
 assert.equal(rhythm.trace?.pointerId,-1);
 assert.equal(traceLocked,true);
 canvas.dispatch('touchcancel',{
  timeStamp:110,
  preventDefault(){},
  touches:[],
  changedTouches:[{identifier:0,clientX:hx,clientY:hy}],
 });
 assert.equal(rhythm.trace?.pointerId,null);
 assert.equal(rhythm.events.size,1); // head settled only, NO phantom miss on tail

 // 2. Regrab via touch, then window blur releases trace cleanly
 nowT=1.2;
 canvas.dispatch('touchstart',{
  timeStamp:120,
  preventDefault(){},
  touches:[{identifier:0,clientX:hx,clientY:hy}],
  changedTouches:[{identifier:0,clientX:hx,clientY:hy}],
 });
 assert.equal(rhythm.trace?.pointerId,-1);
 win.dispatch('blur',{});
 assert.equal(rhythm.trace?.pointerId,null);
 assert.equal(events.at(-1)[0],'resetTrace');

 // 3. Regrab again, then document visibilitychange (visible ignored, hidden resets)
 nowT=1.3;
 canvas.dispatch('touchstart',{
  timeStamp:130,
  preventDefault(){},
  touches:[{identifier:0,clientX:hx,clientY:hy}],
  changedTouches:[{identifier:0,clientX:hx,clientY:hy}],
 });
 assert.equal(rhythm.trace?.pointerId,-1);
 doc.hidden=false;doc.visibilityState='visible';
 doc.dispatch('visibilitychange',{});
 assert.equal(rhythm.trace?.pointerId,-1);
 doc.hidden=true;doc.visibilityState='hidden';
 doc.dispatch('visibilitychange',{});
 assert.equal(rhythm.trace?.pointerId,null);

 // 4. contextmenu prevents default and releases active pointer contacts
 doc.hidden=false;doc.visibilityState='visible';
 nowT=1.4;
 canvas.dispatch('pointerdown',{pointerType:'mouse',button:0,pointerId:7,clientX:hx,clientY:hy,timeStamp:140,preventDefault(){}});
 assert.equal(rhythm.trace?.pointerId,7);
 assert.equal(canvas.hasPointerCapture(7),true);
 let prevented=false;
 canvas.dispatch('contextmenu',{preventDefault(){prevented=true;}});
 assert.equal(prevented,true);
 assert.equal(rhythm.trace?.pointerId,null);
 assert.equal(canvas.hasPointerCapture(7),false);

 // 5. Rapid pointerId reuse: pointerup -> pointerdown(same id) -> delayed lostpointercapture from #1 does NOT kill #2
 nowT=1.5;
 canvas.dispatch('pointerdown',{pointerType:'mouse',button:0,pointerId:5,clientX:10,clientY:10,timeStamp:150,preventDefault(){}});
 canvas.dispatch('pointerup',{pointerType:'mouse',pointerId:5,clientX:10,clientY:10,timeStamp:155});
 nowT=1.51;
 canvas.dispatch('pointerdown',{pointerType:'mouse',button:0,pointerId:5,clientX:hx,clientY:hy,timeStamp:160,preventDefault(){}});
 assert.equal(rhythm.trace?.pointerId,5);
 // Delayed lostpointercapture arrives while #2 holds capture
 canvas.dispatch('lostpointercapture',{pointerType:'mouse',pointerId:5});
 assert.equal(rhythm.trace?.pointerId,5,'delayed lostpointercapture must not kill newly reused pointerId');
 // Genuine lostpointercapture when capture is actually lost DOES release contact #2
 canvas.dropCaptureSilently(5);
 canvas.dispatch('lostpointercapture',{pointerType:'mouse',pointerId:5});
 assert.equal(rhythm.trace?.pointerId,null);

 // 6. pointercancel cleanly releases active pointer; touchstart recovers from dropped touchend with same Touch.identifier
 nowT=1.6;
 canvas.dispatch('pointerdown',{pointerType:'mouse',button:0,pointerId:9,clientX:hx,clientY:hy,timeStamp:170,preventDefault(){}});
 assert.equal(rhythm.trace?.pointerId,9);
 canvas.dispatch('pointercancel',{pointerType:'mouse',pointerId:9});
 assert.equal(rhythm.trace?.pointerId,null);

 // Orphaned touchstart recovery when iOS drops touchend and reuses identifier=3
 nowT=1.7;
 canvas.dispatch('touchstart',{
  timeStamp:180,preventDefault(){},
  touches:[{identifier:3,clientX:hx,clientY:hy}],
  changedTouches:[{identifier:3,clientX:hx,clientY:hy}],
 });
 assert.equal(rhythm.trace?.pointerId,-4);
 // Re-press identifier=3 without intervening touchend
 nowT=1.75;
 canvas.dispatch('touchstart',{
  timeStamp:190,preventDefault(){},
  touches:[{identifier:3,clientX:hx,clientY:hy}],
  changedTouches:[{identifier:3,clientX:hx,clientY:hy}],
 });
 assert.equal(rhythm.trace?.pointerId,-4);

 // Verify destroy() detaches all listeners cleanly
 reset.destroy();
 assert.equal(win.listenerCount('blur'),0);
 assert.equal(doc.listenerCount('visibilitychange'),0);
 assert.equal(canvas.listenerCount('contextmenu'),0);
});
