// Bounded temporal/spatial sampling of the renderer's signed-distance geometry.
// Not an analytic continuous collision solver. Extremely fast or tangent contacts
// can still evade a finite sample budget. Warps never use this path.
import {elapsedBeats,laserAnchor} from '../../chart/geometry.js';
export const MAX_SAMPLE_SEC=.001;
export const MAX_SAMPLE_PX=2;
export const MAX_SUBDIVISIONS=512;
const RAD=Math.PI/180;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// Conservative travel estimates over the active slice; rotating lasers use the
// farthest player-to-anchor distance, not just movement of the anchor itself.
export function hazardTravel(h,rect,lo,hi,clock,x0,y0,x1,y1){
 if(!rect||!(hi>lo))return 0;
 const span=h.tEnd-h.tHit,u=span>0?(hi-lo)/span:0;
 switch(h.type){
  case 'block':return h.move?Math.hypot(h.move.dx*rect.w,h.move.dy*rect.h)*elapsedBeats(clock,lo,hi):0;
  case 'laser':{
   const a=laserAnchor(h,rect,lo),b=laserAnchor(h,rect,hi);
   const r=Math.max(...[a,b].flatMap(([x,y])=>[Math.hypot(x-x0,y-y0),Math.hypot(x-x1,y-y1)]));
   return Math.hypot(b[0]-a[0],b[1]-a[1])+r*Math.abs(h.sweep??0)*RAD*u;
  }
  case 'gate':return Math.abs((h.gapEnd??h.gap)-h.gap)*(h.axis==='x'?rect.w:rect.h)*u;
  case 'orb':return Math.min(rect.w,rect.h)*(Math.abs(h.r1-h.r0)+Math.max(Math.abs(h.r0),Math.abs(h.r1))*Math.abs(h.turn)*RAD)*u;
  case 'ring':return Math.abs(h.r0)*Math.hypot(rect.w,rect.h)*u;
  default:return 0;
 }
}
export function segmentSamples(hazards,from,to,x0,y0,x1,y1,{rect,clock=.5,boundaries=[]}={}){
 if(!(to>from))return [{t:to,x:x1,y:y1}];
 const distance=Math.hypot(x1-x0,y1-y0),times=new Set([to]);
 const insert=(lo,hi,travel)=>{
  const n=clamp(Math.max(1,Math.ceil((hi-lo)/MAX_SAMPLE_SEC),Math.ceil(travel/MAX_SAMPLE_PX)),1,MAX_SUBDIVISIONS);
  for(let i=0;i<=n;i++)times.add(i===n?hi:lo+(hi-lo)*i/n);
 };
 insert(from,to,distance);
 for(const h of hazards){
  const lo=Math.max(from,h.tHit),hi=Math.min(to,h.tEnd);
  if(hi<=lo)continue;
  const end=h.tEnd<=to?Math.max(lo,hi-1e-9):hi;
  insert(lo,end,distance*(end-lo)/(to-from)+hazardTravel(h,rect,lo,end,clock,x0,y0,x1,y1));
 }
 for(const t of boundaries)if(t>=from&&t<=to)times.add(t);
 return [...times].sort((a,b)=>a-b).map(t=>{
  const u=(t-from)/(to-from);
  return {t,x:x0+(x1-x0)*u,y:y0+(y1-y0)*u};
 });
}
