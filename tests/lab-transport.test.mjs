import test from 'node:test';
import assert from 'node:assert/strict';
import { LabTransport } from '../lab/transport.js';
const fixture={song:{id:'s'},countIn:-1.5};
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function fake(){
 const calls=[],audio={
   calls,
   async unlock(){calls.push('unlock');},
   async load(){calls.push('load');return {buffer:{}};},
   attach(song,decoded,callbacks){
     calls.push('attach');this.callbacks=callbacks;
     const c={userOffsetSec:.02,playing:false,async play(from){calls.push(['play',from]);this.playing=true;return true;},audibleTime:()=>.25};
     this.conductor=c;return c;
   },
   stop(){calls.push('stop');if(this.conductor)this.conductor.playing=false;this.conductor=null;}
 };
 return audio;
}
test('unlock before loading and play count-in compensated for existing offset',async()=>{
 const a=fake(),states=[],t=new LabTransport(a,{onState:s=>states.push(s)});
 assert.equal(await t.start(fixture),true);
 assert.deepEqual(a.calls,['stop','unlock','load','attach',['play',-1.52]]);
 assert.deepEqual(states,['loading','playing']);
 assert.equal(t.time(),.25);
 t.stop('finished');assert.equal(t.time(),null);assert.equal(t.state,'finished');
});
test('a stopped generation cannot attach a late decoded result',async()=>{
 const a=fake(),d=deferred();a.load=()=>d.promise;const t=new LabTransport(a);
 const started=t.start(fixture);
 await Promise.resolve();t.stop('interrupted');d.resolve({buffer:{}});
 assert.equal(await started,false);assert.equal(t.state,'interrupted');
 assert.ok(!a.calls.includes('attach'));
});
test('old load cannot overwrite newer start',async()=>{
 const a=fake(),first=deferred();let n=0;a.load=()=>++n===1?first.promise:Promise.resolve({buffer:{}});
 const t=new LabTransport(a),older=t.start(fixture);
 await Promise.resolve();
 assert.equal(await t.start(fixture),true);const active=t.conductor;
 first.resolve({buffer:{}});assert.equal(await older,false);
 assert.equal(t.conductor,active);assert.equal(t.state,'playing');
});
test('audio interruption stops current session; stale callbacks are ignored',async()=>{
 const a=fake(),t=new LabTransport(a);await t.start(fixture);
 const stale=a.callbacks.interrupt;await t.start(fixture);
 stale();assert.equal(t.state,'playing');
 a.callbacks.interrupt();assert.equal(t.state,'interrupted');assert.equal(t.time(),null);
});
test('load errors are explicit and permit retry',async()=>{
 const a=fake(),t=new LabTransport(a);
 a.load=async()=>{throw new Error('offline');};
 assert.equal(await t.start(fixture),false);assert.equal(t.state,'error');assert.match(t.error.message,/offline/);
 a.load=async()=>({buffer:{}});
 assert.equal(await t.start(fixture),true);
});
