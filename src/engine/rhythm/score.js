import {ScoreKeeper} from '../scoring.js';
export function rankV2(accuracy,cleared){return !cleared?'F':accuracy>=.95?'S':accuracy>=.85?'A':accuracy>=.70?'B':'C';}
export class ScoreV2 extends ScoreKeeper{
 syncRate(){return this.rhythm.accuracy;}
 finish(cleared){
  if(this.final)return this.final;
  cleared&&=!this.failed;
  const r=this.rhythm;r.finish();
  const accuracy=r.accuracy,counts={...r.counts},fc=cleared&&r.totalWeight>0&&!counts.MISS&&!counts.BAD,ap=fc&&counts.PERFECT===r.totalWeight;
  const noHit=cleared&&!this.hits;
  return this.final={version:4,rules:'resync-1',ruleRevision:'trace-flow-tempo-3',score:Math.round(accuracy*1e6),syncRate:accuracy,accuracy,
    cleared,rank:rankV2(accuracy,cleared),hits:this.hits,noHit,fc,ap,nullSync:ap&&noHit,
    combo:r.combo,maxCombo:r.maxCombo,counts,early:r.early,late:r.late,phaseBreaks:0,holds:0,holdTotal:0,
    grazed:this.grazed.size,byType:Object.fromEntries(Object.entries(r.byType).map(([k,v])=>[k,v.total?v.earned/v.total:null]))};
 }
}
