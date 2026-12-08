// Read the same score builders used by render/analysis. No signal detection is rerun.
import {rangeFor} from './report.mjs';
const compare=(a,b)=>a<b?-1:a>b?1:0;
export function extractEvents(track,score,bars,parts){
 const range=rangeFor(track,bars),external=track.audio.source==='external',out=[];
 const add=(part,items,role)=>{
  if(!Array.isArray(items)||parts?.length&&!parts.includes(part))return;
  items.forEach((n,i)=>{
   const gridBeat=Number.isFinite(n.gridBeat)?n.gridBeat:Number.isFinite(n.pos)?n.pos/4:undefined;
   const detectedBeat=external&&Number.isFinite(n.beat)?n.beat:undefined;
   const beat=gridBeat??detectedBeat;
   if(!Number.isFinite(beat))return;
   const at=track.tempo.beatToSec(beat);
   if(at<range.start||at>=range.end)return;
   out.push({id:part+':'+i,part,role,beat,bar:track.tempo.beatToPos(beat).bar,gridAt:at,
    ...(detectedBeat===undefined?{}:{detectedBeat,detectedAt:track.tempo.beatToSec(detectedBeat)}),
    ...(Number.isFinite(n.len)?{durationBeats:n.len/4}:{}),
    ...(Number.isFinite(n.endBeat)?{detectedEndBeat:n.endBeat}:{}),
    ...(Number.isFinite(n.midi)?{midi:n.midi}:{}),
    ...(Number.isFinite(n.vel)?{velocity:n.vel}:{}),
    ...(Number.isFinite(n.rollMs)?{rollMs:n.rollMs}:{}),
    ...(Number.isFinite(n.confidence)?{confidence:n.confidence}:{}),
    ...(Number.isFinite(n.errMs)?{errMs:n.errMs}:{}),
    ...(Number.isFinite(n.confirmed)?{confirmed:n.confirmed}:{}),
    ...(typeof n.onGrid==='boolean'?{onGrid:n.onGrid}:{})});
  });
 };
 for(const part of ['melody','counter','piano','lead','pad','bass','arp','bell','choir','stab','vocal'])
  add(part,score[part],external?(part==='vocal'||part==='lead'?'detected':'derived-grid'):(part==='melody'||part==='counter'?'composition-reference':'instrument-score'));
 for(const [part,items] of Object.entries(score.drums??{}))add('drums.'+part,items,external?'detected-grid':'instrument-score');
 for(const [part,items] of Object.entries(score.fx??{}))add('fx.'+part,items,'effect-reference');
 out.sort((a,b)=>a.beat-b.beat||compare(a.id,b.id));
 return {track:track.id,audio:track.audio.mp3Sha256_16,source:external?'analysis-derived':'authored-score',range,events:out,
  limitation:external?'Detected times and confidence are estimates. Grid and detected times are distinct.':'Score-grid times are composition data, not measured acoustic onsets. Roll and synthesis offsets may differ.'};
}
