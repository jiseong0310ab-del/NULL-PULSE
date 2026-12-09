// C03: actual pixel capture of the isolated lab, not gameplay or device performance.
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';

const root=resolve(process.argv[2]??'.'), out=resolve(process.argv[3]??'../cinegraph-captures');
await mkdir(out,{recursive:false}); // do not overwrite previous evidence
const sha=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const evidence={sha,status:'PARTIAL',viewport:{width:390,height:844,dpr:2},browser:null,frames:[],checks:{},errors:[],
  scope:'isolated fixed-time LDR shader; not live gameplay, real audio, iPhone, visual quality or FPS evidence'};
let server,browser;
const save=()=>writeFile(join(out,'manifest.json'),JSON.stringify(evidence,null,2)+'\n');
const capture=async(locator,name,meta={})=>{
  const file=join(out,name);
  const data=await locator.screenshot({path:file,timeout:15000});
  evidence.frames.push({file:name,bytes:(await stat(file)).size,...meta});
  await save();
  return data;
};
try{
  server=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1','--directory',root],{stdio:['ignore','pipe','pipe']});
  const port=await new Promise((resolve,reject)=>{
    let text='';
    const timer=setTimeout(()=>reject(Error('HTTP server startup timeout')),10000);
    server.once('error',e=>{clearTimeout(timer);reject(e);});
    server.once('exit',code=>{clearTimeout(timer);reject(Error('HTTP server exited '+code));});
    server.stdout.on('data',chunk=>{
      text+=chunk.toString();
      const match=text.match(/port (\d+)/);
      if(match){clearTimeout(timer);resolve(Number(match[1]));}
    });
    server.stderr.resume();
  });
  const base='http://127.0.0.1:'+port;
  // Explicit software GPU only on the local trusted CI page. Never measure phone FPS here.
  browser=await chromium.launch({headless:true,timeout:30000,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  evidence.browser=browser.version();
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'no-preference'});
  function monitor(page){
    page.on('pageerror',e=>evidence.errors.push('pageerror: '+e.message));
    page.on('requestfailed',req=>evidence.errors.push('requestfailed: '+req.url()));
    page.on('response',res=>{if(res.status()>=400)evidence.errors.push('HTTP '+res.status()+' '+res.url());});
    page.on('console',msg=>{if(msg.type()==='error')evidence.errors.push('console: '+msg.text());});
  }
  const page=await context.newPage();monitor(page);
  const url=base+'/labs/cinegraph.html';
  await page.goto(url,{waitUntil:'load',timeout:20000});
  await page.waitForFunction(()=>window.cinegraph?.ready,{timeout:15000});
  assert.equal(await page.evaluate(()=>window.cinegraph.mode),'webgl2',await page.locator('#status').textContent());
  const canvas=page.locator('#optics'), stage=page.locator('#stage');
  const frame=async t=>page.evaluate(t=>{
    const info=window.cinegraph.renderAt(t);
    if(info.mode!=='webgl2')throw Error('GPU mode failed: '+JSON.stringify(info));
    const c=document.querySelector('#optics'), gl=c.getContext('webgl2'), pixel=new Uint8Array(4);
    // Hash a grid of actual framebuffer samples, with nonuniformity check.
    const rgb=[];let hash=2166136261;
    for(let y=1;y<=7;y++)for(let x=1;x<=7;x++){
      gl.readPixels(Math.floor(c.width*x/8),Math.floor(c.height*y/8),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      rgb.push(pixel[0]+','+pixel[1]+','+pixel[2]);
      for(const v of pixel)hash=Math.imul(hash^v,16777619)>>>0;
    }
    if(gl.getError()!==gl.NO_ERROR)throw Error('readPixels failed');
    return {...info,hash,colors:new Set(rgb).size};
  },t);
  const first=await frame(0);
  assert.ok(first.colors>8,'GPU image is unexpectedly flat');
  assert.deepEqual(await frame(0),first,'fixed-time render not deterministic');
  evidence.checks.deterministic=true;
  const names=[];
  for(let i=0;i<16;i++){
    const meta=await frame(i);
    assert.ok(meta.colors>8,'flat frame at '+i);
    const name='frame-'+String(i).padStart(2,'0')+'.png';
    await capture(canvas,name,meta);names.push(name);
  }
  assert.ok(new Set(evidence.frames.map(f=>f.hash)).size>1,'no temporal variation');
  evidence.checks.gpu16=true;
  await page.locator('#compare').click();
  assert.equal(await page.evaluate(()=>window.cinegraph.mode),'original');
  assert.equal(await canvas.isVisible(),false);
  assert.equal(await page.locator('#plate').isVisible(),true);
  await capture(stage,'original.png',{kind:'original comparison'});
  await page.locator('#compare').click();
  assert.equal(await page.evaluate(()=>window.cinegraph.mode),'webgl2');
  evidence.checks.compare=true;
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>window.cinegraph.mode==='original');
  await capture(stage,'reduced.png',{kind:'reduced motion'});
  evidence.checks.reduced=true;
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(()=>window.cinegraph.mode==='webgl2');
  const canLose=await page.evaluate(()=>{
    const gl=document.querySelector('#optics').getContext('webgl2');
    const ext=gl.getExtension('WEBGL_lose_context');
    if(!ext)return false;ext.loseContext();return true;
  });
  if(canLose){
    await page.waitForFunction(()=>window.cinegraph.mode==='original'&&window.cinegraph.reason.includes('context lost'));
    await capture(stage,'context-lost.png',{kind:'context loss'});
    evidence.checks.contextLoss=true;
  }else evidence.checks.contextLoss='not supported by browser';
  const fallback=await context.newPage();monitor(fallback);
  await fallback.goto(url+'?fallback=1',{waitUntil:'load',timeout:20000});
  await fallback.waitForFunction(()=>window.cinegraph?.ready);
  assert.equal(await fallback.evaluate(()=>window.cinegraph.mode),'original');
  assert.equal(await fallback.locator('#plate').isVisible(),true);
  await capture(fallback.locator('#stage'),'forced-fallback.png',{kind:'forced original'});
  evidence.checks.forcedFallback=true;
  // Compose the actual PNGs into a contact sheet using a separate page; no mocked images.
  const grid=await browser.newPage({viewport:{width:960,height:1240},deviceScaleFactor:1});
  const cards=await Promise.all(names.map(async(name,i)=>{
    const data=(await readFile(join(out,name))).toString('base64');
    return '<figure><img src="data:image/png;base64,'+data+'"><figcaption>'+i.toFixed(2)+' s</figcaption></figure>';
  }));
  await grid.setContent('<style>*{box-sizing:border-box}body{margin:0;background:#18161c;color:white;font:12px monospace;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px}figure{margin:0}img{width:100%;display:block;aspect-ratio:4/5}figcaption{padding:3px}</style>'+cards.join(''));
  await grid.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
  await grid.screenshot({path:join(out,'contact-sheet.png'),fullPage:true,timeout:20000});
  assert.deepEqual(evidence.errors,[]);
  evidence.status='CAPTURED_NOT_REVIEWED';
}catch(error){
  evidence.errors.push(String(error));process.exitCode=1;
}finally{
  await browser?.close();server?.kill();await save();
}
