import test from 'node:test';
import assert from 'node:assert/strict';
import {ScoreV2} from '../src/engine/rhythm/score.js';
import {RhythmV2} from '../src/engine/rhythm/engine.js';
import {StageRun,SIM_STEP} from '../src/engine/stage.js';
import {arenaRect,toPx,hazardDistance,CORE} from '../src/chart/geometry.js';
import {TempoMap} from '../src/engine/tempo-map.js';
import {segmentSamples} from '../src/engine/rhythm/sweep.js';
const rect=arenaRect(390,664),tempo=new TempoMap({bpm:120}),[x,y]=toPx(rect,.5,.5);
const block={id:'b',type:'block',hazard:true,x:.5,y:.5,size:.005,tWarn:.8,tHit:1,tEnd:2};
const make=()=>new ScoreV2({rhythm:new RhythmV2([]),hazardCount:1,beatSec:.5,geometryClock:tempo});
test('crossing a thin block between two safe endpoints registers exactly one hit',()=>{
 const s=make();
 assert.ok(hazardDistance(block,rect,x-20,y,1,tempo)>CORE);
 assert.ok(hazardDistance(block,rect,x+20,y,1+SIM_STEP,tempo)>CORE);
 const out=s.stepSegment([block],rect,x-20,y,x+20,y,1,1+SIM_STEP,-1,-1);
 assert.equal(out.filter(e=>e.kind==='hit').length,1);assert.equal(s.hits,1);
 assert.equal(s.stepSegment([block],rect,x,y,x,y,1.01,1.02,-1,-1).length,0);
});
test('short-lived hazard activates and ends inside a tick, without phantom hit before start',()=>{
 const h={...block,tHit:1.0011,tEnd:1.0012},s=make();
 assert.equal(s.stepSegment([h],rect,x,y,x,y,1,1+SIM_STEP,-1,-1).filter(e=>e.kind==='hit').length,1);
 assert.equal(make().stepSegment([h],rect,x,y,x,y,1,1+SIM_STEP,-1,-1,1.003).length,0);
});
test('dash immunity holds during the sweep but ends at the exact sampled endpoint',()=>{
 const s=make();
 assert.equal(s.stepSegment([block],rect,x-20,y,x+20,y,1,1+SIM_STEP,1,1.1).filter(e=>e.kind==='hit').length,0);
 assert.equal(s.hits,0);
 assert.equal(s.stepSegment([block],rect,x,y,x,y,1.1,1.104,1,1.1).filter(e=>e.kind==='hit').length,1);
});
test('sliding laser crosses stationary core between safe endpoints',()=>{
 // A sliding laser is a simpler direct crossing: its anchor travels horizontally.
 const l={id:'l',type:'laser',hazard:true,x:.3,y:.5,angles:[90],width:2,slide:{dx:.4,dy:0},tHit:1,tEnd:1+SIM_STEP};
 assert.ok(hazardDistance(l,rect,x,y,1,tempo)>CORE);assert.ok(hazardDistance(l,rect,x,y,l.tEnd,tempo)>CORE);
 assert.equal(make().stepSegment([l],rect,x,y,x,y,1,l.tEnd,-1,-1).filter(e=>e.kind==='hit').length,1);
});
test('warp only tests its landing, never the skipped hazard',()=>{
 const note={id:'n',type:'pulse',at:1,warnAt:.5,x:.85,y:.5};
 const h={...block,x:.675,tHit:.9};
 const r=new StageRun({track:{rhythmRules:'resync-1',rhythm:[note],chart:[h],tempo,clearAt:2,endAt:2},rect,from:0,mode:'stage'});
 while(r.t+SIM_STEP<=1+1e-9)r.step();
 const [px,py]=toPx(rect,note.x,note.y);
 assert.equal(r.tap({x:px,y:py,audioTime:1,seq:1,pointerId:1}).rating,'PERFECT');
 assert.equal(r.keeper.hits,0);
});
test('samples bound temporal and spatial separation and preserve exact endpoints',()=>{
 const a=segmentSamples([],1,1.004,0,0,20,0);
 assert.deepEqual(a[0],{t:1,x:0,y:0});assert.deepEqual(a.at(-1),{t:1.004,x:20,y:0});
 for(let i=1;i<a.length;i++){assert.ok(a[i].t-a[i-1].t<=.001+1e-9);assert.ok(a[i].x-a[i-1].x<=2+1e-9);}
});

test('rotating laser crossing and sliding gate are sampled by relative hazard travel',()=>{
 const l={id:'rotate',type:'laser',hazard:true,x:.15,y:.5,angles:[-80],sweep:160,width:2,tHit:1,tEnd:1+SIM_STEP};
 assert.ok(hazardDistance(l,rect,x,y,1,tempo)>CORE);
 assert.ok(hazardDistance(l,rect,x,y,l.tEnd,tempo)>CORE);
 assert.equal(make().stepSegment([l],rect,x,y,x,y,1,l.tEnd,-1,-1).filter(e=>e.kind==='hit').length,1);
 const g={id:'gate',type:'gate',hazard:true,axis:'x',x:.5,y:.5,gap:.5,gapEnd:.95,open:.2,width:10,tHit:1,tEnd:2};
 assert.equal(make().stepSegment([g],rect,x,y,x,y,1,1.004,-1,-1).filter(e=>e.kind==='hit').length,0);
});
test('dash expiry and stage start are exact collision boundaries inside a tick',()=>{
 const h={...block,tHit:1,tEnd:1.0025};
 assert.equal(make().stepSegment([h],rect,x,y,x,y,1,1.004,1,1.0021).filter(e=>e.kind==='hit').length,1);
 assert.equal(make().stepSegment([h],rect,x,y,x,y,1,1.004,1,1.003).filter(e=>e.kind==='hit').length,0);
});
