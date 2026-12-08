// Strict current V2 record store. No classic keys are read/written by this API.
import {validResult,validRecord,recordToken,MEDALS,cleanRecord,mergeRecord} from './record-integrity.js';
export const PREFIX='nullpulse.resync.v1.best.';
const BACKUP_FORMAT='nullpulse-resync-records-1',MAX_BACKUP=5000;
const validId=(id,d,chart)=>recordToken(id)&&['normal','hard','expert'].includes(d)&&recordToken(chart);
const keyOf=(id,d,chart)=>PREFIX+id+'.'+d+'.'+chart;
function parseKey(key){
 if(typeof key!=='string'||!key.startsWith(PREFIX))return null;
 const p=key.slice(PREFIX.length).split('.');
 return p.length===3&&validId(...p)?p:null;
}
export function createResyncStore(storage=()=>globalThis.localStorage,now=()=>Date.now()){
 const matches=(r,expected)=>!expected||(r.ruleRevision===expected.recordRuleRevision&&Object.values(r.counts).reduce((a,b)=>a+b,0)===expected.recordUnitCount);
 const inspect=(id,d,chart,expected)=>{
  if(!validId(id,d,chart))return {status:'invalid-key',record:null};
  try{
   const raw=storage().getItem(keyOf(id,d,chart));
   if(raw===null)return {status:'empty',record:null};
   let value;try{value=JSON.parse(raw);}catch{return {status:'corrupt',record:null};}
   if(!validRecord(value,chart)||!matches(value,expected))return {status:'corrupt',record:null};
   return {status:'ok',record:cleanRecord(value,chart,value.at,Object.fromEntries(MEDALS.map(k=>[k,value.medals?.[k]??value[k]])))};
  }catch{return {status:'unavailable',record:null};}
 };
 const save=(id,d,chart,incoming,expected)=>{
  const old=inspect(id,d,chart,expected);
  if(!['ok','empty'].includes(old.status))return {record:old.record,newBest:false,status:old.status};
  const {record,better}=mergeRecord(old.record,incoming);
  try{
   const key=keyOf(id,d,chart),raw=JSON.stringify(record),s=storage();
   s.setItem(key,raw);
   if(s.getItem(key)!==raw)return {record:old.record,newBest:false,status:'write-failed'};
   return {record,newBest:better,status:'saved'};
  }catch{return {record:old.record,newBest:false,status:'write-failed'};}
 };
 return {
  key:keyOf,inspect,
  get(id,d,chart,expected){return inspect(id,d,chart,expected).record;},
  put(id,d,result,chart,expected){
   if(!validId(id,d,chart))return {record:null,newBest:false,status:'invalid-key'};
   if(result?.mode!=='stage'||result?.cleared!==true)return {record:inspect(id,d,chart).record,newBest:false,status:'ineligible'};
   if(!validResult(result)||!matches(result,expected))return {record:inspect(id,d,chart).record,newBest:false,status:'invalid-result'};
   const incoming=cleanRecord(result,chart,now(),Object.fromEntries(MEDALS.map(k=>[k,result[k]])));
   return save(id,d,chart,incoming,expected);
  },
  exportBackup(){
   const entries=[],issues=[];
   try{
    const s=storage();
    for(let i=0;i<s.length;i++){
     const key=s.key(i);
     if(!key?.startsWith(PREFIX))continue;
     const ids=parseKey(key);
     if(!ids){issues.push({key,status:'invalid-key'});continue;}
     const r=inspect(...ids);
     if(r.status==='ok')entries.push({id:ids[0],difficulty:ids[1],chart:ids[2],record:r.record});
     else issues.push({key,status:r.status});
    }
   }catch{issues.push({status:'unavailable'});}
   entries.sort((a,b)=>keyOf(a.id,a.difficulty,a.chart).localeCompare(keyOf(b.id,b.difficulty,b.chart)));
   return {format:BACKUP_FORMAT,exportedAt:now(),entries,issues};
  },
  importBackup(data,{dryRun=true}={}){
   // All entries validated before any write. Per-key merge is non-destructive.
   if(data?.format!==BACKUP_FORMAT||!Array.isArray(data.entries)||data.entries.length>MAX_BACKUP)
    return {status:'invalid-backup',entries:[]};
   const seen=new Set();
   for(const e of data.entries){
    if(!e||!validId(e.id,e.difficulty,e.chart)||!validRecord(e.record,e.chart))return {status:'invalid-backup',entries:[]};
    const k=keyOf(e.id,e.difficulty,e.chart);if(seen.has(k))return {status:'invalid-backup',entries:[]};seen.add(k);
   }
   const entries=data.entries.map(e=>{
    const {id,difficulty,chart,record}=e,old=inspect(id,difficulty,chart);
    const status=dryRun?(['ok','empty'].includes(old.status)?(old.record?'merge':'insert'):old.status):save(id,difficulty,chart,record).status;
    return {id,difficulty,chart,status};
   });
   return {status:dryRun?'preview':entries.every(e=>e.status==='saved')?'restored':'partial',entries};
  }
 };
}
export const resyncRecords=createResyncStore();
