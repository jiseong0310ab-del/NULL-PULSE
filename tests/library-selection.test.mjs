import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The browser entrypoint has top-level DOM/audio initialization. Execute the
// actual bounded production functions with deferred requests, not a copy.
const game=readFileSync(new URL('../src/app/game.js',import.meta.url),'utf8');
const library=readFileSync(new URL('../src/app/library.js',import.meta.url),'utf8');
function between(s,a,b){
  const i=s.indexOf(a),j=s.indexOf(b,i+1);
  assert.ok(i>=0&&j>i,a);return s.slice(i,j);
}
const source=between(game,'function selectedTrackReady()','/** Menus follow')
 +between(game,'function showEntry(i)','function difficultyView(d)')
 +between(game,'function stopPreview()','/** Tap on the selected album');
const Shelf=new Function('nearest','requestAnimationFrame','cancelAnimationFrame','clearTimeout','setTimeout','performance',
 between(library,'const CROSSFADE','export class Library')
 +between(library,'export class Library {','\n  /** Album art state').replace('export class','class')+'\n}\nreturn Library;');
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject};}
function menu(){
 return new Function('deferred',`
 let selection=0,track=null,difficulty=null,revision=0,previewRevision=0,previewPending=false,chosen='normal',scene='library';
 const calls=[],loads=[],decodes=[],nodes=new Map(),identityCache=new Map(),DIFFICULTY_IDS=['normal','hard','expert'],libraryKey='library';
 const entries=['lost-signal','synaptic-error','afterlight'].map((id,i)=>({id,no:'0'+(i+1),title:id,bpm:130,lengthSec:90,genre:id,levels:[1,2,3],theme:{}}));
 const $=id=>{if(!nodes.has(id))nodes.set(id,{dataset:{},removeAttribute(){},setAttribute(){},offsetWidth:1,textContent:'',disabled:false});return nodes.get(id)};
 const controller={busy:false,abort(){this.busy=false;calls.push(['abort'])},loadTrackBundle(entry){const d=deferred();loads.push({...d,id:entry.id});return d.promise}};
 const audio={ctx:{state:'running'},load(song){const d=deferred();decodes.push({...d,id:song.id});return d.promise}};
 const previewer={trackId:null,stop(){this.trackId=null;calls.push(['stop'])},play(song){this.trackId=song.id;calls.push(['play',song.id])}};
 const settings={preview:true},document={hidden:false},library={allowRetry(i){calls.push(['retry',i])}};
 const audioPilot={applyToTrack:x=>x.id==='synaptic-error'?{...x}:x},applyTheme=()=>{},uiOf=()=>({entrance:'fall'}),duration=x=>x,isResync=()=>true,releaseResync=x=>x,songTitle=e=>{$('song').textContent=e.title},syncPhantomUI=()=>{},syncAudioPilotUI=()=>{},renderDifficulties=()=>{},store=(k,v)=>calls.push(['store',v]),loading=(x='')=>calls.push(['status',x]),choose=c=>{difficulty=c;chosen=c.id;calls.push(['choose',entries[selection].id,track.id,c.id])},difficultyView=x=>x,watchContext=()=>{},previewState=()=>{},previewMeter=()=>{};
 ${source}
 const bundle=id=>({...entries.find(e=>e.id===id),difficulties:DIFFICULTY_IDS.map(id=>({id}))});
 return{showEntry,commitEntry,autoPreview,stopPreview,loads,decodes,calls,settings,controller,document,
 resolveLoad:(n,id=loads[n].id)=>loads[n].resolve(bundle(id)),
 state:()=>({selection:entries[selection].id,track:track?.id??null,difficulty:difficulty?.id??null,preview:previewer.trackId,pending:previewPending,playDisabled:$('start').disabled,practiceDisabled:$('practice').disabled,meta:$('track-meta').textContent}),
 hide:()=>{scene='title';++revision;stopPreview()},reveal:()=>{scene='library'}};
 `)(deferred);
}
const flush=async()=>{await Promise.resolve();await Promise.resolve()};
test('late A cannot publish after focus B; PLAY stays disabled until B is loaded',async()=>{
 const m=menu();m.showEntry(0);const a=m.commitEntry(0);m.showEntry(1);m.resolveLoad(0);await a;
 assert.equal(m.state().track,null);assert.equal(m.state().difficulty,null);
 assert.equal(m.state().playDisabled,true);assert.equal(m.state().practiceDisabled,true);
 assert.ok(m.state().meta.includes('synaptic-error'));assert.equal(m.decodes.length,0);
 const b=m.commitEntry(1);m.resolveLoad(1);await b;
 assert.equal(m.state().track,'synaptic-error');assert.equal(m.state().playDisabled,false);
 m.decodes[0].resolve({});await flush();assert.equal(m.state().preview,'synaptic-error');
});
test('A → B → A and out-of-order success/failure accept newest A only',async()=>{
 const m=menu();m.showEntry(0);const a=m.commitEntry(0);m.showEntry(1);const b=m.commitEntry(1);
 m.showEntry(0);const latest=m.commitEntry(0);m.resolveLoad(0);m.loads[1].reject(Error('obsolete'));await Promise.all([a,b]);
 assert.equal(m.state().track,null);assert.ok(!m.calls.some(c=>c[0]==='retry'));
 m.resolveLoad(2);await latest;assert.equal(m.state().track,'lost-signal');assert.equal(m.decodes.length,1);
});
test('active and pending previews cancel without changing opt-in',async()=>{
 const m=menu();m.showEntry(0);const a=m.commitEntry(0);m.resolveLoad(0);await a;
 m.decodes[0].resolve({});await flush();assert.equal(m.state().preview,'lost-signal');
 m.showEntry(1);assert.equal(m.state().preview,null);assert.equal(m.settings.preview,true);
 const b=m.commitEntry(1);m.resolveLoad(1);await b;m.showEntry(2);m.decodes[1].resolve({});await flush();assert.equal(m.state().preview,null);
 const c=m.commitEntry(2);m.resolveLoad(2);await c;m.decodes[2].resolve({});await flush();assert.equal(m.state().preview,'afterlight');
});
test('failure can retry; wrong bundle, obsolete scene and hidden decode cannot publish',async()=>{
 const m=menu();m.showEntry(0);const a=m.commitEntry(0);m.loads[0].reject(Error('load'));await a;
 assert.deepEqual(m.calls.filter(c=>c[0]==='retry'),[['retry',0]]);
 const wrong=m.commitEntry(0);m.resolveLoad(1,'afterlight');await wrong;assert.equal(m.state().track,null);
 const late=m.commitEntry(0);m.hide();m.resolveLoad(2);await late;assert.equal(m.state().track,null);
 await m.commitEntry(0);assert.equal(m.loads.length,3);
 m.reveal();m.showEntry(0);const fresh=m.commitEntry(0);m.resolveLoad(3);await fresh;
 m.document.hidden=true;m.decodes[0].resolve({});await flush();assert.equal(m.state().preview,null);
});
test('preview off stays off; same-track reentry keeps pending start, changed focus cancels it',async()=>{
 const m=menu();m.settings.preview=false;m.showEntry(0);const a=m.commitEntry(0);m.resolveLoad(0);await a;
 m.controller.busy=true;m.showEntry(0);await m.commitEntry(0);assert.equal(m.controller.busy,true);
 assert.equal(m.state().playDisabled,true);assert.equal(m.loads.length,1);
 m.showEntry(1);assert.equal(m.controller.busy,false);assert.ok(m.calls.some(c=>c[0]==='abort'));
 const b=m.commitEntry(1);m.resolveLoad(1);await b;assert.equal(m.decodes.length,0);assert.equal(m.settings.preview,false);
});
test('actual shelf: focus round trip, instant selection, retry and leave cancel callbacks',()=>{
 let next=0;const frames=new Map(),timers=new Map(),commits=[],focus=[];
 const raf=fn=>{frames.set(++next,fn);return next},cancel=id=>frames.delete(id);
 const timeout=fn=>{timers.set(++next,fn);return next},clear=id=>timers.delete(id);
 const C=Shelf((centres,mid)=>centres.reduce((a,x,i)=>Math.abs(x-mid)<Math.abs(centres[a]-mid)?i:a,0),raf,cancel,clear,timeout,{now:()=>100});
 const shelf=Object.create(C.prototype),button=()=>({setAttribute(){},focus(){}});
 const stage=()=>({running:false,idle:false,play(){this.running=true},still(){this.running=false;this.idle=true},release(){},stop(){}});
 Object.assign(shelf,{root:{hidden:false,dataset:{}},focus:-1,committed:-1,entryFrame:0,settle:0,steering:null,
 cards:[0,1,2].map(i=>({firstChild:button(),dataset:{},toggleAttribute(){},offsetLeft:i*100,offsetWidth:100})),
 shelf:[0,1,2].map(i=>({id:String(i),no:String(i),title:String(i)})),stages:[stage(),stage(),stage()],ticks:[button(),button(),button()],
 tickStrip:{scrollWidth:100,clientWidth:100},scene:{},backdrop:{play(){},draw(){},stop(){}},
 reduced:()=>true,onCommit:i=>commits.push(i),onFocus:i=>focus.push(i),
 track:{clientWidth:100,scrollLeft:0,scrollTo({left}){this.scrollLeft=left}}});
 shelf.enter(0);const [id,fn]=frames.entries().next().value;frames.delete(id);fn();shelf.commit();assert.deepEqual(commits,[0]);
 shelf.track.scrollLeft=100;shelf.scrolled();shelf.track.scrollLeft=0;shelf.scrolled();shelf.commit();
 assert.deepEqual(focus,[0,1,0]);assert.deepEqual(commits,[0,0]);
 shelf.select(2);shelf.commit();assert.deepEqual(commits,[0,0,2]);shelf.allowRetry(2);shelf.select(2);assert.deepEqual(commits,[0,0,2,2]);
 // A previous swipe's debounce must not commit midway through a new smooth selection.
 shelf.track.scrollLeft=100;shelf.scrolled();assert.equal(timers.size,1);
 shelf.reduced=()=>false;shelf.select(0);assert.equal(timers.size,0);assert.equal(shelf.steering,0);
 shelf.scrolled();shelf.commit();assert.equal(commits.at(-1),0);
 shelf.reduced=()=>true;
 shelf.enter(1);shelf.select(0);assert.equal(frames.size,0);assert.equal(commits.at(-1),0);
 shelf.enter(1);shelf.root.hidden=true;shelf.leave();shelf.commit();shelf.scrolled();
 assert.equal(frames.size,0);assert.equal(timers.size,0);assert.equal(commits.at(-1),0);
});
