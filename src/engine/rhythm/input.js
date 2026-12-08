// Production V2 native touch adapter. One audio-clock snapshot per contact event.
// The caller decides whether this session is a V2 chart; legacy pointer handlers stay inactive.
export function eventAudioTime(stamp,wallNow,audibleNow,timeOrigin){
 if(![stamp,wallNow,audibleNow].every(Number.isFinite))return null;
 if(stamp>1e12){if(!Number.isFinite(timeOrigin))return null;stamp-=timeOrigin;}
 const lag=(wallNow-stamp)/1000;
 if(lag<-.002||lag>.1+1e-9)return null;
 return audibleNow-Math.max(0,lag);
}
export function bindResync(canvas,{snapshot,down,traceMove,drag,release,releasePointer,resetTrace}){
 const contacts=new Map();let owner=null,seq=0;
 const point=e=>{const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
 function start(id,e,t){
  if(contacts.has(id))end(id);
  const pos=point(e),hit=down({...pos,audioTime:t,pointerId:id,seq:seq++});
  const role=hit?.action==='trace'?'trace':hit?'tap':owner===null?'drag':'idle';
  if(role==='trace'){if(owner!==null&&contacts.has(owner))contacts.get(owner).role='idle';owner=id;}
  if(role==='drag')owner=id;
  contacts.set(id,{...pos,ox:pos.x,oy:pos.y,role});
 }
 function move(id,e,t){
  const p=contacts.get(id);if(!p)return;
  const pos=point(e),dx=pos.x-p.x,dy=pos.y-p.y;
  if(p.role==='trace'&&!traceMove({...pos,audioTime:t,pointerId:id})){p.role='drag';p.x=pos.x;p.y=pos.y;return;}
  else if(p.role==='trace'){p.x=pos.x;p.y=pos.y;return;}
  if(p.role==='tap'&&owner===null&&Math.hypot(pos.x-p.ox,pos.y-p.oy)>=5){
   p.role='drag';owner=id;p.x=pos.x;p.y=pos.y;return;
  }
  if(p.role==='drag'&&owner===id)drag(dx,dy);
  p.x=pos.x;p.y=pos.y;
 }
 function end(id){
  if(!contacts.has(id))return;
  contacts.delete(id);releasePointer(id);
  if(owner===id){owner=null;release();}
 }
 const tid=id=>-id-1;
 canvas.addEventListener('touchstart',e=>{
  const t=snapshot(e.timeStamp);if(t===null)return;e.preventDefault();
  for(const p of e.changedTouches)start(tid(p.identifier),p,t);
 },{passive:false});
 canvas.addEventListener('touchmove',e=>{
  if(!Array.from(e.changedTouches).some(p=>contacts.has(tid(p.identifier))))return;
  e.preventDefault();const t=snapshot(e.timeStamp);if(t===null)return;
  for(const p of e.changedTouches)move(tid(p.identifier),p,t);
 },{passive:false});
 for(const name of ['touchend','touchcancel'])canvas.addEventListener(name,e=>{
  if(!Array.from(e.changedTouches).some(p=>contacts.has(tid(p.identifier))))return;
  e.preventDefault();for(const p of e.changedTouches)end(tid(p.identifier));
 },{passive:false});
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'||(e.pointerType==='mouse'&&e.button!==0))return;
  const t=snapshot(e.timeStamp);if(t===null)return;
  e.preventDefault();start(e.pointerId,e,t);
  try{canvas.setPointerCapture(e.pointerId);}catch{}
 });
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||!contacts.has(e.pointerId))return;
  const t=snapshot(e.timeStamp);if(t!==null)move(e.pointerId,e,t);
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(e.pointerType!=='touch')end(e.pointerId);});
 return ()=>{for(const id of [...contacts.keys()])end(id);owner=null;resetTrace();};
}
