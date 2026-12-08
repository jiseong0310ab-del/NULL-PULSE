// New rules never overwrite v3 or earlier score keys. Failed runs are not ranked bests.
export const resyncRecords={
 key:(id,d,chart)=>'nullpulse.resync.v1.best.'+id+'.'+d+'.'+chart,
 get(id,d,chart){try{return JSON.parse(localStorage.getItem(this.key(id,d,chart)))||null;}catch{return null;}},
 put(id,d,result,chart){
  const old=this.get(id,d,chart);
  if(result.mode!=='stage'||!result.cleared||result.rules!=='resync-1')return {record:old,newBest:false};
  const better=!old||result.score>old.score;
  const best=better?{...result,chart,at:Date.now()}:old;
  const medals=Object.fromEntries(['fc','ap','noHit','nullSync'].map(k=>[k,!!(old?.medals?.[k]||old?.[k]||result[k])]));
  const record={...best,medals};
  try{localStorage.setItem(this.key(id,d,chart),JSON.stringify(record));}catch{}
  return {record,newBest:better};
 }
};
