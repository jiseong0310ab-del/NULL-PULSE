import test from 'node:test';
import assert from 'node:assert/strict';
import {createResyncStore} from '../src/engine/rhythm/records.js';
import {validResult} from '../src/engine/rhythm/record-integrity.js';
import {rankV2,ScoreV2} from '../src/engine/rhythm/score.js';
import {RhythmV2} from '../src/engine/rhythm/engine.js';
import {recordSummary} from '../src/app/library-model.js';
const result=(counts,hits=0)=>{
 const c={PERFECT:0,GREAT:0,GOOD:0,BAD:0,MISS:0,...counts},total=Object.values(c).reduce((a,b)=>a+b,0);
 const accuracy=(c.PERFECT+.8*c.GREAT+.5*c.GOOD+.1*c.BAD)/total,fc=!c.MISS&&!c.BAD,ap=c.PERFECT===total,noHit=!hits;
 return {version:4,rules:'resync-1',ruleRevision:'swept-motion-6',mode:'stage',cleared:true,progress:1,
  score:Math.round(accuracy*1e6),rank:rankV2(accuracy,true),accuracy,syncRate:accuracy,hits,
  combo:fc?total:0,maxCombo:fc?total:Math.max(0,c.PERFECT+c.GREAT+c.GOOD),early:0,late:0,grazed:0,counts:c,
  byType:{pulse:accuracy,flow:null,trace:null},fc,ap,noHit,nullSync:ap&&noHit};
};
function fixture(){
 const data=new Map([['nullpulse.stage.v3.best.lost-signal.normal','classic']]);
 const storage={get length(){return data.size;},key:i=>[...data.keys()][i]??null,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const store=createResyncStore(()=>storage,()=>123);
 const put=r=>store.put('lost-signal','normal',r,'a');
 return {store,data,storage,put,key:store.key('lost-signal','normal','a')};
}
test('separate lifetime medals, actual best run and classic records preserved',()=>{
 const {store,data,put}=fixture();
 put(result({PERFECT:9,MISS:1}));put(result({PERFECT:10},1));
 const best=store.get('lost-signal','normal','a');
 assert.equal(best.score,1000000);assert.equal(best.noHit,false);assert.equal(best.medals.noHit,true);
 assert.equal(best.medals.ap,true);assert.equal(best.medals.nullSync,false);
 assert.equal(recordSummary(best).noHit,true);
 assert.equal(put({...result({PERFECT:10}),mode:'practice'}).status,'ineligible');
 assert.equal(put({...result({PERFECT:10}),cleared:false}).status,'ineligible');
 assert.equal(store.get('lost-signal','normal','b'),null);
 assert.equal(data.get('nullpulse.stage.v3.best.lost-signal.normal'),'classic');
});
test('invalid score, rank, totals and false medals refused; corrupt stored bytes preserved',()=>{
 const {store,data,put,key}=fixture(),r=result({PERFECT:9,MISS:1});
 for(const bad of [{score:NaN},{score:999999},{rank:'S'},{counts:{...r.counts,MISS:0}},{ap:true},{hits:-1},{maxCombo:11}]){
  assert.equal(put({...r,...bad}).status,'invalid-result');
 }
 assert.equal(data.has(key),false);
 data.set(key,'broken json');assert.equal(store.inspect('lost-signal','normal','a').status,'corrupt');
 assert.equal(put(r).status,'corrupt');assert.equal(data.get(key),'broken json');
});
test('storage failure does not advertise saved record or new best',()=>{
 const {store,storage,put}=fixture();put(result({PERFECT:9,MISS:1}));
 storage.setItem=()=>{throw Error('quota');};
 const x=put(result({PERFECT:10}));
 assert.equal(x.status,'write-failed');assert.equal(x.newBest,false);assert.equal(x.record.score,900000);
 assert.equal(createResyncStore(()=>{throw Error('blocked');}).inspect('lost-signal','normal','a').status,'unavailable');
});
test('backup defaults to read-only preview; merge preserves higher score and independent medals',()=>{
 const a=fixture(),b=fixture();
 a.put(result({PERFECT:10},1));b.put(result({PERFECT:9,MISS:1}));
 const backup=a.store.exportBackup();assert.equal(backup.entries.length,1);
 assert.equal(b.store.importBackup(backup).status,'preview');assert.equal(b.store.get('lost-signal','normal','a').score,900000);
 assert.equal(b.store.importBackup(backup,{dryRun:false}).status,'restored');
 const record=b.store.get('lost-signal','normal','a');assert.equal(record.score,1000000);assert.equal(record.medals.noHit,true);assert.equal(record.medals.nullSync,false);
 assert.equal(b.data.get('nullpulse.stage.v3.best.lost-signal.normal'),'classic');
});
test('backup rejects duplicate or malformed entries before writing, never overwrites corruption',()=>{
 const a=fixture(),b=fixture();a.put(result({PERFECT:10}));
 const backup=a.store.exportBackup(),entry=backup.entries[0];
 assert.equal(b.store.importBackup({...backup,entries:[entry,entry]},{dryRun:false}).status,'invalid-backup');
 assert.equal(b.store.importBackup({...backup,entries:[entry,{...entry,id:'bad.id'}]},{dryRun:false}).status,'invalid-backup');
 assert.equal(b.data.has(b.key),false);
 b.data.set(b.key,'bad');assert.equal(b.store.importBackup(backup,{dryRun:false}).status,'partial');assert.equal(b.data.get(b.key),'bad');
 assert.equal(b.store.exportBackup().issues[0].status,'corrupt');
});
test('actual engine result satisfies integrity schema',()=>{
 const notes=[{id:'a',type:'pulse',at:1,warnAt:.5,x:.5,y:.5},{id:'b',type:'pulse',at:2,warnAt:1.5,x:.5,y:.5}];
 const rhythm=new RhythmV2(notes),score=new ScoreV2({rhythm,hazardCount:0,beatSec:.5});
 rhythm.settle(notes[0],0,'TAP',1);rhythm.settle(notes[1],.08,'TAP',2);
 const r={...score.finish(true),mode:'stage',progress:1};assert.equal(validResult(r),true);
 assert.equal(fixture().put(r).status,'saved');
});

test('current chart identity rejects mismatched unit totals and rule revision',()=>{
 const {store,put,key,data}=fixture(),r=result({PERFECT:10});
 const expected={recordRuleRevision:r.ruleRevision,recordUnitCount:10};
 assert.equal(store.put('lost-signal','normal',r,'a',{...expected,recordUnitCount:11}).status,'invalid-result');
 assert.equal(store.put('lost-signal','normal',r,'a',{...expected,recordRuleRevision:'different'}).status,'invalid-result');
 assert.equal(store.put('lost-signal','normal',r,'a',expected).status,'saved');
 assert.equal(store.inspect('lost-signal','normal','a',{...expected,recordUnitCount:11}).status,'corrupt');
 assert.equal(store.get('lost-signal','normal','a',expected).score,1000000);
});
