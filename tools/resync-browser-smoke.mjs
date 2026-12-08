import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=8766,base='http://127.0.0.1:'+port;
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break;}catch{}if(i===99)throw Error('server unavailable');await new Promise(r=>setTimeout(r,50));}
 browser=await chromium.launch({headless:true,args:['--disable-background-timer-throttling']});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await page.addInitScript(()=>{localStorage.setItem('nullpulse.stage.settings',JSON.stringify({preview:false,low:true,reduced:true,flash:false}));localStorage.setItem('nullpulse.stage.v3.best.lost-signal.normal',JSON.stringify({score:123456,rank:'C',cleared:true}));});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/?resync-qa',{waitUntil:'networkidle'});
 await page.click('#enter');
 await page.waitForFunction(()=>!document.querySelector('#start').disabled&&document.querySelector('#challenge').textContent.includes('RE:SYNC'));
 assert.match(await page.locator('#track-meta').textContent(),/RE:SYNC/);
 await page.click('#start');
 await page.locator('#resync-guide').waitFor({state:'visible'});
 assert.match(await page.locator('#resync-guide').textContent(),/PULSE/);
 await page.click('#resync-start');
 await page.locator('#resync-dash').waitFor({state:'visible',timeout:25000});
 await page.waitForFunction(()=>Number(document.querySelector('#arena').dataset.songTime)>0,{},{timeout:10000});
 const bounds=await page.locator('#arena').boundingBox();
 const targets=await page.evaluate(async({w,h})=>{
  const {TRACK}=await import('/src/tracks/lost-signal/track.js');
  const {lostSignalV2}=await import('/src/tracks/lost-signal/resync.js');
  const {arenaRect,toPx}=await import('/src/chart/geometry.js');
  const r=arenaRect(w,h);
  return lostSignalV2(TRACK.difficulties[0]).rhythm.filter(n=>n.type==='pulse'&&n.at<7).map(n=>{const [x,y]=toPx(r,n.x,n.y);return {at:n.at,x,y};});
 },{w:bounds.width,h:bounds.height});
 let attempts=0;
 for(const n of targets){
  if(Number(await page.locator('#arena').getAttribute('data-song-time'))>n.at-.08)continue;
  await page.waitForFunction(t=>Number(document.querySelector('#arena').dataset.songTime)>=t,n.at-.045,{timeout:10000});
  await page.touchscreen.tap(bounds.x+n.x,bounds.y+n.y);
  attempts++;
 }
 const counts=JSON.parse(await page.locator('#arena').getAttribute('data-grades'));
 assert.ok(attempts>=4);
 assert.ok(counts.PERFECT+counts.GREAT+counts.GOOD+counts.BAD>=attempts-1,JSON.stringify(counts));
 await page.click('#pause');await page.locator('#paused').waitFor({state:'visible'});
 await page.click('#resume');
 await page.waitForFunction(()=>!document.querySelector('#paused').open);
 await page.click('#pause');await page.click('#pause-exit');
 await page.locator('#library').waitFor({state:'visible'});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('nullpulse.stage.v3.best.lost-signal.normal')).score),123456);
 await page.click('#index-open');await page.locator('#index-playable [data-track="synaptic-error"] button').click();
 await page.waitForFunction(()=>document.querySelector('#track-number').textContent==='TR.02'&&!document.querySelector('#start').disabled);
 assert.ok(!(await page.locator('#track-meta').textContent()).includes('RE:SYNC'));
 assert.deepEqual(errors,[]);
 console.log('Production-page RE:SYNC smoke: actual audio + native taps '+(counts.PERFECT+counts.GREAT+counts.GOOD+counts.BAD)+'/'+attempts+', guide, pause/resume, legacy track selection, classic record preserved.');
}catch(e){console.error(e);process.exitCode=1;}finally{await browser?.close();server.kill();}
