import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { buildGravitySketch, SPB, BARS } from '../src/tracks/gravity-well/sketch-score.js';
import { validateRhythmV2 } from '../src/chart/rhythm-v2-schema.js';
import { RhythmV2 } from '../src/engine/rhythm/engine.js';
import { arenaRect, toPx } from '../src/chart/geometry.js';
import { radius } from '../src/engine/rhythm/timing.js';
import { eventAudioTime } from '../src/engine/rhythm/input.js';
import { paletteFor, resolveNoteMidi, selectTransientMaterial } from '../src/app/musical-sfx.js';

test('gravity sketch is isolated, deterministic and aligned to the composed bell onsets', () => {
 const s=buildGravitySketch();
 assert.deepEqual(s,buildGravitySketch());
 assert.equal(s.duration, BARS*4*SPB);
 assert.equal(s.notes.length,40);
 assert.equal(validateRhythmV2(s.notes),s.notes);
 for(const n of s.notes){
   assert.ok(s.events.some(e=>e.kind==='bell'&&Math.abs(e.beat*SPB-n.at)<1e-8&&e.midi===n.midi));
 }
 assert.ok(s.events.every(e=>e.beat>=0&&e.beat+e.duration<=BARS*4+1e-8));
});
test('gravity sketch PULSE scoring uses production RE:SYNC V2 across representative sizes',()=>{
 const s=buildGravitySketch();
 for(const [w,h] of [[320,418],[390,664],[430,900]]){
   const rect=arenaRect(w,h), engine=new RhythmV2(s.notes);
   for(const [seq,n] of s.notes.entries()){
     const [x,y]=toPx(rect,n.x,n.y);
     const hit=engine.down({seq,pointerId:seq+1,x,y,audioTime:n.at},rect,n.at);
     assert.equal(hit?.rating,'PERFECT');
   }
   engine.finish();
   assert.equal(engine.accuracy,1);
   assert.equal(engine.maxCombo,40);
 }
});

test('gravity lab routes actual PULSE hits to SODIUM GRAVITY with score metadata and no record writes', async () => {
 const html=readFileSync(new URL('../labs/gravity-well.html',import.meta.url),'utf8');
 const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];
 assert.ok(script,'standalone lab module exists');
 // Execute the actual inline module with DOM/audio transport doubles and the real score/engine.
 // Capture the SFX boundary; the existing musical-sfx tests cover actual voice construction.
 const source=script.replace(/^import .+;\s*$/gm,'');
 const sketch=buildGravitySketch(), rect=arenaRect(390,664);
 const hits=[], scheduled=[], stopped=[];
 let actions, ctx, frameCallback, writes=0;
 const noStorage=new Proxy({},{
   get(){writes++;throw Error('lab accessed persistent storage');},
   set(){writes++;throw Error('lab wrote persistent storage');},
 });
 const noop=()=>{};
 const drawing=new Proxy({}, {get:()=>noop,set:()=>true});
 const elements={
   field:{getContext:()=>drawing,getBoundingClientRect:()=>({width:390,height:664})},
   start:{},stop:{},status:{},
 };
 class LabAudioContext {
   constructor(){this.currentTime=0;this.destination={};ctx=this;}
   async resume(){}
   async close(){stopped.push('context');}
   createDynamicsCompressor(){return {threshold:{},connect:noop};}
   createGain(){return {gain:{},connect:noop};}
 }
 const window={AudioContext:LabAudioContext,localStorage:noStorage,sessionStorage:noStorage,indexedDB:noStorage};
 const document={getElementById:id=>elements[id],addEventListener:noop};
 runInNewContext(source,{
   buildGravitySketch,SPB,RhythmV2,eventAudioTime,arenaRect,toPx,radius,
   scheduleGravitySketch:(_ctx,_bus,start,events)=>{
     scheduled.push({start,events});return ()=>stopped.push('score');
   },
   bindResync:(_canvas,a)=>{actions=a;return noop;},
   playMusicalHit:(audio,event,options)=>{hits.push({audio,event,options});return true;},
   getTransientBank:noop,stopAll:()=>stopped.push('sfx'),
   window,document,localStorage:noStorage,sessionStorage:noStorage,indexedDB:noStorage,
   matchMedia:()=>({matches:false}),devicePixelRatio:1,
   ResizeObserver:class {constructor(cb){this.cb=cb;}observe(){this.cb();}},
   requestAnimationFrame:cb=>{frameCallback=cb;return 1;},cancelAnimationFrame:noop,
 });
 const input=(n,seq)=>{const [x,y]=toPx(rect,n.x,n.y);return {seq,pointerId:seq+1,x,y,audioTime:n.at};};
 assert.equal(actions.down(input(sketch.notes[0],0)),null,'no SFX before play');
 await elements.start.onclick();
 assert.equal(elements.status.textContent,'LISTEN / PLAY');
 assert.equal(scheduled.length,1);
 assert.equal(scheduled[0].start,.85,'count-in unchanged');
 assert.deepEqual(scheduled[0].events,sketch.events);
 for(const [seq,n] of sketch.notes.entries()){
   ctx.currentTime=scheduled[0].start+n.at;
   const tap=input(n,seq);
   assert.equal(actions.down(tap)?.rating,'PERFECT');
   const {event,options}=hits.at(-1);
   assert.equal(options.trackId,'gravity-well');
   assert.equal(options.root,60);
   assert.equal(options.mode,'minor');
   const palette=paletteFor(options.trackId);
   assert.equal(palette.name,'SODIUM GRAVITY');
   assert.equal(palette.bellEcho,false);
   assert.equal(event.action,'pulse');
   assert.equal(event.role,'bell');
   assert.equal(event.midi,n.midi);
   assert.equal(event.intensity,n.intensity);
   assert.equal(event.cadence,n.cadence);
   assert.equal(event.combo,seq+1);
   assert.equal(resolveNoteMidi(event,options,palette),n.midi);
   assert.equal(selectTransientMaterial(event),'shimmer');
   assert.equal(actions.down(tap),null,'duplicate input does not replay feedback');
   assert.equal(hits.length,seq+1);
 }
 ctx.currentTime=scheduled[0].start+sketch.duration+1;
 frameCallback();
 assert.equal(elements.status.textContent,'ACCURACY 100.0% · MAX COMBO 40');
 assert.equal(actions.down(input(sketch.notes[0],100)),null,'no feedback after finish');
 assert.equal(hits.length,40);
 assert.deepEqual(stopped,['sfx','score','context']);
 assert.equal(writes,0,'lab lifecycle never accesses record storage');
});
