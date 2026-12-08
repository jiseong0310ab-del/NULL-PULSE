import {toPx} from '../../chart/geometry.js';
import {grade,radius} from './timing.js';
// B2.1 center priority, then absolute time, distance and stable ID.
export function pickPulse(notes,events,input,rect,traceActive=false){
 const {x,y,audioTime:t}=input;
 if(![x,y,t].every(Number.isFinite)||x<0||y<0||x>rect.W||y>rect.H)return null;
 let best=null;
 for(const n of notes){
  if((n.type!=='pulse'&&n.type!=='trace')||events.has(n.id)||t<n.warnAt||traceActive)continue;
  const error=t-n.at,r=radius(n.type,rect),[cx,cy]=toPx(rect,n.x,n.y),dist=Math.hypot(x-cx,y-cy);
  if(dist>r||grade(n.type,error)==='MISS')continue;
  const key=[dist>r*.5?1:0,Math.abs(error),dist,n.id];
  if(!best||key.some((v,i)=>key.slice(0,i).every((p,j)=>p===best.key[j])&&v<best.key[i]))best={n,error,key};
 }
 return best;
}
