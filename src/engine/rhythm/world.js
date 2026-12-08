// Canonical movement metric for V2. Positions/rendering remain in CSS pixels.
// Reference playable rectangle = 366 x 521 (390 x 664 field). Do not confuse
// this with an assertion of device-independent hitboxes or human reach.
export const WORLD_W=366,WORLD_H=521;
export const WALK_WORLD=580,DASH_WORLD=WORLD_W*2.05,QUEUE_WORLD=72,DRAG_GAIN=1.25;
export const scaleX=r=>Math.max(1,r.w)/WORLD_W;
export const scaleY=r=>Math.max(1,r.h)/WORLD_H;
export const worldDistance=(r,dx,dy)=>Math.hypot(dx/scaleX(r),dy/scaleY(r));
export function worldDelta(r,dx,dy,maxDistance){
 const length=worldDistance(r,dx,dy);
 const k=length>0?Math.min(1,Math.max(0,maxDistance)/length):0;
 return [dx*k,dy*k];
}
export function worldDirection(r,dx,dy,distance){
 const length=worldDistance(r,dx,dy);
 const k=length>0?distance/length:0;
 return [dx*k,dy*k];
}
export function worldPointDistance(a,b){return Math.hypot((b.x-a.x)*WORLD_W,(b.y-a.y)*WORLD_H);}
