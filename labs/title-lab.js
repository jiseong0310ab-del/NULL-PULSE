// Isolated title authoring surface. No game imports, records, audio or production state.
import { probeGpu, chooseTier } from '../src/gfx/quality.js';
const $ = id => document.getElementById(id);
const host = $('stage'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const capture = params.get('capture') === '1';
let scene, ui, director, canvas, caps, tier, mode='opening', t=3.4, playing=false, raf=0, origin=0;
let ready=false, reason='loading', generation=0, disposed=false, useB=true, overrides={}, material={}, lastState=null;
let Poster, Pen, fallbackCanvas;
const controls = [
 ['camera','yaw','Camera yaw',-3.14,3.14,.01], ['camera','pitch','Camera pitch',-1,1,.01],
 ['camera','fov','Field of view',14,65,1], ['sculpture','explode','Fracture',0,1.5,.01],
 ['sculpture','open','Core opening',0,1,.01], ['sculpture','glow','Core emission',0,4,.05],
 ['sculpture','rotY','Form rotation',-3.14,3.14,.01], ['light','key','Key light',0,5,.05],
 ['light','rim','Rim light',0,6,.05], ['light','env','Environment',0,3,.05],
 ['material','chromeRoughness','Chrome roughness',.02,1,.01], ['material','brushedRoughness','Steel roughness',.05,1,.01],
 ['material','glassRoughness','Glass roughness',0,.8,.01], ['material','glassIor','Glass IOR',1,2.3,.01],
 ['material','glassThickness','Glass thickness',0,3,.05], ['material','glassDispersion','Dispersion',0,1,.01],
 ['post','exposure','Exposure',.2,2,.01], ['post','bloom','Bloom',0,1.5,.01],
 ['post','halation','Halation',0,.8,.01], ['post','grain','Grain',0,.12,.001],
 ['post','printRegion','Print region',0,1,.01], ['post','printSplit','Print edge',-.8,.8,.01],
 ['post','trail','Light persistence',0,.9,.01],
];
const fields = [];
const materialValues = () => scene ? {chromeRoughness:scene.sculpture.materials.chrome.roughness,
 brushedRoughness:scene.sculpture.materials.brushed.roughness, glassRoughness:scene.sculpture.materials.glass.roughness,
 glassIor:scene.sculpture.materials.glass.ior, glassThickness:scene.sculpture.materials.glass.thickness,
 glassDispersion:scene.sculpture.materials.glass.dispersion} : {};
function status(s){reason=s;$('note').textContent=s;host.dataset.renderer=ready?'webgl2':'fallback';}
function stop(){playing=false;cancelAnimationFrame(raf);raf=0;$('play').textContent='▶';}
function release(){stop();ready=false;ui?.dispose();ui=null;try{scene?.dispose();scene?.renderer.forceContextLoss();}catch(e){console.warn('title disposal',e)}scene=null;canvas?.remove();canvas=null;host.classList.remove('title-gl-ready');}
function size(){return [Math.max(1,host.clientWidth),Math.max(1,host.clientHeight),devicePixelRatio||1];}
async function fallback(message, token=generation){
 release();status(message);if(!fallbackCanvas){fallbackCanvas=document.createElement('canvas');fallbackCanvas.setAttribute('aria-hidden','true');host.prepend(fallbackCanvas);}
 fallbackCanvas.hidden=false;
 try{if(!Poster){const [p,n]=await Promise.all([import('../src/render/posters.js'),import('../src/render/pen.js')]);Poster=p.titlePoster;Pen=n.CanvasPen;}
 if(disposed||token!==generation||ready)return;const [w,h,d]=size();const dpr=Math.min(2,d);fallbackCanvas.width=Math.round(w*dpr);fallbackCanvas.height=Math.round(h*dpr);
 const ctx=fallbackCanvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);Poster(new Pen(ctx,dpr),w,h,1e9);
 }catch(e){status(message+' / legacy poster unavailable: '+e.message);}
}
function refreshFields(state){const mv=materialValues();for(const f of fields){const v=f.group==='material'?(material[f.key]??mv[f.key]):(overrides[f.group]?.[f.key]??state?.[f.group]?.[f.key]);if(Number.isFinite(v)){f.input.value=String(v);f.output.textContent=Number(v).toFixed(f.step<.01?3:2);}f.input.disabled=!ready||!useB;}}
function draw(at,{seek=true}={}){
 if(!ready)return {mode:'fallback',reason};
 const max=mode==='sync'?director.SYNC_END:director.OPENING_END;t=Math.max(0,Math.min(max,Number.isFinite(at)?at:max));
 if(reduced.matches&&!capture){t=max;stop();}
 const state=mode==='sync'?director.syncState(t,null,{reduced:reduced.matches&&!capture}):director.openingState(t);
 // Seeking is independent of previously displayed frames; playback retains authored trails.
 if(seek)scene.compositor.resetTrail();
 scene.setMaterialOverrides(useB?material:null);
 const rendered=scene.render(state,t,useB?overrides:null);lastState=rendered;
 ui.update(rendered.ui,scene.coreScreen);
 $('scrub').value=String(t);$('shot').value=mode==='sync'?'S06':director.SHOTS[rendered.cut]?.id||'S05';
 $('note').textContent=t.toFixed(3)+' s · '+rendered.shot+' · '+tier.name+(tier.hdr?' HDR':' LDR')+' · '+(useB?'B':'A')+(reduced.matches?' · reduced':'');
 refreshFields(state);
 return {mode:'webgl2',t,shot:rendered.shot,cut:rendered.cut,tier:tier.name,hdr:tier.hdr,width:canvas.width,height:canvas.height};
}
function renderAt(at){try{return draw(at);}catch(e){void fallback('render failed: '+e.message);return {mode:'fallback',reason:e.message};}}
function play(){if(!ready||reduced.matches&&!capture)return;stop();const end=mode==='sync'?director.SYNC_END:director.OPENING_END;if(t>=end-.001)t=0;scene.compositor.resetTrail();playing=true;origin=performance.now()-t*1000;$('play').textContent='Ⅱ';
 const tick=now=>{if(!playing)return;try{draw(Math.min(end,(now-origin)/1000),{seek:false});if(t>=end)stop();else raf=requestAnimationFrame(tick);}catch(e){void fallback('playback failed: '+e.message);}};raf=requestAnimationFrame(tick);}
function setMode(next){stop();mode=next==='sync'?'sync':'opening';$('mode').value=mode;const end=mode==='sync'?director.SYNC_END:director.OPENING_END;$('scrub').max=String(end);$('shot').replaceChildren();
 for(const s of mode==='sync'?[{id:'S06',label:'SYNCHRONIZATION',start:0}]:director.SHOTS){const opt=document.createElement('option');opt.value=s.id;opt.textContent=s.id+' '+s.label;$('shot').append(opt);}
 t=mode==='sync'?0:end;return renderAt(t);}
async function init(){
 const token=++generation;release();status('Loading 3D scene…');
 try{
 if(params.get('fallback')==='1'||reduced.matches&&!capture){await fallback('Legacy poster / '+(reduced.matches?'reduced motion':'forced fallback'),token);return;}
 caps=probeGpu();tier=chooseTier(caps,{coarse:matchMedia('(pointer: coarse)').matches,cores:navigator.hardwareConcurrency||4,override:$('tier').value||null});
 if(!tier){await fallback('Legacy poster / WebGL2 unavailable',token);return;}
 const [{TitleScene},{TitleUI},d]=await Promise.all([import('../src/title/title-scene.js'),import('../src/title/title-ui.js'),import('../src/title/director.js')]);
 if(disposed||token!==generation)return;director=d;
 await document.fonts?.ready;if(disposed||token!==generation)return;
 canvas=document.createElement('canvas');canvas.className='title-gl-canvas';canvas.setAttribute('aria-hidden','true');host.prepend(canvas);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(token===generation&&ready)void fallback('Legacy poster / context lost',token);});
 scene=new TitleScene({canvas,tier,preserveDrawingBuffer:capture});
 const gl=scene.renderer.getContext();scene.renderer.debug.checkShaderErrors=true;
 scene.renderer.debug.onShaderError=(g,program,vs,fs)=>{throw Error('shader: '+[g.getProgramInfoLog(program),g.getShaderInfoLog(vs),g.getShaderInfoLog(fs)].filter(Boolean).join(' / '));};
 scene.resize(...size());ui=new TitleUI(host,{onActivate:()=>{if(mode==='opening'&&t>=2.7){setMode('sync');play();}},onSkip:()=>{stop();renderAt(d.OPENING_END);},soundOn:()=>false});
 if(gl.isContextLost())throw Error('context lost during initialization');
 ready=true;const frame=setMode(mode);if(frame.mode!=='webgl2')return;
 if(fallbackCanvas)fallbackCanvas.hidden=true;host.classList.add('title-gl-ready');host.dataset.renderer='webgl2';reason='ready';
 }catch(e){if(token===generation){console.error('title lab:',e);await fallback('Legacy poster / '+e.message,token);}}
}
for(const [group,key,label,min,max,step] of controls){const row=document.createElement('label');row.textContent=label;const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.step=step;const output=document.createElement('output');row.append(input,output);$('controls').append(row);fields.push({group,key,input,output,step});
 input.addEventListener('input',()=>{if(group==='material')material[key]=Number(input.value);else(overrides[group]??={})[key]=Number(input.value);renderAt(t);});}
$('toggle').onclick=()=>{$('panel').classList.toggle('closed');$('toggle').textContent=$('panel').classList.contains('closed')?'LAB ▴':'LAB ▾';};
$('mode').onchange=()=>{if(director)setMode($('mode').value);};$('shot').onchange=()=>{stop();renderAt(director.SHOTS.find(s=>s.id===$('shot').value)?.start??0);};
$('scrub').oninput=()=>{stop();renderAt(Number($('scrub').value));};$('play').onclick=()=>playing?stop():play();
$('tier').onchange=()=>void init();$('ab').onclick=()=>{useB=!useB;$('ab').textContent='A/B: '+(useB?'B':'A');renderAt(t);};
$('ui').onclick=()=>document.body.classList.toggle('hide-ui');
$('reset').onclick=()=>{overrides={};material={};useB=true;$('ab').textContent='A/B: B';renderAt(t);};
$('copy').onclick=async()=>{const value=JSON.stringify({version:1,mode,t,tier:tier?.name,overrides,material},null,2);try{await navigator.clipboard.writeText(value);$('note').textContent='Preset copied';}catch{const box=document.createElement('textarea');box.value=value;$('controls').prepend(box);box.select();$('note').textContent='Select and copy preset';}};
window.addEventListener('resize',()=>{if(ready){try{scene.resize(...size());renderAt(t);}catch(e){void fallback('resize failed: '+e.message);}}else if(fallbackCanvas)void fallback(reason);});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});reduced.addEventListener('change',()=>void init());
window.addEventListener('pagehide',e=>{stop();if(!e.persisted){disposed=true;generation++;release();}});window.addEventListener('pageshow',e=>{if(e.persisted&&!ready)void init();});
window.titleLab={renderAt,setMode,stop, get ready(){return ready},get reason(){return reason},get state(){return lastState},get caps(){return caps},get tier(){return tier},get canvas(){return canvas},resetTrail(){scene?.compositor.resetTrail();}};
if(params.get('tier')&&['high','mid','low'].includes(params.get('tier')))$('tier').value=params.get('tier');
if(capture){$('panel').hidden=true;document.body.classList.add('capture');}
void init();
