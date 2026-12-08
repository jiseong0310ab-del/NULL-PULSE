// Source-preserving V2 chart candidate compiler. Never modifies the legacy baked data.
// Musical onset/tempo is authoritative. Unsafe landings are revoiced, not silently deleted.
import {arenaRect,toPx,hazardDistance,CORE} from './geometry.js';
import {validateRhythmV2} from './rhythm-v2-schema.js';
export const RESYNC_FIELDS=Object.freeze([[320,418],[390,664],[430,900],[669,1180]]);
const rects=RESYNC_FIELDS.map(([w,h])=>arenaRect(w,h));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const scale=r=>clamp(r.w/366,.65,1.4);
const dtOffsets=[-.045,0,.045];
function nearHazards(chart,start,end){
 return chart.filter(e=>e.hazard&&e.tEnd>start-.045&&e.tHit<end+.045);
}
function safeAt(hazards,rect,x,y,t,beatSec){
 const [px,py]=toPx(rect,x,y);
 return dtOffsets.every(dt=>!hazards.some(e=>t+dt>=e.tHit&&t+dt<e.tEnd&&hazardDistance(e,rect,px,py,t+dt,beatSec)<=CORE+2));
}
function landing(n,chart,beatSec){
 const hazards=nearHazards(chart,n.at,n.at);
 const safe=(x,y)=>rects.every(r=>safeAt(hazards,r,x,y,n.at,beatSec));
 if(safe(n.x,n.y))return {...n};
 // Deterministic near-source search; ties prefer the center over edges.
 const candidates=[];
 for(let yi=1;yi<=19;yi++)for(let xi=1;xi<=19;xi++){
  const x=xi/20,y=yi/20;
  candidates.push({x,y,cost:Math.hypot((x-n.x)*366,(y-n.y)*521)+Math.hypot(x-.5,y-.5)*4});
 }
 candidates.sort((a,b)=>a.cost-b.cost||a.y-b.y||a.x-b.x);
 const p=candidates.find(p=>safe(p.x,p.y));
 if(!p)throw Error('No shared safe landing for '+n.id);
 return {...n,x:p.x,y:p.y,revoiced:true};
}
export function pathSafe(a,b,chart,beatSec,limit=390){
 if(!(b.at>a.at))return false;
 const hazards=nearHazards(chart,a.at,b.at);
 for(const r of rects){
  const length=Math.hypot((b.x-a.x)*r.w,(b.y-a.y)*r.h);
  if(length/(b.at-a.at)>limit*scale(r))return false;
  const count=Math.max(1,Math.ceil((b.at-a.at)/.018));
  for(let i=0;i<=count;i++){
   const u=i/count,t=a.at+(b.at-a.at)*u,x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u;
   if(!safeAt(hazards,r,x,y,t,beatSec))return false;
  }
 }
 return true;
}
export function compileResyncDifficulty(track,d,profile){
 const beatSec=track.tempo.spb(0),bar=n=>track.tempo.beatToPos(n.beat).bar;
 const source=d.rhythm.map(n=>{
  const {previous,next,chain,attackId,angle,endAt,len,...base}=n;
  const prepared=landing({...base,type:'pulse',sourceType:n.type,sourceId:n.id,sourceChain:chain,sourceEnd:endAt},d.chart,beatSec);
  return prepared;
 });
 const occupied=new Set(),units=[];
 // Stationary TRACE is a sustain variant. End check represents duration, not a fabricated onset.
 for(let i=0;i<source.length;i++){
  const n=source[i],end=n.sourceEnd,next=source[i+1];
  if(n.sourceType!=='hold'||!profile.hold(bar(n))||!Number.isFinite(end)||end-n.at<.25||
    end+.12>=(next?.at??Infinity))continue;
  const finish={id:n.id+'-sustain',type:'trace-point',sourceType:'hold',sourceId:n.id,
   group:'hold-'+n.id,x:n.x,y:n.y,at:end,beat:track.tempo.secToBeat(end),warnAt:n.warnAt,sustain:true,cue:n.cue};
  if(!pathSafe(n,finish,d.chart,beatSec))continue;
  const head={...n,type:'trace',group:finish.group};
  units.push(head,finish);occupied.add(n.id);
 }
 // Keep only consecutive, geometrically safe links from selected arpeggio phrases.
 for(let i=0;i<source.length;i++){
  const head=source[i];
  if(occupied.has(head.id)||head.sourceType!=='chain'||!profile.trace(bar(head)))continue;
  const group=[head];
  for(let j=i+1;j<source.length;j++){
   const n=source[j];
   if(occupied.has(n.id)||n.sourceType!=='chain'||n.sourceChain!==head.sourceChain||
    !pathSafe(group.at(-1),n,d.chart,beatSec,440))break;
   group.push(n);
  }
  if(group.length<2)continue;
  // No competing tap during the tail. Leave a small release margin.
  const next=source[i+group.length];
  if(next&&next.at-group.at(-1).at<.12)continue;
  group.forEach((n,k)=>{units.push({...n,type:k?'trace-point':'trace',group:'chain-'+head.id});occupied.add(n.id);});
  i+=group.length-1;
 }
 for(const n of source)if(!occupied.has(n.id))units.push(n);
 units.sort((a,b)=>a.at-b.at||(a.id<b.id?-1:1));
 let flowCount=0;
 for(let i=1;i<units.length;i++){
  const n=units[i],p=units[i-1],gap=n.at-p.at;
  const distance=Math.hypot((n.x-p.x)*366,(n.y-p.y)*521);
  if(n.type!=='pulse'||n.sourceType==='phase'||!profile.flow(bar(n),n,i,d.id)||
    flowCount>=units.length*profile.maxFlow||gap<.34||distance<55||
    !pathSafe(p,n,d.chart,beatSec,320))continue;
  units[i]={...n,type:'flow'};flowCount++;
 }
 validateRhythmV2(units);
 const stats={units:units.length,source:source.length,revoiced:source.filter(n=>n.revoiced).length,
  pulse:units.filter(n=>n.type==='pulse').length,flow:flowCount,
  traceHeads:units.filter(n=>n.type==='trace').length,tracePoints:units.filter(n=>n.type==='trace-point').length,
  sustained:units.filter(n=>n.sustain).length};
 return {...d,rhythm:units,rhythmRules:'resync-1',chartVersion:profile.version+'-'+track.audio.mp3Sha256_16,
  resyncStats:stats,description:profile.description};
}
