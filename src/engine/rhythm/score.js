import {ScoreKeeper} from '../scoring.js';
import {segmentSamples} from './sweep.js';
import {RULE_REVISION} from './timing.js';
export function rankV2(accuracy,cleared){return !cleared?'F':accuracy>=.95?'S':accuracy>=.85?'A':accuracy>=.70?'B':'C';}
export class ScoreV2 extends ScoreKeeper{
 // Walk segment only. Dash immunity is evaluated at each sampled time;
 // teleport landing still calls the original point check directly.
 stepSegment(hazards,rect,x0,y0,x1,y1,from,to,dashAt,dashUntil,startAt=from){
  if(this.failed||this.final||!hazards.length)return [];
  const candidates=hazards.filter(h=>h.tHit<=to&&h.tEnd>from);
  if(!candidates.length)return [];
  const out=[];
  for(const p of segmentSamples(candidates,from,to,x0,y0,x1,y1,{rect,clock:this.geometryClock,boundaries:[startAt,dashAt,dashUntil,this.mercyUntil]})){
   if(p.t<startAt)continue;
   const events=this.step(candidates,rect,p.x,p.y,p.t,p.t>=dashAt&&p.t<dashUntil);
   out.push(...events);
   if(events.some(e=>e.kind==='hit'))break;
  }
  return out;
 }
 syncRate(){return this.rhythm.accuracy;}
 finish(cleared){
  if(this.final)return this.final;
  cleared&&=!this.failed;
  const r=this.rhythm;r.finish();
  const accuracy=r.accuracy,counts={...r.counts},fc=cleared&&r.totalWeight>0&&!counts.MISS&&!counts.BAD,ap=fc&&counts.PERFECT===r.totalWeight;
  const noHit=cleared&&!this.hits;
  return this.final={version:4,rules:'resync-1',ruleRevision:RULE_REVISION,score:Math.round(accuracy*1e6),syncRate:accuracy,accuracy,
    cleared,rank:rankV2(accuracy,cleared),hits:this.hits,noHit,fc,ap,nullSync:ap&&noHit,
    combo:r.combo,maxCombo:r.maxCombo,counts,early:r.early,late:r.late,phaseBreaks:0,holds:0,holdTotal:0,
    grazed:this.grazed.size,byType:Object.fromEntries(Object.entries(r.byType).map(([k,v])=>[k,v.total?v.earned/v.total:null]))};
 }
}
