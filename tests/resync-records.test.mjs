import test from 'node:test';
import assert from 'node:assert/strict';
import {resyncRecords} from '../src/engine/rhythm/records.js';
test('records retain separate lifetime medals and best-run values without writing classic keys',()=>{
 const data=new Map([['nullpulse.stage.v3.best.lost-signal.normal','classic']]);
 globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 try{
  const base={mode:'stage',cleared:true,rules:'resync-1'};
  const put=(r)=>resyncRecords.put('lost-signal','normal',{...base,...r},'a');
  put({score:900000,noHit:true});put({score:990000,noHit:false,fc:true});
  const best=resyncRecords.get('lost-signal','normal','a');
  assert.equal(best.score,990000);assert.equal(best.noHit,false);assert.equal(best.medals.noHit,true);assert.equal(best.medals.fc,true);
  assert.equal(put({score:1000000,mode:'practice',ap:true}).newBest,false);
  assert.equal(put({score:1000000,cleared:false}).newBest,false);
  assert.equal(resyncRecords.get('lost-signal','normal','b'),null);assert.equal(data.get('nullpulse.stage.v3.best.lost-signal.normal'),'classic');
 }finally{delete globalThis.localStorage;}
});
