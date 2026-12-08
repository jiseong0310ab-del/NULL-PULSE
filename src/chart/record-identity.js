// Deterministic record identity, not a cryptographic signature or anti-cheat.
import {RULES_VERSION,RULE_REVISION,WEIGHT,WINDOWS,GRACE} from '../engine/rhythm/timing.js';
import {COVERAGE_THRESHOLDS} from '../engine/rhythm/trace.js';
import {WORLD_W,WORLD_H,WALK_WORLD,DASH_WORLD,QUEUE_WORLD,DRAG_GAIN} from '../engine/rhythm/world.js';
import {SIM_STEP,DASH_LENGTH,DASH_BEATS,COOLDOWN_BEATS} from '../engine/stage.js';
import {CORE,GRAZE} from './geometry.js';
import {SCORING} from '../engine/scoring.js';
import {MAX_SAMPLE_SEC,MAX_SAMPLE_PX,MAX_SUBDIVISIONS} from '../engine/rhythm/sweep.js';
import {sliceRhythmV2} from './rhythm-v2-schema.js';
const fields=(o,keys)=>Object.fromEntries(keys.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
const noteFields=['id','type','group','at','warnAt','x','y','endAt'];
const hazardFields=['id','group','type','tHit','tEnd','tWarn','x','y','size','w','h','move','angles','width','sweep','slide','axis','gap','gapEnd','open','depth','angle','turn','r0','r1','radius','half'];
// Canonical key ordering; nanosecond/1e-9 coordinate quantization avoids
// irrelevant cross-platform floating-point differences. Array order matters.
export function canonical(value){
 if(value===null||typeof value==='boolean'||typeof value==='string')return JSON.stringify(value);
 if(typeof value==='number'){
  if(!Number.isFinite(value))throw Error('Nonfinite record identity field');
  return JSON.stringify(Math.round(value*1e9)/1e9);
 }
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.keys(value).filter(k=>value[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
 throw Error('Unsupported record identity field');
}
export function fingerprint(value){
 let h=0xcbf29ce484222325n;
 for(const b of new TextEncoder().encode(canonical(value)))h=BigInt.asUintN(64,(h^BigInt(b))*0x100000001b3n);
 return h.toString(16).padStart(16,'0');
}
export const rulesFingerprint=()=>fingerprint({rules:RULES_VERSION,revision:RULE_REVISION,weight:WEIGHT,windows:WINDOWS,grace:GRACE,coverage:COVERAGE_THRESHOLDS,
 movement:[WORLD_W,WORLD_H,WALK_WORLD,DASH_WORLD,QUEUE_WORLD,DRAG_GAIN,SIM_STEP,DASH_LENGTH,DASH_BEATS,COOLDOWN_BEATS],
 collision:[CORE,GRAZE,MAX_SAMPLE_SEC,MAX_SAMPLE_PX,MAX_SUBDIVISIONS,SCORING.integrity,SCORING.invulnAfterHit]});
export function chartIdentity(track,d){
 const audio=fields(track.audio,['mp3Sha256_16','leadInSec','syncOnsetSec','songSec','fileSec']);
 if(!/^[a-f0-9]{16}$/i.test(audio.mp3Sha256_16??''))throw Error('Missing audio identity: '+track.id);
 const tempo=fields(track.tempo,['beatsPerBar','stepsPerBeat','segments','meters']);
 if(track.tempo.anchors)tempo.anchors=Array.from(track.tempo.anchors);
 const notes=sliceRhythmV2(d.rhythm,0,track.endAt);
 const payload={track:track.id,difficulty:d.id,version:d.chartVersion,audio,tempo,rules:rulesFingerprint(),clearAt:track.clearAt,endAt:track.endAt,
  notes:notes.map(n=>fields(n,noteFields)),hazards:d.chart.filter(e=>e.hazard).map(e=>fields(e,hazardFields))};
 return {recordIdentity:d.chartVersion+'-f1-'+fingerprint(payload),recordUnitCount:notes.length,recordRuleRevision:RULE_REVISION};
}
