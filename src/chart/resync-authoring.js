// Authored RE:SYNC units use quarter-note beats, never hardcoded milliseconds.
import {validateRhythmV2} from './rhythm-v2-schema.js';
export function compileAuthoredRhythm(track,units){
 if(!Array.isArray(units)||!units.length)throw Error('Expected a nonempty units array');
 const tempo=track.tempo,end=tempo.totalBeats(track.bars);
 const notes=units.map(n=>{
  if(!Number.isFinite(n.beat)||n.beat<0||n.beat>=end||!Number.isFinite(n.warnBeats)||n.warnBeats<=0)
   throw Error('Invalid authored beat/warning: '+n.id);
  if(n.sourceId!==undefined&&(typeof n.sourceId!=='string'||!n.sourceId))throw Error('Invalid sourceId: '+n.id);
  const {id,type,beat,warnBeats,x,y,group,sourceId,sustain}=n;
  return {id,type,beat,warnBeats,x,y,...(group===undefined?{}:{group}),...(sourceId===undefined?{}:{sourceId}),...(sustain===true?{sustain}:{}),
   at:tempo.beatToSec(beat),warnAt:tempo.beatToSec(beat-warnBeats)};
 }).sort((a,b)=>a.at-b.at||(a.id<b.id?-1:1));
 return validateRhythmV2(notes);
}
