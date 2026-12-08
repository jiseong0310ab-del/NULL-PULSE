// Contact state independent of DOM. All positions are CSS pixels; t is audible song seconds.
// One movement owner. PULSE is always offered on contact down, not during motion.
// A rejected/stale move never changes ownership or produces a catch-up jump.
const DEFAULT_JITTER_PX=1.5;
export class ContactRouter {
 constructor({down,traceMove,drag,release,releasePointer,resetTrace,traceActive=()=>false,jitterPx=DEFAULT_JITTER_PX}){
  Object.assign(this,{downAction:down,traceMove,drag,release,releasePointer,resetTrace,traceActive});
  this.jitterPx=Number.isFinite(jitterPx)&&jitterPx>=0?jitterPx:DEFAULT_JITTER_PX;
  this.contacts=new Map();this.owner=null;this.seq=0;this.generation=0;
 }
 valid(id,pos,t){return Number.isSafeInteger(id)&&[pos?.x,pos?.y,t].every(Number.isFinite);}
 contactToken(id){
  const p=this.contacts.get(id);
  return p?{generation:p.generation,seq:p.seq}:null;
 }
 _matchesToken(p,token){
  if(token==null)return true;
  if(typeof token==='object')return p.generation===token.generation&&p.seq===token.seq;
  return p.seq===token;
 }
 start(id,pos,t){
  if(!this.valid(id,pos,t)||this.contacts.has(id))return false;
  const generation=this.generation,contactSeq=this.seq++;
  const hit=this.downAction({...pos,audioTime:t,pointerId:id,seq:contactSeq});
  // A tap may finish the run synchronously, resetting the input adapter.
  if(generation!==this.generation)return false;
  const role=hit?.action==='trace'?'trace':hit?'tap':this.owner===null?'drag':'idle';
  if(role==='trace'){
   if(this.owner!==null&&this.contacts.has(this.owner))this.contacts.get(this.owner).role='idle';
   this.owner=id;
  }else if(role==='drag')this.owner=id;
  this.contacts.set(id,{x:pos.x,y:pos.y,ox:pos.x,oy:pos.y,last:t,role,seq:contactSeq,generation});
  return true;
 }
 move(id,pos,t,token=null){
  const p=this.contacts.get(id);
  if(!p||!this.valid(id,pos,t)||t<p.last||!this._matchesToken(p,token))return false;
  const dx=pos.x-p.x,dy=pos.y-p.y,dist=Math.hypot(dx,dy);
  p.last=t;
  if(p.role==='trace'){
   if(dist<this.jitterPx&&this.traceActive(id))return true;
   const sendPos=dist<this.jitterPx?{x:p.x,y:p.y}:pos;
   if(this.traceMove({...sendPos,audioTime:t,pointerId:id})){
    if(dist>=this.jitterPx){p.x=pos.x;p.y=pos.y;}
    return true;
   }
   if(this.traceActive(id))return false;
   // TRACE finished; rebase on this position before relative movement.
   p.role='drag';p.x=pos.x;p.y=pos.y;return true;
  }
  if(this.owner===null&&(p.role==='tap'||p.role==='idle')){
   const fromTap=p.role==='tap';
   const mx=pos.x-p.ox,my=pos.y-p.oy,d=Math.hypot(mx,my);
   if(fromTap&&d<5){
    if(dist>=this.jitterPx){p.x=pos.x;p.y=pos.y;}
    return true;
   }
   if(!fromTap&&d<this.jitterPx)return true;
   p.role='drag';this.owner=id;
   // For the initiating tap, preserve movement beyond the intentional 5px dead zone.
   // For an already-held idle finger, use only the latest displacement, never its old path.
   if(fromTap&&d>5)this.drag(mx*(d-5)/d,my*(d-5)/d);
   else if(!fromTap)this.drag(dx,dy);
   p.x=pos.x;p.y=pos.y;return true;
  }else if(p.role==='drag'&&this.owner===id){
   if(dist<this.jitterPx)return true;
   this.drag(dx,dy);
   p.x=pos.x;p.y=pos.y;return true;
  }else if(p.role==='tap'&&this.owner!==null){
   if(dist>=this.jitterPx){p.ox=pos.x;p.oy=pos.y;p.x=pos.x;p.y=pos.y;}
   return true;
  }
  if(dist>=this.jitterPx){p.x=pos.x;p.y=pos.y;}
  return true;
 }
 end(id,token=null){
  const p=this.contacts.get(id);
  if(!p||!this._matchesToken(p,token))return false;
  this.contacts.delete(id);
  this.releasePointer(id);
  if(this.owner===id){
   this.owner=null;this.release();
   // Never replay accumulated movement of another held contact.
   for(const c of this.contacts.values()){c.ox=c.x;c.oy=c.y;}
  }
  return true;
 }
 reset(){
  this.generation++;
  this.contacts.clear();this.owner=null;this.resetTrace();
 }
}
