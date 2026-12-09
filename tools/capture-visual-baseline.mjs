// B04: offline, read-only capture of a pinned clean checkout. No deploy or player records.
import { spawn, execFileSync } from 'node:child_process';
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { resolve, join, relative, isAbsolute } from 'node:path';
import assert from 'node:assert/strict';

const MAIN = '89cc1b7c37e20a8c8bc3e585c8a1bb5e7f65c689';
const usage = 'node tools/capture-visual-baseline.mjs <clean-checkout> <new-output-directory> [expected-sha]';
if (process.argv.includes('--help')) { console.log(usage); process.exit(0); }
const [, , rootArg, outArg, expected = MAIN] = process.argv;
if (!rootArg || !outArg || !/^[a-f0-9]{40}$/.test(expected)) throw Error(usage);
const root = resolve(rootArg), out = resolve(outArg);
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
assert.equal(git('rev-parse', 'HEAD'), expected, 'checkout SHA mismatch');
assert.equal(git('status', '--porcelain', '--untracked-files=no'), '', 'tracked checkout is dirty');
const rel = relative(root, out);
assert.ok(rel.startsWith('..') || isAbsolute(rel), 'output must be outside checkout');
const { chromium } = await import('playwright');
await mkdir(out, { recursive: false }); // refuse overwriting existing evidence
const evidence = { status: 'PARTIAL', sha: expected, browser: null, viewport: { width: 390, height: 844, dpr: 2 },
  frames: [], errors: [], note: 'Title/library actual app; stage fixed-time diagnostic, not a live run or visual approval.' };
let browser, server;
const flush = () => writeFile(join(out, 'manifest.json'), JSON.stringify(evidence, null, 2) + '\n');
const capture = async (target, name, meta) => {
  const file = join(out, name);
  await target.screenshot({ path: file, timeout: 15000 });
  evidence.frames.push({ file: name, bytes: (await stat(file)).size, ...meta });
  await flush();
};
try {
  server = spawn('python3', ['-u','-m','http.server','0','--bind','127.0.0.1','--directory',root], { stdio: ['ignore','pipe','pipe'] });
  const port = await new Promise((res, rej) => {
    let buffer = '';
    const timer = setTimeout(() => rej(Error('local HTTP server startup timeout')), 10000);
    const fail = e => { clearTimeout(timer); rej(e); };
    server.once('error', fail);
    server.once('exit', code => fail(Error('HTTP server exited '+code)));
    server.stdout.on('data', data => {
      buffer += data.toString();
      const match = buffer.match(/port (\d+)/);
      if (match) { clearTimeout(timer); res(Number(match[1])); }
    });
    server.stderr.resume();
  });
  const base = 'http://127.0.0.1:'+port;
  browser = await chromium.launch({ headless: true, timeout: 15000 });
  evidence.browser = browser.version();
  const context = await browser.newContext({ viewport: { width:390,height:844 }, deviceScaleFactor:2,
    isMobile:true, hasTouch:true, reducedMotion:'reduce' });
  const watch = page => {
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => evidence.errors.push('pageerror: '+e.message));
    page.on('requestfailed', req => evidence.errors.push('requestfailed: '+req.url()+' '+req.failure()?.errorText));
    page.on('response', res => { if (res.status()>=400) evidence.errors.push('HTTP '+res.status()+' '+res.url()); });
    page.on('console', msg => { if (msg.type()==='error' || (msg.type()==='warning' && msg.text().includes('[track-art]'))) evidence.errors.push('console: '+msg.text()); });
  };
  const page = await context.newPage(); watch(page);
  await page.addInitScript(() => {
    localStorage.setItem('nullpulse.stage.settings', JSON.stringify({preview:false,low:false,reduced:true,flash:false}));
    localStorage.setItem('nullpulse.v4.library', JSON.stringify({track:'lost-signal',difficulty:'normal'}));
  });
  await page.goto(base+'/', { waitUntil:'load', timeout:20000 });
  await page.locator('#enter').waitFor({state:'visible'});
  await page.waitForFunction(() => document.querySelector('#title-poster').width>300);
  await page.evaluate(async () => { await document.fonts.ready; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); });
  await capture(page,'01-title.png',{kind:'actual-app',motion:'reduced',scene:'title'});
  await page.locator('#enter').click();
  await page.waitForFunction(() => document.querySelector('#track-number').textContent==='TR.01' &&
    !document.querySelector('#start').disabled && document.querySelector('#track-meta').textContent.includes('RE:SYNC'));
  await page.evaluate(async () => { await document.fonts.ready; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); });
  await capture(page,'02-library-tr01.png',{kind:'actual-app',motion:'reduced',track:'lost-signal',difficulty:'normal'});
  await page.close();
  // The historical frames.html loads classic charts and a classic pilot. Instead use the
  // exact released V2 chart and real renderer with fixed inputs (not a simulated playthrough).
  const stage = await context.newPage(); watch(stage);
  await stage.route(base+'/__b04_stage__', route => route.fulfill({contentType:'text/html',body:
    '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><link rel="stylesheet" href="/src/app/game.css"></head><body style="margin:0"><canvas id="frame" style="width:390px;height:664px;display:block"></canvas></body></html>'}));
  await stage.goto(base+'/__b04_stage__', {waitUntil:'load',timeout:20000});
  await stage.evaluate(async () => {
    await Promise.all([document.fonts.load('700 10px "NP Mono"'),document.fonts.load('400 10px "NP Mono"')]);
    const {TRACK} = await import('/src/tracks/lost-signal/track.js');
    const {releaseResync} = await import('/src/chart/resync-release.js');
    const {ArenaRenderer} = await import('/src/render/arena-renderer.js');
    const {RhythmV2} = await import('/src/engine/rhythm/engine.js');
    const released=releaseResync(TRACK), variant=released.difficulties.find(d=>d.id==='normal');
    if (variant?.rhythmRules!=='resync-1') throw Error('expected released normal RE:SYNC chart');
    const track={...released,chart:variant.chart,rhythm:variant.rhythm,rhythmRules:variant.rhythmRules};
    const engine=new RhythmV2(track.rhythm), canvas=document.querySelector('#frame');
    window.b04Draw=({bar,low,reduced})=>{
      const renderer=new ArenaRenderer(canvas); renderer.resize(390,664,2);
      const t=track.tempo.posToSec(bar,4), d=track.tempo.describe(t);
      if (d.bar!==bar) throw Error('bar mismatch');
      const {rect}=renderer, notes=engine.visible(t);
      renderer.draw(t,{track,game:true,low,reduced,flash:false,bass:.35,notes,resolved:[],
        player:{x:rect.l+rect.w/2,y:rect.t+rect.h/2,dx:0,dy:-1,dashAt:-Infinity,dashUntil:-Infinity},
        lastHitT:-Infinity,clearT:track.clearAt,mercyUntil:-Infinity,invertUntil:-Infinity,
        hud:{score:0,combo:0,accuracy:null,integrity:4,integrityMax:4,dash:1,count:'',mode:'practice',difficulty:variant.label}});
      return {bar,step:4,seconds:t,chartVersion:variant.chartVersion,notes:notes.map(n=>n.id),low,reduced,flash:false,
        width:390,height:664,dpr:2,kind:'fixed-time-renderer',syntheticPlayer:true};
    };
  });
  for (const bar of [17,18,19,20]) for (const calm of [false,true]) {
    const meta=await stage.evaluate(args=>window.b04Draw(args),{bar,low:calm,reduced:calm});
    await capture(stage.locator('#frame'), 'tr01-bar'+bar+'-'+(calm?'calm':'full')+'.png',meta);
  }
  assert.equal(evidence.frames.length,10);
  assert.deepEqual(evidence.errors,[]);
  evidence.status='CAPTURED_NOT_REVIEWED';
} catch (error) {
  evidence.errors.push(String(error)); process.exitCode=1;
} finally {
  await browser?.close(); server?.kill(); await flush();
}
