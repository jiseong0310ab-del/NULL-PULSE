// Fixed-step TRACE coverage. Each segment ends at an authored scoring checkpoint.
// Missing time is never credited. Sampling uses held finger and real core, not teleport distance.
// Candidate thresholds; require owner playtest before declaring game-feel final.
import {toPx} from '../../chart/geometry.js';
import {radius} from './timing.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const COVERAGE_THRESHOLDS=Object.freeze([.90,.75,.50,.25]);
const GRADES=['PERFECT','GREAT','GOOD','BAD','MISS'];
export function coverageGrade(fraction){
 const i=COVERAGE_THRESHOLDS.findIndex(x=>fraction+1e-8>=x);
 return i<0?'MISS':GRADES[i];
}
export function capTraceGrade(timing,fraction){
 return GRADES[Math.max(GRADES.indexOf(timing),GRADES.indexOf(coverageGrade(fraction)))];
}
export function tracePosition(a,b,t,rect){
 const u=clamp((t-a.at)/(b.at-a.at),0,1);
 return toPx(rect,a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u);
}
export class TraceCoverage {
 constructor(points,started){
  this.points=points;this.last=started;this.covered=new Map();
  this.indexById=new Map();
  for(let i=0;i<points.length;i++){
   const id=points[i].id;
   if(!this.indexById.has(id))this.indexById.set(id,i);
  }
 }
 sample(t,dt,previous,core,finger,rect,valid=true){
  if(!Number.isFinite(t)||!Number.isFinite(dt)||dt<=0||t<=this.last)return;
  const from=Math.max(t-dt,this.last);this.last=t;
  if(!valid||!finger||from>=t)return;
  const r=radius('trace-point',rect);
  for(let i=1;i<this.points.length;i++){
   const a=this.points[i-1],b=this.points[i];
   if(a.at>=t)break;
   const lo=Math.max(from,a.at),hi=Math.min(t,b.at);
   if(hi<=lo)continue;
   const mid=(lo+hi)/2,[x,y]=tracePosition(a,b,mid,rect);
   const u=clamp((mid-(t-dt))/dt,0,1),cx=previous.x+(core.x-previous.x)*u,cy=previous.y+(core.y-previous.y)*u;
   if(Math.hypot(finger.x-x,finger.y-y)<=r&&Math.hypot(cx-x,cy-y)<=r){
    this.covered.set(b.id,(this.covered.get(b.id)||0)+hi-lo);
   }
  }
 }
 fraction(id){
  const i=this.indexById.get(id);
  if(i===undefined||i<1)return 0;
  return clamp((this.covered.get(id)||0)/(this.points[i].at-this.points[i-1].at),0,1);
 }
}
