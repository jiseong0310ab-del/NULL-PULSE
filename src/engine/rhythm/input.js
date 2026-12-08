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
 const {snapshot}=actions,router=new ContactRouter(actions),captured=new Set();
 const point=e=>{const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
 const tid=id=>-id-1;
 const activeTouches=e=>Array.from(e.changedTouches).filter(p=>router.contacts.has(tid(p.identifier)));
 canvas.addEventListener('touchstart',e=>{
  const t=snapshot(e.timeStamp);if(t===null)return;e.preventDefault();
  const generation=router.generation;
  for(const p of e.changedTouches){if(generation!==router.generation)break;router.start(tid(p.identifier),point(p),t);}
 },{passive:false});
 canvas.addEventListener('touchmove',e=>{
  const touches=activeTouches(e);if(!touches.length)return;
  e.preventDefault();const t=snapshot(e.timeStamp);if(t===null)return;
  for(const p of touches)router.move(tid(p.identifier),point(p),t);
 },{passive:false});
 for(const name of ['touchend','touchcancel'])canvas.addEventListener(name,e=>{
  const touches=activeTouches(e);if(!touches.length)return;e.preventDefault();
  for(const p of touches)router.end(tid(p.identifier));
 },{passive:false});
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'||(e.pointerType==='mouse'&&e.button!==0))return;
  const t=snapshot(e.timeStamp);if(t===null)return;
  e.preventDefault();if(!router.start(e.pointerId,point(e),t))return;
  try{canvas.setPointerCapture(e.pointerId);captured.add(e.pointerId);}catch{}
 });
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||!router.contacts.has(e.pointerId))return;
  const t=snapshot(e.timeStamp);if(t!==null)router.move(e.pointerId,point(e),t);
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
  if(e.pointerType==='touch')return;
  captured.delete(e.pointerId);router.end(e.pointerId);
 });
 return ()=>{
  router.reset();
  for(const id of captured){try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}catch{}}
  captured.clear();
 };
}
