// Bounded substep sampling of the same signed-distance geometry used by rendering.
// Not an analytic continuous collision solver: near-tangent contacts can still be missed.
// No expanded hitbox, and no sampling along a teleport. Times are song seconds.
export const MAX_SAMPLE_SEC=.001;
export const MAX_SAMPLE_PX=2;
export function segmentSamples(hazards,from,to,x0,y0,x1,y1){
 if(!(to>from))return [{t:to,x:x1,y:y1}];
 const n=Math.max(1,Math.ceil((to-from)/MAX_SAMPLE_SEC),Math.ceil(Math.hypot(x1-x0,y1-y0)/MAX_SAMPLE_PX));
 const times=new Set([to]);
 for(let i=0;i<n;i++)times.add(from+(to-from)*i/n);
 for(const h of hazards){
  if(h.tHit>from&&h.tHit<to)times.add(h.tHit);
  if(h.tEnd>from&&h.tEnd<=to)times.add(Math.max(from,h.tEnd-1e-9));
 }
 return [...times].sort((a,b)=>a-b).map(t=>{
  const u=(t-from)/(to-from);
  return {t,x:x0+(x1-x0)*u,y:y0+(y1-y0)*u};
 });
}
