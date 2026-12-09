import {toPx} from '../../chart/geometry.js';
import {validateRhythmV2} from '../../chart/rhythm-v2-schema.js';
import {grade,WEIGHT,WINDOWS,GRACE,radius} from './timing.js';
import {pickPulse} from './pulse.js';
import {entryFraction} from './flow.js';
import {TraceCoverage,capTraceGrade,tracePosition} from './trace.js';

export class RhythmV2 {
 constructor(notes){
  if(notes.length)validateRhythmV2(notes);
  this.notes=notes;this.events=new Map();this.settled=[];this.trace=null;
  this.counts={PERFECT:0,GREAT:0,GOOD:0,BAD:0,MISS:0};
  this.totalWeight=notes.length;this.earned=0;this.combo=0;this.maxCombo=0;
  this.early=0;this.late=0;this.phaseBreaks=0;this.holds=0;this.holdTotal=0;this.links=0;
  this.byType={pulse:{earned:0,total:0},flow:{earned:0,total:0},trace:{earned:0,total:0}};
  this.indexById=new Map();
  this.groups=new Map();
  this._views=new Array(notes.length);
  this._visible=[];
  let maxLead=0;
  for(let i=0;i<notes.length;i++){
   const n=notes[i];
   this.byType[n.type==='trace-point'?'trace':n.type].total++;
   this.indexById.set(n.id,i);
   if(n.group){
    let g=this.groups.get(n.group);
    if(!g){g=[];this.groups.set(n.group,g);}
    g.push(n);
   }
   const lead=n.at-n.warnAt;
   if(lead>maxLead)maxLead=lead;
   this._views[i]={...n,progress:0,late:0};
  }
  this.maxLead=maxLead;
  this.seq=new Set();this.first=0;this._pulseCursor=0;this._maxSettledIdx=-1;this.finished=false;
 }
 get accuracy(){return this.earned/Math.max(1,this.totalWeight);}
 get liveAccuracy(){return this.events.size?this.earned/this.events.size:null;}
 settle(n,error,reason,t,coverage=null){
  if(this.events.has(n.id))return null;
  const base=grade(n.type,error),rating=coverage===null?base:capTraceGrade(base,coverage),w=WEIGHT[rating];
  this.counts[rating]++;this.earned+=w;this.byType[n.type==='trace-point'?'trace':n.type].earned+=w;
  if(error!==null&&error< -1e-8)this.early++;if(error!==null&&error>1e-8)this.late++;
  const e={kind:'rhythm',id:n.id,action:n.type,rating,errorMs:error===null?null:error*1000,reason,x:n.x,y:n.y,at:n.at,...(coverage===null?{}:{coverage})};
  this.events.set(n.id,e);
  const idx=this.indexById.get(n.id);
  const breaksCombo=rating==='MISS'||rating==='BAD';
  if(idx!==undefined&&idx>this._maxSettledIdx){
   const next=breaksCombo?0:(idx===this._maxSettledIdx+1?this.combo+1:1);
   this.combo=next;
   if(next>this.maxCombo)this.maxCombo=next;
   this._maxSettledIdx=idx;
  }else{
   let streak=0,peak=0,last=0;
   const limit=this._maxSettledIdx;
   for(let i=0;i<=limit;i++){
    const hit=this.events.get(this.notes[i].id);
    if(!hit){streak=0;continue;}
    streak=hit.rating==='MISS'||hit.rating==='BAD'?0:streak+1;
    last=streak;if(streak>peak)peak=streak;
   }
   this.combo=last;this.maxCombo=peak;
  }
  e.combo=this.combo;
  this.settled.push({n,event:e,t});if(this.settled.length>32)this.settled.shift();
  while(this.first<this.notes.length&&this.events.has(this.notes[this.first].id))this.first++;
  if(this._pulseCursor<this.first)this._pulseCursor=this.first;
  return e;
 }
 down(input,rect,commitTime,{allowRegrab=true}={}){
  if(this.finished||!Number.isSafeInteger(input?.seq)||!Number.isSafeInteger(input?.pointerId)||
    this.seq.has(input.seq)||!Number.isFinite(input.audioTime)||input.audioTime>commitTime+.006||
    commitTime-input.audioTime>GRACE+.006)return null;
  this.seq.add(input.seq);
  // Detachment preserves earned coverage, not contact ownership. Regrab is
  // movement only, never another scoring event or a warp.
  const tr=this.trace;
  if(tr&&tr.pointerId===null&&allowRegrab&&commitTime<=tr.end+WINDOWS['trace-point'][3]&&
     [input.x,input.y].every(Number.isFinite)&&input.x>=0&&input.y>=0&&input.x<=rect.W&&input.y<=rect.H){
   const g=tr.points;
   let i=g.findIndex((n,k)=>k>0&&n.at>=commitTime);if(i<1)i=g.length-1;
   const [x,y]=tracePosition(g[i-1],g[i],commitTime,rect);
   if(Math.hypot(input.x-x,input.y-y)<=radius('trace-point',rect)){
    tr.pointerId=input.pointerId;tr.x=input.x;tr.y=input.y;tr.last=input.audioTime;
    tr.coverage.last=Math.max(tr.coverage.last,commitTime);
    return {action:'trace',regrab:true};
   }
  }
  while(this._pulseCursor<this.notes.length){
   const c=this.notes[this._pulseCursor];
   if((c.type==='pulse'||c.type==='trace')&&!this.events.has(c.id))break;
   this._pulseCursor++;
  }
  const choice=pickPulse(this.notes,this.events,input,rect,this.trace?.pointerId!=null,this._pulseCursor);
  if(!choice)return null;
  if(this.trace?.pointerId===null)this.trace=null;
  const {n,error}=choice,e=this.settle(n,error,'TAP',commitTime);
  if(n.type==='trace'){
   const group=this.groups.get(n.group);
   this.trace={group:n.group,pointerId:input.pointerId,x:input.x,y:input.y,last:input.audioTime,end:group.at(-1).at,points:group,coverage:new TraceCoverage(group,commitTime)};
  }
  return e;
 }
 traceMove(input){
  const tr=this.trace;
  if(!tr||tr.pointerId!==input.pointerId||![input.x,input.y,input.audioTime].every(Number.isFinite)||input.audioTime<tr.last)return false;
  tr.x=input.x;tr.y=input.y;tr.last=input.audioTime;return true;
 }
 release(pointerId){if(this.trace?.pointerId===pointerId)this.trace.pointerId=null;}
 resetInput(){if(this.trace)this.trace.pointerId=null;}
 visible(t){
  const out=this._visible;
  out.length=0;
  if(!Number.isFinite(t))return out;
  const limit=t+this.maxLead;
  for(let i=this.first;i<this.notes.length;i++){
   const n=this.notes[i];
   if(n.at>limit)break;
   if(this.events.has(n.id))continue;
   if(!(t>=n.warnAt&&t<=n.at+WINDOWS[n.type][3]))continue;
   const v=this._views[i];
   v.progress=Math.min(1,Math.max(0,(t-n.warnAt)/(n.at-n.warnAt)));
   v.late=Math.max(0,t-n.at);
   out.push(v);
  }
  return out;
 }
 resolved(t){return this.settled.filter(r=>t>=r.t&&t-r.t<.32);}
 step(t,dt,x,y,p,rect){
  if(this.finished)return [];
  const out=[],dashing=t>=p.dashAt&&t<p.dashUntil;
  if(this.trace)this.trace.coverage.sample(t,dt,{x,y},p,this.trace,rect,!dashing&&this.trace.pointerId!==null);
  const flows=[];
  for(let i=this.first;i<this.notes.length;i++){
   const n=this.notes[i];if(n.at>t+.22)break;if(this.events.has(n.id))continue;
   const window=WINDOWS[n.type][3],[cx,cy]=toPx(rect,n.x,n.y);
   let flowHit=false;
   if(t>=n.warnAt&&n.type==='flow'&&!dashing){
    const u=entryFraction(x-cx,y-cy,p.x-x,p.y-y,radius('flow',rect));
    if(u!==null){
     const error=t-dt+u*dt-n.at;
     if(grade('flow',error)!=='MISS'){flows.push({n,error,u});flowHit=true;}
    }
   }
   if(t>=n.warnAt&&n.type==='trace-point'&&!dashing&&this.trace?.group===n.group&&this.trace.pointerId!==null){
    // A checkpoint needs both continuous finger ownership and the actual core near it.
    // Use the first in-window arrival at/after the onset, not an early sweep.
    const r=radius(n.type,rect);
    if(t+1e-9>=n.at&&t<=n.at+window+1e-9&&Math.hypot(this.trace.x-cx,this.trace.y-cy)<=r&&Math.hypot(p.x-cx,p.y-cy)<=r){
     out.push(this.settle(n,t-n.at,'TRACE',t,this.trace.coverage.fraction(n.id)));continue;
    }
   }
   if(t>n.at+window+(n.type==='pulse'||n.type==='trace'?GRACE:0)&&!flowHit)out.push(this.settle(n,null,'TIMEOUT',t));
  }
  // Multiple distinct physical entries in one simulation tick are real entries.
  flows.sort((a,b)=>a.u-b.u||a.n.at-b.n.at||(a.n.id<b.n.id?-1:1));
  for(const f of flows)if(!this.events.has(f.n.id))out.push(this.settle(f.n,f.error,'FLOW',t));
  if(this.trace&&(t>this.trace.end+WINDOWS['trace-point'][3]||this.trace.points.every(n=>this.events.has(n.id))))this.trace=null;
  return out.filter(Boolean);
 }
 finish(){
  if(this.finished)return;
  for(let i=this.first;i<this.notes.length;i++){
   const n=this.notes[i];
   if(!this.events.has(n.id))this.settle(n,null,'UNPLAYED',n.at);
  }
  this.trace=null;this.finished=true;
 }
}
