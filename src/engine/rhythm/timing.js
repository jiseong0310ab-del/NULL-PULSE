// RE:SYNC v2 candidate rules. Legacy windows remain untouched.
export const RULES_VERSION='resync-1';
// Bump on any behavior change not captured by the numeric rules fingerprint.
export const RULE_REVISION='swept-motion-6';
export const WEIGHT=Object.freeze({PERFECT:1,GREAT:.8,GOOD:.5,BAD:.1,MISS:0});
export const WINDOWS=Object.freeze({pulse:[.045,.09,.135,.18],trace:[.045,.09,.135,.18], 'trace-point':[.045,.09,.135,.18],flow:[.07,.13,.18,.22]});
export const GRACE=.1;
export const grade=(type,error)=>{
 if(!Number.isFinite(error)||!WINDOWS[type])return 'MISS';
 const i=WINDOWS[type].findIndex(w=>Math.abs(error)<=w+1e-9);
 return i<0?'MISS':['PERFECT','GREAT','GOOD','BAD'][i];
};
export const radius=(type,rect)=>type==='flow'?Math.max(18,rect.w*.055):type==='trace-point'?Math.max(28,rect.w*.08):Math.max(32,rect.w*.075);
