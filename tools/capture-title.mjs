// Real isolated GPU title evidence; software Chromium is NOT an iPhone benchmark.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve(process.argv[2]||'.'), out=path.resolve(process.argv[3]||'title-captures');
await mkdir(out,{recursive:true});
const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
const base='http://127.0.0.1:8765/labs/title.html';
let browser;const evidence={frames:[],errors:[]};
try{
 for(let i=0;i<60;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
 page.on('pageerror',e=>evidence.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')evidence.errors.push(m.text());});
 await page.goto(base+'?capture=1&tier=mid');
 await page.waitForFunction(()=>window.titleLab?.ready||window.titleLab?.reason?.startsWith('Legacy poster'),{},{timeout:90000});
 assert.equal(await page.evaluate(()=>titleLab.ready),true,await page.evaluate(()=>titleLab.reason));
 async function frame(name,mode,t){
  const info=await page.evaluate(({mode,t})=>{titleLab.setMode(mode);const f=titleLab.renderAt(t);const c=titleLab.canvas,gl=c.getContext('webgl2');let p=new Uint8Array(4),samples=[],hash=2166136261;
  for(let y=1;y<=9;y++)for(let x=1;x<=9;x++){gl.readPixels(Math.floor(c.width*x/10),Math.floor(c.height*y/10),1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);samples.push([...p]);for(const v of p)hash=Math.imul(hash^v,16777619)>>>0;}
  return {...f,unique:new Set(samples.map(p=>p.join(','))).size,hash,glError:gl.getError()};},{mode,t});
  evidence.frames.push({name,...info});assert.equal(info.mode,'webgl2');assert.equal(info.glError,0);assert.ok(info.unique>3,name+' flat frame');
  await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});return info;
 }
 for(const [n,t] of [['01-absence',.3],['02-fracture-a',.65],['03-fracture-b',.95],['04-print',1.35],['05-registration',1.75],['06-resonance',2.3],['07-standby',3.4]])await frame(n,'opening',t);
 const a=await frame('08-repeat-a','opening',3.4);await frame('09-other','opening',.65);const b=await frame('10-repeat-b','opening',3.4);assert.equal(a.hash,b.hash,'fixed-time seek differs');
 for(const [i,t] of [.1,.28,.4,.8,1.3].entries())await frame('sync-'+i,'sync',t);
 assert.ok(new Set(evidence.frames.map(x=>x.hash)).size>5,'no temporal variance');
 await page.setViewportSize({width:844,height:390});await frame('landscape','opening',3.4);
 assert.deepEqual(evidence.errors,[],'browser errors');
 await page.goto(base+'?capture=1&fallback=1');await page.waitForFunction(()=>window.titleLab?.reason?.startsWith('Legacy poster'));assert.equal(await page.evaluate(()=>titleLab.ready),false);await page.waitForTimeout(800);await page.screenshot({path:path.join(out,'fallback.png')});
 await page.goto(base+'?capture=1&tier=low');await page.waitForFunction(()=>window.titleLab?.ready||window.titleLab?.reason?.startsWith('Legacy poster'),{},{timeout:90000});assert.equal(await page.evaluate(()=>titleLab.ready),true,await page.evaluate(()=>titleLab.reason));await frame('low-tier','opening',3.4);
 assert.deepEqual(evidence.errors,[],'browser errors');
 evidence.pass=true;
}catch(e){evidence.error=String(e.stack||e);throw e;}finally{await writeFile(path.join(out,'manifest.json'),JSON.stringify(evidence,null,2));await browser?.close();server.kill();}
