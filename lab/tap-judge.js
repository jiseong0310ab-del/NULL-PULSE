// Pure experimental tap judge. Does not move the core, control audio, or write records.
import { toPx } from '../src/chart/geometry.js';
import { WORLD, WORLD_RECT } from './world.js';
import { MISS_GRACE, TAP_POLICIES } from './rules.js';

const EPS = 1e-9;
const cmpId = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const withinWorld = (x,y) => Number.isFinite(x) && Number.isFinite(y) &&
  x >= 0 && x <= WORLD.width && y >= 0 && y <= WORLD.height;
const clamp01 = x => Math.max(0,Math.min(1,x));

/** Return the best eligible unresolved tap; ties use timing, distance, then stable ID. */
export function selectTap(notes, settled, {x,y,audioTime}, radius, rect = WORLD_RECT, policy = TAP_POLICIES.B) {
  if (!withinWorld(x,y) || !Number.isFinite(audioTime) ||
      !Number.isFinite(radius) || radius <= 0) return null;
  let best = null;
  for (const n of notes) {
    if (settled.has(n.id) || audioTime < n.warnAt-EPS) continue;
    const error = audioTime-n.at;
    if (policy.grade(error)==='MISS') continue;
    const [cx,cy] = toPx(rect,n.x,n.y), dist = Math.hypot(cx-x,cy-y);
    if (dist > radius+EPS) continue;
    const abs = Math.abs(error);
    // B2: direct center touches beat fringe overlaps; inside the same band,
    // preserve timing priority, distance, stable ID (including same-position streams).
    const band=policy.centerPriority && dist>radius*.5?1:0;
    if (!best || band<best.band || (band===best.band && (abs < best.abs-EPS ||
        (Math.abs(abs-best.abs)<=EPS && (dist < best.dist-EPS ||
          (Math.abs(dist-best.dist)<=EPS && cmpId(n.id,best.note.id)<0)))))) {
      best = {note:n,error,abs,dist,band};
    }
  }
  return best;
}

export class TapJudge {
  constructor(notes, {grace=MISS_GRACE,mode='B'}={}) {
    if (!Array.isArray(notes) || !notes.length || !Number.isFinite(grace) || grace<0 || grace>0.1) {
      throw new RangeError('Invalid tap fixture/grace');
    }
    const ids = new Set();
    this.notes = Object.freeze(notes.map(n=>{
      if (n.type!=='node' || typeof n.id!=='string' || !n.id ||
          ids.has(n.id) || ![n.at,n.warnAt,n.x,n.y].every(Number.isFinite) ||
          n.warnAt>n.at || n.x<0 || n.x>1 || n.y<0 || n.y>1) throw new Error('Invalid tap note');
      ids.add(n.id);
      return Object.freeze({...n});
    }).sort((a,b)=>a.at-b.at || cmpId(a.id,b.id)));
    this.policy=TAP_POLICIES[mode];
    if(!this.policy)throw new RangeError('Invalid tap policy');
    this.grace=grace;
    this.events=new Map();
    this.sequences=new Set();
    this.counts=Object.fromEntries(Object.keys(this.policy.weight).map(k=>[k,0]));
    this.earned=0;
    this.combo=0;
    this.maxCombo=0;
    this.ignored=0;
    this.duplicates=0;
    this.invalid=0;
    this.clock=-Infinity;
    this.finished=false;
  }
  get accuracy(){return this.earned/this.notes.length;}
  get liveAccuracy(){return this.events.size?this.earned/this.events.size:null;}

  // One down event has one sequence ID. Pointer IDs can be reused by the browser.
  down(event, radius, rect=WORLD_RECT){
    if(this.finished)return {status:'finished'};
    if(!event || !Number.isSafeInteger(event.seq) || event.seq<0 ||
       !Number.isSafeInteger(event.pointerId) || !withinWorld(event.x,event.y) ||
       !Number.isFinite(event.audioTime) || !Number.isFinite(radius) || radius<=0){
      this.invalid++;
      return {status:'invalid'};
    }
    if(this.sequences.has(event.seq)){this.duplicates++;return {status:'duplicate'};}
    this.sequences.add(event.seq);
    const chosen=selectTap(this.notes,this.events,event,radius,rect,this.policy);
    // Early / late / empty-space input does not settle a note or force a MISS.
    if(!chosen){this.ignored++;return {status:'ignored'};}
    return {status:'hit',event:this._settle(chosen.note,this.policy.grade(chosen.error),chosen.error,event.audioTime,'TAP')};
  }
  _settle(n,rating,error,t,reason){
    if(this.events.has(n.id))return this.events.get(n.id);
    this.counts[rating]++;
    this.earned+=this.policy.weight[rating];
    // Delivery can be late: recompute streaks in musical order, not callback order.
    // Pending notes provisionally separate streaks; late success may reconnect them.
    const base={kind:'rhythm',id:n.id,action:'node',rating,
      errorMs:error===null?null:error*1000,reason,x:n.x,y:n.y,at:n.at,
      inputAt:reason==='TAP'?t:null,settledAt:t};
    this.events.set(n.id,base);
    let streak=0, last=0, longest=0;
    for(const note of this.notes){
      const resolved=this.events.get(note.id);
      if(!resolved){streak=0;continue;}
      streak=['MISS','BAD'].includes(resolved.rating)?0:streak+1;
      last=streak;longest=Math.max(longest,streak);
    }
    this.combo=last;this.maxCombo=longest;
    // combo is the live snapshot, while summary() exposes the authoritative current streak.
    const event=Object.freeze({...base,combo:this.combo});
    this.events.set(n.id,event);
    return event;
  }
  /** Delivery grace delays irreversible MISS only; the judgment window never grows. */
  expire(now){
    if(this.finished || !Number.isFinite(now) || now<this.clock-EPS)return [];
    this.clock=Math.max(this.clock,now);
    const out=[];
    for(const n of this.notes){
      if(n.at+this.policy.window+this.grace>=this.clock-EPS)break;
      if(!this.events.has(n.id))out.push(this._settle(n,'MISS',null,this.clock,'TIMEOUT'));
    }
    return out;
  }
  visible(t){
    if(!Number.isFinite(t)||this.finished)return [];
    return this.notes.filter(n=>!this.events.has(n.id)&&t>=n.warnAt&&t<=n.at+this.policy.window+EPS)
      .map(n=>({...n,progress:clamp01((t-n.warnAt)/Math.max(1e-6,n.at-n.warnAt)),late:Math.max(0,t-n.at)}));
  }
  finish(now){
    if(this.finished)return this.summary();
    if(!Number.isFinite(now))throw new RangeError('Invalid finish time');
    for(const n of this.notes)if(!this.events.has(n.id))this._settle(n,'MISS',null,now,'UNPLAYED');
    this.finished=true;
    return this.summary();
  }
  summary(){
    return {total:this.notes.length,judged:this.events.size,earned:this.earned,
      accuracy:this.accuracy,liveAccuracy:this.liveAccuracy,counts:{...this.counts},
      combo:this.combo,maxCombo:this.maxCombo,ignored:this.ignored,
      duplicates:this.duplicates,invalid:this.invalid,finished:this.finished};
  }
}
