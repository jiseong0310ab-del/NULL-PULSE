// Pure pointer ownership for A/B lab. DOM capture and audio transport are separate adapters.
import { WORLD } from './world.js';

const validPoint = e => !!e && Number.isSafeInteger(e.pointerId) &&
  Number.isFinite(e.x) && Number.isFinite(e.y) &&
  e.x>=0 && e.x<=WORLD.width && e.y>=0 && e.y<=WORLD.height;
const noop=()=>{};

/** Map a high-resolution browser event timestamp to audible song seconds.
 * Reject stale/future or invalid events rather than invent a timing grade.
 * Epoch-based browser timestamps are normalized only with an explicit time origin.
 */
export function eventAudioTime(stamp, wallNow, audibleNow, {timeOrigin,maxLag=.1}={}) {
  if(![stamp,wallNow,audibleNow,maxLag].every(Number.isFinite)||maxLag<0)return null;
  if(stamp>1e12){
    if(!Number.isFinite(timeOrigin))return null;
    stamp-=timeOrigin;
  }
  const lag=(wallNow-stamp)/1000;
  if(lag < -.002 || lag > maxLag+1e-9)return null;
  return audibleNow-Math.max(0,lag);
}

export class PointerRouter {
  constructor({mode,onTap=noop,onMove=noop,onRelease=noop,dragThreshold=8}){
    if(!['A','B','B2'].includes(mode)||!Number.isFinite(dragThreshold)||dragThreshold<0)throw new RangeError('Invalid pointer router options');
    Object.assign(this,{mode,onTap,onMove,onRelease,dragThreshold});
    this.pointers=new Map();
    this.motionOwner=null;
  }
  down(e){
    if(!validPoint(e)||!Number.isSafeInteger(e.seq)||e.seq<0||!Number.isFinite(e.audioTime))return {status:'invalid'};
    if(this.pointers.has(e.pointerId))return {status:'duplicate-pointer'};
    const tap=this.mode!=='A'?this.onTap(e):null;
    const hit=tap?.status==='hit';
    const role=hit?'tap':this.motionOwner===null?'move':'idle';
    this.pointers.set(e.pointerId,{role,x:e.x,y:e.y,originX:e.x,originY:e.y});
    if(role==='move')this.motionOwner=e.pointerId;
    return {status:role,tap};
  }
  move(e){
    if(!validPoint(e))return {status:'invalid'};
    const p=this.pointers.get(e.pointerId);
    if(!p)return {status:'unknown'};
    if(p.role==='tap' && this.motionOwner===null &&
       Math.hypot(e.x-p.originX,e.y-p.originY)>=this.dragThreshold){
      // Deliberate transition: discard the first displacement so a tap never jerks the core.
      p.role='move';this.motionOwner=e.pointerId;p.x=e.x;p.y=e.y;
      return {status:'promoted'};
    }
    const dx=e.x-p.x,dy=e.y-p.y;p.x=e.x;p.y=e.y;
    if(p.role==='move' && this.motionOwner===e.pointerId && (dx||dy)){
      this.onMove(dx,dy,e);
      return {status:'move',dx,dy};
    }
    return {status:p.role};
  }
  up(pointerId){
    const p=this.pointers.get(pointerId);
    if(!p)return false;
    this.pointers.delete(pointerId);
    if(this.motionOwner===pointerId){this.motionOwner=null;this.onRelease();}
    return true;
  }
  cancel(pointerId){return this.up(pointerId);}
  reset(){
    const hadOwner=this.motionOwner!==null;
    this.pointers.clear();this.motionOwner=null;
    if(hadOwner)this.onRelease();
  }
}
