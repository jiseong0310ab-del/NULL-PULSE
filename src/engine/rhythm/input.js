// Production V2 native touch adapter. One audio-clock snapshot per contact event.
import {ContactRouter} from './contact-router.js';
export function eventAudioTime(stamp,wallNow,audibleNow,timeOrigin){
 if(![stamp,wallNow,audibleNow].every(Number.isFinite))return null;
 if(stamp>1e12){if(!Number.isFinite(timeOrigin))return null;stamp-=timeOrigin;}
 const lag=(wallNow-stamp)/1000;
 if(lag<-.002||lag>.1+1e-9)return null;
 return audibleNow-Math.max(0,lag);
}
export function bindResync(canvas,actions){
 const {snapshot}=actions,router=new ContactRouter(actions),captured=new Map();
 const doc=actions.document??canvas.ownerDocument??globalThis.document??null;
 const win=actions.window??doc?.defaultView??globalThis.window??null;
 const point=e=>{const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
 const tid=id=>-id-1;
 const activeTouches=e=>Array.from(e.changedTouches??[]).filter(p=>router.contacts.has(tid(p.identifier)));
 const releaseCaptured=id=>{
  captured.delete(id);
  try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture?.(id);}catch{}
 };
 const resetAll=()=>{
  router.reset();
  for(const id of [...captured.keys()])releaseCaptured(id);
  captured.clear();
 };
 const cleanups=[];
 const on=(target,type,fn,opts)=>{
  if(!target?.addEventListener)return;
  target.addEventListener(type,fn,opts);
  cleanups.push(()=>target.removeEventListener?.(type,fn,opts));
 };
 on(canvas,'touchstart',e=>{
  const t=snapshot(e.timeStamp);
  if(t===null){if(router.contacts.size>0)e.preventDefault?.();return;}
  e.preventDefault?.();
  const generation=router.generation;
  if(e.touches!=null){
   const live=new Set();
   for(const p of e.touches)live.add(tid(p.identifier));
   for(const id of [...router.contacts.keys()]){
    if(generation!==router.generation)break;
    if(id<0&&!live.has(id))router.end(id);
   }
  }
  for(const p of (e.changedTouches??[])){
   if(generation!==router.generation)break;
   const id=tid(p.identifier);
   if(router.contacts.has(id)){
    router.end(id);
    if(generation!==router.generation)break;
   }
   router.start(id,point(p),t);
  }
 },{passive:false});
 on(canvas,'touchmove',e=>{
  const touches=activeTouches(e);if(!touches.length)return;
  e.preventDefault?.();const t=snapshot(e.timeStamp);if(t===null)return;
  const generation=router.generation;
  for(const p of touches){
   if(generation!==router.generation)break;
   router.move(tid(p.identifier),point(p),t);
  }
 },{passive:false});
 for(const name of ['touchend','touchcancel'])on(canvas,name,e=>{
  const touches=activeTouches(e);
  const hasOrphanClear=e.touches!=null&&e.touches.length===0&&Array.from(router.contacts.keys()).some(id=>id<0);
  if(!touches.length&&!hasOrphanClear)return;
  e.preventDefault?.();
  const generation=router.generation;
  for(const p of touches){
   if(generation!==router.generation)break;
   router.end(tid(p.identifier));
  }
  if(e.touches!=null&&e.touches.length===0&&generation===router.generation){
   for(const id of [...router.contacts.keys()])if(id<0)router.end(id);
  }
 },{passive:false});
 on(canvas,'pointerdown',e=>{
  if(e.pointerType==='touch'||(e.pointerType==='mouse'&&e.button!==0))return;
  const t=snapshot(e.timeStamp);
  if(t===null){if(router.contacts.size>0)e.preventDefault?.();return;}
  e.preventDefault?.();
  if(router.contacts.has(e.pointerId)){
   const generation=router.generation;
   releaseCaptured(e.pointerId);
   router.end(e.pointerId);
   if(generation!==router.generation)return;
  }
  if(!router.start(e.pointerId,point(e),t))return;
  const token=router.contactToken(e.pointerId);
  if(token)captured.set(e.pointerId,token);
  try{canvas.setPointerCapture?.(e.pointerId);}catch{}
 });
 on(canvas,'pointermove',e=>{
  if(e.pointerType==='touch'||!router.contacts.has(e.pointerId))return;
  const t=snapshot(e.timeStamp);
  if(t!==null)router.move(e.pointerId,point(e),t,captured.get(e.pointerId)??null);
 });
 for(const name of ['pointerup','pointercancel'])on(canvas,name,e=>{
  if(e.pointerType==='touch')return;
  const token=captured.get(e.pointerId)??null;
  releaseCaptured(e.pointerId);
  router.end(e.pointerId,token);
 });
 on(canvas,'lostpointercapture',e=>{
  if(e.pointerType==='touch')return;
  const token=captured.get(e.pointerId);
  if(!token)return;
  try{if(canvas.hasPointerCapture?.(e.pointerId))return;}catch{}
  captured.delete(e.pointerId);
  router.end(e.pointerId,token);
 });
 on(canvas,'contextmenu',e=>{
  e.preventDefault?.();
  resetAll();
 });
 on(win,'blur',()=>resetAll());
 on(doc,'visibilitychange',()=>{
  if(doc.hidden||doc.visibilityState==='hidden')resetAll();
 });
 resetAll.destroy=()=>{
  resetAll();
  while(cleanups.length)cleanups.pop()();
 };
 return resetAll;
}
