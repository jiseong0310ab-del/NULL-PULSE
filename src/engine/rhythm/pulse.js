import {toPx} from '../../chart/geometry.js';
import {WINDOWS,grade,radius} from './timing.js';
const MAX_TAP_WINDOW=Math.max(WINDOWS.pulse[3],WINDOWS.trace[3]);
// B2.1 center priority, then absolute time, distance and stable ID.
export function pickPulse(notes,events,input,rect,traceActive=false,startIndex=0){
 if(traceActive||!input||!rect)return null;
 const {x,y,audioTime:t}=input;
 if(![x,y,t].every(Number.isFinite)||x<0||y<0||x>rect.W||y>rect.H)return null;
 const len=notes.length;
 let lo=Math.max(0,Number.isFinite(startIndex)?Math.trunc(startIndex):0);
 if(lo>=len)return null;
 const minAt=t-(MAX_TAP_WINDOW+1e-6),maxAt=t+(MAX_TAP_WINDOW+1e-6);
 let hi=len;
 while(lo<hi){
  const mid=(lo+hi)>>>1;
  if(notes[mid].at<minAt)lo=mid+1;
  else hi=mid;
 }
 let best=null;
 for(let i=lo;i<len;i++){
  const n=notes[i];
  if(n.at>maxAt)break;
  if((n.type!=='pulse'&&n.type!=='trace')||events.has(n.id)||t<n.warnAt)continue;
  const error=t-n.at,r=radius(n.type,rect),[cx,cy]=toPx(rect,n.x,n.y),dist=Math.hypot(x-cx,y-cy);
  if(dist>r||grade(n.type,error)==='MISS')continue;
  const k0=dist>r*.5?1:0,k1=Math.abs(error),k2=dist,k3=n.id;
  if(!best){best={n,error,key:[k0,k1,k2,k3]};continue;}
  const bk=best.key;
  if(k0<bk[0]||(k0===bk[0]&&(k1<bk[1]||(k1===bk[1]&&(k2<bk[2]||(k2===bk[2]&&k3<bk[3])))))){
   best={n,error,key:[k0,k1,k2,k3]};
  }
 }
 return best;
}
