// Initial source-derived migration for TR01. Legacy baked charts remain byte-identical.
// Keep musical onsets and authored positions; remove dash-specific scoring units only.
import {validateRhythmV2} from '../../chart/rhythm-v2-schema.js';
export const RESYNC_CHART_VERSION='ls-resync-pilot-1';
export function lostSignalV2(d){
 const source=d.rhythm,eligible=source.filter(n=>n.type!=='phase'),groups=new Map();
 for(const n of eligible)if(n.type==='chain'){if(!groups.has(n.chain))groups.set(n.chain,[]);groups.get(n.chain).push(n);}
 // Start with easier movement chains. Only selected phrases become continuous traces.
 // For Expert dense arps, keep taps unless the chain's full travel budget is safe.
 const traceBars=new Set(d.id==='expert'?[25,27]:[25,26,27]);
 const traceGroups=new Map();
 for(const [bar,g] of groups){
  if(!traceBars.has(bar)||g.length<2)continue;
  const feasible=g.slice(1).every((n,i)=>Math.hypot((n.x-g[i].x)*366,(n.y-g[i].y)*521)/(n.at-g[i].at)<440);
  if(feasible)traceGroups.set(bar,g);
 }
 const notes=eligible.map((n,i)=>{
  const {previous,next,chain,attackId,angle,...base}=n;
  const group=traceGroups.get(chain);
  if(group)return {...base,type:group[0].id===n.id?'trace':'trace-point',group:'trace-'+chain};
  // FLOW in BUILD and selected later phrases, only with enough travel time.
  const prev=eligible[i-1],bar=Math.floor(n.beat/4)+1;
  const gap=prev?n.at-prev.at:0;
  const dist=prev?Math.hypot((n.x-prev.x)*366,(n.y-prev.y)*521):Infinity;
  const wantFlow=(bar>=9&&bar<=16)||(bar>=29&&bar<=36)||(bar>=37&&bar<=44&&i%3===0);
  const flow=wantFlow&&prev&&gap>=.34&&dist>=55&&dist/gap<330&&!traceGroups.has(prev.chain);
  return {...base,type:flow?'flow':'pulse'};
 });
 validateRhythmV2(notes);
 return {...d,rhythm:notes,rhythmRules:'resync-1',chartVersion:RESYNC_CHART_VERSION,
  description:'원형은 터치 · 마름모는 이동 수집 · 연결된 원은 궤적 따라가기. RE:SYNC 첫 채보.'};
}
