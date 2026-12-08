// Structural and arithmetic validation, not anti-cheat or proof of a genuine run.
import {WEIGHT} from './timing.js';
import {rankV2} from './score.js';
export const MEDALS=Object.freeze(['fc','ap','noHit','nullSync']);
const grades=Object.keys(WEIGHT),types=['pulse','flow','trace'];
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const ratio=v=>Number.isFinite(v)&&v>=-1e-8&&v<=1+1e-8;
export const recordToken=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(v);
export function validResult(r){
 if(!obj(r)||r.version!==4||r.rules!=='resync-1'||r.mode!=='stage'||r.cleared!==true||r.progress!==1||
    !integer(r.score)||r.score>1000000||!ratio(r.accuracy)||!ratio(r.syncRate)||
    Math.abs(r.syncRate-r.accuracy)>1e-8||Math.round(r.accuracy*1e6)!==r.score||
    r.rank!==rankV2(r.accuracy,true)||!integer(r.hits)||r.hits>=4||
    !obj(r.counts)||!grades.every(k=>integer(r.counts[k]))||Object.keys(r.counts).length!==grades.length)return false;
 const total=grades.reduce((s,k)=>s+r.counts[k],0);
 const good=r.counts.PERFECT+r.counts.GREAT+r.counts.GOOD;
 const weighted=grades.reduce((s,k)=>s+r.counts[k]*WEIGHT[k],0);
 if(!Number.isSafeInteger(total)||total<1||Math.abs(weighted/total-r.accuracy)>1e-8||
    !integer(r.combo)||!integer(r.maxCombo)||r.combo>r.maxCombo||r.maxCombo>good||
    !integer(r.early)||!integer(r.late)||r.early+r.late>total||!integer(r.grazed)||
    !obj(r.byType)||!types.every(k=>r.byType[k]===null||ratio(r.byType[k])))return false;
 const fc=good===total,ap=r.counts.PERFECT===total,nh=r.hits===0;
 return r.fc===fc&&r.ap===ap&&r.noHit===nh&&r.nullSync===(ap&&nh)&&
    (!fc||r.maxCombo===total)&&
    (r.ruleRevision===undefined||recordToken(r.ruleRevision));
}
export function validRecord(r,chart){
 if(!validResult(r)||!recordToken(chart)||r.chart!==chart||!integer(r.at))return false;
 if(r.medals===undefined)return true;
 if(!obj(r.medals)||!MEDALS.every(k=>typeof r.medals[k]==='boolean'&&(!r[k]||r.medals[k])))return false;
 return (!r.medals.ap||r.medals.fc)&&(!r.medals.nullSync||r.medals.ap&&r.medals.noHit);
}
export function cleanRecord(r,chart,at,medals){
 // Do not re-export arbitrary injected fields from localStorage/imports.
 return {version:4,rules:'resync-1',...(r.ruleRevision?{ruleRevision:r.ruleRevision}:{}),
  mode:'stage',cleared:true,progress:1,score:r.score,rank:r.rank,accuracy:r.accuracy,syncRate:r.syncRate,
  hits:r.hits,combo:r.combo,maxCombo:r.maxCombo,early:r.early,late:r.late,grazed:r.grazed,
  counts:Object.fromEntries(grades.map(k=>[k,r.counts[k]])),
  byType:Object.fromEntries(types.map(k=>[k,r.byType[k]])),
  ...Object.fromEntries(MEDALS.map(k=>[k,r[k]])),chart,at,medals};
}
export function mergeRecord(old,incoming){
 const better=!old||incoming.score>old.score;
 const best=better?incoming:old;
 const medals=Object.fromEntries(MEDALS.map(k=>[k,!!(old?.medals?.[k]||old?.[k]||incoming.medals?.[k]||incoming[k])]));
 return {record:cleanRecord(best,best.chart,best.at,medals),better};
}
