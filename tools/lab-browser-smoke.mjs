// Browser integration smoke, intentionally distinct from human timing/feel validation.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const port=8765,base='http://127.0.0.1:'+port;
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
  for(let i=0;i<100;i++){
    try{if((await fetch(base+'/lab/')).ok)break;}catch{}
    if(i===99)throw new Error('HTTP server did not start');
    await new Promise(r=>setTimeout(r,50));
  }
  browser=await chromium.launch({headless:true,args:['--disable-background-timer-throttling']});
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/lab/',{waitUntil:'networkidle'});
  await page.locator('#arena').waitFor({state:'visible'});
  assert.equal(await page.title(),'NULL//PULSE — INPUT LAB');
  const bounds=await page.locator('#arena').boundingBox();
  assert.ok(bounds.width>100&&bounds.height>100);
  assert.ok(Math.abs(bounds.width/bounds.height-390/664)<.003);
  // Snapshot record state before lab; neither mode is allowed to persist scores.
  const records=()=>page.evaluate(()=>JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));
  const initial=await records();
  async function start(mode){
    await page.selectOption('#mode',mode);
    await page.click('#start');
    await page.waitForFunction(()=>document.querySelector('#overlay').hidden,{},{timeout:25000});
    await page.waitForFunction(()=>Number(document.querySelector('#time').textContent)>.2,{},{timeout:6000});
  }
  await start('A');
  await page.touchscreen.tap(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await page.click('#dash');
  await page.click('#stop');
  assert.match(await page.locator('#status').textContent(),/중단/);
  assert.equal(await page.locator('#start').isEnabled(),true);
  assert.equal(await records(),initial);
  await start('B2');
  const target=await page.evaluate(async()=>{
    const {makeFixture}=await import('/lab/fixture.js');
    const {WORLD_RECT}=await import('/lab/world.js');
    const n=makeFixture('normal').notes.find(n=>n.at>1.5);
    return {at:n.at,x:WORLD_RECT.l+n.x*WORLD_RECT.w,y:WORLD_RECT.t+n.y*WORLD_RECT.h};
  });
  // Aim at the displayed timing readout, not an artificial perfect-time hook.
  await page.waitForFunction(t=>Number(document.querySelector('#time').textContent)>=t,target.at-.06,{timeout:10000});
  await page.touchscreen.tap(bounds.x+target.x*bounds.width/390,bounds.y+target.y*bounds.height/664);
  await page.waitForFunction(()=>Number(document.querySelector('#time').textContent)>3,{},{timeout:6000});
  await page.waitForFunction(()=>document.querySelector('#overlay').textContent==='COMPLETE',{},{timeout:30000});
  const report=await page.locator('#report').textContent();
  assert.match(report,/NORMAL \/ B2/);
  assert.match(report,/WARP [1-9]/,'direct tap should trigger at least one warp');
  assert.equal(await records(),initial);
  assert.deepEqual(errors,[]);
  await page.selectOption('#difficulty','hard');
  await start('A');
  await page.setViewportSize({width:420,height:880});
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('화면 크기 변경'),{},{timeout:5000});
  assert.equal(await page.locator('#start').isEnabled(),true);
  assert.deepEqual(errors,[]);
  console.log('Browser smoke: real audio, A start/stop, B2 tap/warp/complete, resize interruption, no record writes, no page errors.');
}catch(e){
  console.error(e);process.exitCode=1;
}finally{
  await browser?.close();server.kill();
}
