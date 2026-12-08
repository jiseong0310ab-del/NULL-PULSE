import test from 'node:test';
import assert from 'node:assert/strict';
import {TraceCoverage,capTraceGrade,coverageGrade,tracePosition} from '../src/engine/rhythm/trace.js';
import {arenaRect,toPx} from '../src/chart/geometry.js';
const rect=arenaRect(390,664),a={id:'a',x:.3,y:.3,at:1},b={id:'b',x:.6,y:.6,at:2};
test('coverage boundaries and timing cap',()=>{
 for(const [f,g] of [[.9,'PERFECT'],[.899,'GREAT'],[.75,'GREAT'],[.5,'GOOD'],[.25,'BAD'],[.249,'MISS']])assert.equal(coverageGrade(f),g);
 assert.equal(capTraceGrade('GOOD',1),'GOOD');assert.equal(capTraceGrade('PERFECT',.5),'GOOD');
});
test('coverage counts seconds, not sample count, and ignores unsampled gaps or duplicate ticks',()=>{
 const c=new TraceCoverage([a,b],1);
 for(let i=1;i<=100;i++){
  const t=1+i*.01,[x,y]=tracePosition(a,b,t,rect);
  if(i>25&&i<=75)continue;
  c.sample(t,.01,{x,y},{x,y},{x,y},rect);
  c.sample(t,.01,{x,y},{x,y},{x,y},rect);
 }
 assert.ok(Math.abs(c.fraction('b')-.5)<1e-8);
});
