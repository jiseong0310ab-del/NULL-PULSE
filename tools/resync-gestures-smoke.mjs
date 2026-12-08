// Exercise the real production page with native Chromium touch events and actual audio.
// No game-state injection, teleport hooks, or replacement charts.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import {trackById} from '../src/tracks/registry.js';
import {releaseResync} from '../src/chart/resync-release.js';
import {arenaRect,toPx} from '../src/chart/geometry.js';
const port=8767,base='http://127.0.0.1:'+port;
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clamp=x=>Math.max(0,Math.min(1,x));
let browser;
async function open(trackId){
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('nullpulse.stage.settings',JSON.stringify({preview:false,low:true,reduced:true,flash:false})));
 await page.goto(base+'/?resync-qa',{waitUntil:'networkidle'});
 await page.click('#enter');
 await page.waitForFunction(()=>!document.querySelector('#start').disabled);
 if(trackId!=='lost-signal'){
  await page.click('#index-open');await page.locator('#index-playable [data-track="'+trackId+'"] button').click();
  await page.waitForFunction(()=>document.querySelector('#track-number').textContent==='TR.03'&&!document.querySelector('#start').disabled);
 }
 const track=releaseResync(await trackById(trackId).load()),d=track.difficulties.find(x=>x.id==='normal');
 return {page,errors,track,d};
}
const events=async page=>JSON.parse(await page.locator('#arena').getAttribute('data-events')||'[]');
const clock=async page=>Number(await page.locator('#arena').getAttribute('data-song-time'));
const waitAt=(page,t)=>page.waitForFunction(s=>Number(document.querySelector('#arena').dataset.songTime)>=s,t,{timeout:20000});
async function practice(ctx,index){
 const {page,track}=ctx;
 await page.click('#practice');await page.locator('#sections button').nth(index).click();
 await page.locator('#resync-dash').waitFor({state:'visible',timeout:25000});
 const bounds=await page.locator('#arena').boundingBox(),rect=arenaRect(bounds.width,bounds.height);
 const cdp=await page.context().newCDPSession(page);
 const send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:bounds.x+x,y:bounds.y+y,id:1,radiusX:3,radiusY:3,force:1}]});
 await waitAt(page,track.sections[index].start);
 return {rect,send};
}
function sectionIndex(track,a,b){
 return track.sections.findIndex(s=>a.at>=s.start+.12&&b.at<s.end-.3);
}
async function flowTrial(){
 const ctx=await open('lost-signal'),{page,track,d}=ctx;
 const choices=d.rhythm.flatMap((n,i)=>{
  const p=d.rhythm[i-1];
  if(n.type!=='flow'||p?.type!=='pulse')return [];
  const index=sectionIndex(track,p,n),gap=n.at-p.at;
  if(index<0||gap<.4||gap>1.6)return [];
  return [{p,n,index,offset:p.at-track.sections[index].start}];
 }).sort((a,b)=>a.offset-b.offset);
 assert.ok(choices.length,'no FLOW practice fixture');
 const {p,n,index}=choices[0],{rect,send}=await practice(ctx,index);
 const [ax,ay]=toPx(rect,p.x,p.y),[bx,by]=toPx(rect,n.x,n.y),dx=bx-ax,dy=by-ay,dist=Math.hypot(dx,dy);
 await waitAt(page,p.at-.025);await send('touchStart',ax,ay);
 // Transition from the very same PULSE contact to relative drag. Preserve the 5px deadzone.
 const begin=Math.max(p.at,n.at-dist/300-.07),deadline=Date.now()+8000;
 while(Date.now()<deadline){
  const t=await clock(page);
  if(t>=n.at+.12)break;
  const u=clamp((t-begin)/(n.at-begin));
  if(u>0){const travel=5+dist*u/1.25;await send('touchMove',ax+dx/dist*travel,ay+dy/dist*travel);}
  await sleep(12);
 }
 await send('touchEnd');await waitAt(page,n.at+.15);
 const judged=await events(page);
 assert.ok(judged.some(e=>e.id===p.id&&e.rating!=='MISS'),'PULSE head not judged '+JSON.stringify(judged));
 assert.ok(judged.some(e=>e.id===n.id&&e.rating!=='MISS'),'FLOW not collected by real drag '+JSON.stringify(judged));
 assert.deepEqual(ctx.errors,[]);
 console.log('Native PULSE-to-FLOW gesture passed:',p.id,n.id);
 await page.close();
}
async function traceTrial(){
 const ctx=await open('afterlight'),{page,track,d}=ctx,groups=new Map();
 for(const n of d.rhythm)if(n.group){if(!groups.has(n.group))groups.set(n.group,[]);groups.get(n.group).push(n);}
 const choices=[...groups.values()].flatMap(g=>{
  const index=sectionIndex(track,g[0],g.at(-1));
  return index<0?[]:[{g,index,offset:g[0].at-track.sections[index].start}];
 }).sort((a,b)=>a.offset-b.offset);
 assert.ok(choices.length,'no TRACE practice fixture');
 const {g,index}=choices[0],{rect,send}=await practice(ctx,index);
 const head=g[0],tail=g.at(-1),[x,y]=toPx(rect,head.x,head.y);
 await waitAt(page,head.at-.025);await send('touchStart',x,y);
 const deadline=Date.now()+15000;
 while(Date.now()<deadline){
  const t=await clock(page);if(t>=tail.at+.12)break;
  const look=t+.022;
  let a=g[0],b=g.at(-1);
  for(let i=1;i<g.length;i++)if(look<=g[i].at){a=g[i-1];b=g[i];break;}
  const u=clamp((look-a.at)/(b.at-a.at)),[px,py]=toPx(rect,a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u);
  await send('touchMove',px,py);await sleep(12);
 }
 await send('touchEnd');await waitAt(page,tail.at+.15);
 const judged=await events(page);
 for(const n of g)assert.ok(judged.some(e=>e.id===n.id&&e.rating!=='MISS'),'TRACE unit not judged: '+n.id+' '+JSON.stringify(judged));
 assert.deepEqual(ctx.errors,[]);
 console.log('Native TRACE gesture passed:',g.length+' units',g[0].group);
 // Let the practice section end naturally and exercise the real result view without saving a best.
 await page.locator('#result').waitFor({state:'visible',timeout:35000});
 assert.match(await page.locator('#stats').textContent(),/TRACE/);
 const keys=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('nullpulse.resync.v1.best.')));
 assert.deepEqual(keys,[]);assert.deepEqual(ctx.errors,[]);
 console.log('Practice result and no record write passed');
 await page.close();
}
async function regrabTrial(){
 const ctx=await open('afterlight'),{page,track,d}=ctx,groups=new Map();
 for(const n of d.rhythm)if(n.group){if(!groups.has(n.group))groups.set(n.group,[]);groups.get(n.group).push(n);}
 const choices=[...groups.values()].flatMap(g=>{
  const a=g[0],b=g.at(-1),index=sectionIndex(track,a,b);
  if(index<0||!b.sustain||b.at-a.at<.65||a.x!==b.x||a.y!==b.y)return [];
  return [{g,index,offset:a.at-track.sections[index].start}];
 }).sort((a,b)=>a.offset-b.offset);
 assert.ok(choices.length,'no recovery HOLD fixture');
 const {g,index}=choices[0],{rect,send}=await practice(ctx,index);
 const head=g[0],tail=g.at(-1),[x,y]=toPx(rect,head.x,head.y);
 await waitAt(page,head.at-.025);await send('touchStart',x,y);
 const mid=head.at+(tail.at-head.at)*.32;
 await waitAt(page,mid);
 await page.click('#pause');await page.locator('#paused').waitFor({state:'visible'});
 await send('touchEnd');
 const frozen=await clock(page);
 assert.ok(frozen<tail.at-.20,'pause happened after useful recovery window');
 await sleep(150);
 assert.equal(await clock(page),frozen,'paused song clock advanced');
 const before=await events(page);
 assert.equal(before.filter(e=>e.id===head.id&&e.rating!=='MISS').length,1);
 await page.click('#resume');
 await page.waitForFunction(()=>!document.querySelector('#paused').open);
 await waitAt(page,frozen+.025);
 await send('touchStart',x,y);
 await waitAt(page,tail.at+.10);
 await send('touchEnd');
 const judged=await events(page);
 assert.equal(judged.filter(e=>e.id===head.id).length,1,'head was judged more than once');
 assert.ok(judged.some(e=>e.id===tail.id&&e.rating!=='MISS'),'HOLD recovery did not settle tail: '+JSON.stringify(judged));
 assert.deepEqual(ctx.errors,[]);
 console.log('Native HOLD pause/regrab passed:',head.id,tail.id);
 await page.close();
}
try{
 for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break;}catch{}if(i===99)throw Error('server unavailable');await sleep(50);}
 browser=await chromium.launch({headless:true,args:['--disable-background-timer-throttling']});
 await flowTrial();await traceTrial();await regrabTrial();
}catch(e){console.error(e);process.exitCode=1;}finally{await browser?.close();server.kill();}
