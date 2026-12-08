import {arenaRect,toPx,hazardDistance,CORE} from '../../src/chart/geometry.js';
import {radius,WINDOWS} from '../../src/engine/rhythm/timing.js';
import {RESYNC_FIELDS,pathSafe} from '../../src/chart/resync-adapter.js';
import {performResync} from '../../src/engine/rhythm/reference-player.js';
const counts=items=>items.reduce((o,n)=>(o[n.type]=(o[n.type]||0)+1,o),{});
export function rangeFor(track,bars){
 const [a,b]=bars??[1,track.bars];
 if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b<a||b>track.bars)throw Error('Invalid bars: '+a+':'+b);
 return {bars:[a,b],start:track.tempo.posToSec(a),end:track.tempo.posToSec(b+1)};
}
export function inspectChart(track,d,bars){
 const range=rangeFor(track,bars),notes=d.rhythm.filter(n=>n.at>=range.start&&n.at<range.end);
 const hazards=d.chart.filter(e=>e.hazard&&e.tEnd>range.start&&e.tHit<range.end);
 const heads=notes.filter(n=>n.type==='pulse'||n.type==='trace');
 let peak=0,left=0;
 for(let i=0;i<notes.length;i++){while(notes[i].at-notes[left].at>=1)left++;peak=Math.max(peak,i-left+1);}
 const sections=track.sections.filter(s=>s.end>range.start&&s.start<range.end).map(s=>({
  id:s.id,start:s.start,end:s.end,counts:counts(notes.filter(n=>n.at>=s.start&&n.at<s.end))
 }));
 const issues=[];
 for(let i=1;i<heads.length;i++){
  const a=heads[i-1],b=heads[i],gap=b.at-a.at;
  if(gap<.10)issues.push({code:'FAST_HEADS',severity:'review',ids:[a.id,b.id],gapMs:Math.round(gap*1000)});
  const r=arenaRect(390,664),[ax,ay]=toPx(r,a.x,a.y),[bx,by]=toPx(r,b.x,b.y);
  if(gap<WINDOWS[a.type][3]+WINDOWS[b.type][3]&&Math.hypot(ax-bx,ay-by)<radius(a.type,r)+radius(b.type,r))
   issues.push({code:'OVERLAP',severity:'review',ids:[a.id,b.id],gapMs:Math.round(gap*1000)});
 }
 for(const n of notes){
  const active=hazards.filter(e=>e.tHit<=n.at&&n.at<e.tEnd);
  for(const [w,h] of RESYNC_FIELDS){
   const r=arenaRect(w,h),[x,y]=toPx(r,n.x,n.y);
   const hits=active.filter(e=>hazardDistance(e,r,x,y,n.at,track.tempo)<=CORE);
   if(hits.length)issues.push({code:'LANDING_HAZARD',severity:'review',id:n.id,field:[w,h],hazards:hits.map(e=>e.id)});
  }
 }
 const groups=new Map();
 for(const n of d.rhythm)if(n.group){if(!groups.has(n.group))groups.set(n.group,[]);groups.get(n.group).push(n);}
 for(const [id,g] of groups)for(let i=1;i<g.length;i++){
  const a=g[i-1],b=g[i];if(b.at<range.start||a.at>=range.end)continue;
  if(!pathSafe(a,b,d.chart,track.tempo,440))issues.push({code:'TRACE_ROUTE',severity:'review',group:id,ids:[a.id,b.id]});
 }
 return {track:track.id,difficulty:d.id,chartVersion:d.chartVersion??null,audio:track.audio.mp3Sha256_16,range,
  count:notes.length,types:counts(notes),hazards:hazards.length,peakUnitsPerSecond:peak,sections,issues,
  notes:notes.map(n=>({id:n.id,type:n.type,beat:n.beat,at:n.at,warnAt:n.warnAt,x:n.x,y:n.y,group:n.group,sourceId:n.sourceId,cue:n.cue}))};
}
export function validateRoutes(track,d){
 const song={...track,chart:d.chart,rhythm:d.rhythm,rhythmRules:'resync-1'};
 const routes=[];
 for(const [w,h] of RESYNC_FIELDS)for(const hazards of [false,true]){
  const {result,missed,hitLog}=performResync(song,arenaRect(w,h),{hazards});
  routes.push({field:[w,h],hazards,accuracy:result.accuracy,counts:result.counts,byType:result.byType,hits:result.hits,missed,hitLog});
 }
 return {track:track.id,difficulty:d.id,chartVersion:d.chartVersion??null,referenceRoutePass:routes.every(r=>r.counts.MISS===0&&r.hits===0),routes,
  limitation:'Deterministic reference route only; not a proof of human reachability or artistic quality.'};
}
