// Experimental input policies; never change legacy production grading here.
import { grade, WEIGHT, WINDOW } from '../src/engine/pulse-sync.js';
export const MISS_GRACE = 0.1;
export const B2_WINDOWS = Object.freeze({PERFECT:.045,GREAT:.090,GOOD:.135,BAD:.180});
export const B2_WEIGHT = Object.freeze({PERFECT:1,GREAT:.8,GOOD:.5,BAD:.1,MISS:0});
export function gradeB2(error){
  if(!Number.isFinite(error))return 'MISS';
  const t=Math.abs(error);
  for(const [rating,limit] of Object.entries(B2_WINDOWS))if(t<=limit+1e-10)return rating;
  return 'MISS';
}
export const TAP_POLICIES=Object.freeze({
  B:Object.freeze({grade,weight:WEIGHT,window:WINDOW,centerPriority:false}),
  B2:Object.freeze({grade:gradeB2,weight:B2_WEIGHT,window:B2_WINDOWS.BAD,centerPriority:true})
});
export function touchRadius(mode,scale){
  if(!Number.isFinite(scale)||scale<=0)throw new RangeError('Invalid display scale');
  return Math.max(22.4,(mode==='B2'?32:26)/scale);
}
