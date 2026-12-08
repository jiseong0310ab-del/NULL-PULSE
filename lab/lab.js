import { GameAudio } from '../src/app/audio.js';
import { ArenaRenderer } from '../src/render/arena-renderer.js';
import { toPx } from '../src/chart/geometry.js';
import { WINDOW } from '../src/engine/pulse-sync.js';
import { B2_WINDOWS, touchRadius } from './rules.js';
import { makeFixture } from './fixture.js';
import { WORLD, WORLD_RECT, fitWorld, toWorld } from './world.js';
import { LabRun } from './run.js';
import { PointerRouter, eventAudioTime } from './input-router.js';
import { LabTransport } from './transport.js';

const el=id=>document.getElementById(id);
const canvas=el('arena'),field=el('field');
const settings={music:70,sfx:30,offset:0,low:true};
const audio=new GameAudio(settings,{cacheSize:1});
class LabRenderer extends ArenaRenderer{
  drawPlayer(s,t,st){super.drawPlayer({...s,hud:{dash:s.labDash},mercyUntil:-Infinity},t,st);}
}
const renderer=new LabRenderer(canvas);
renderer.resize(WORLD.width,WORLD.height,Math.min(2,devicePixelRatio||1));
let fit=null,fixture=null,run=null,router=null,renderTrack=null,raf=0,serial=0,seq=0;
let clockReady=false,lastFrame=0,active=false,busy=false,lastStat=0;
let inputCount=0,rejectedTime=0,ignoredCount=0;
const history=new Map(),captured=new Set();
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const transport=new LabTransport(audio,{onState(state,error){
  if(state==='interrupted' && (active||busy))end('오디오 중단 · START로 다시 시작',false,false);
  if(state==='error')el('status').textContent='오디오 오류: '+(error?.message||'재생 실패');
}});
const pct=x=>x==null?'—':(x*100).toFixed(1)+'%';
const setStatus=s=>{el('status').textContent=s;};
function controls(){
  el('mode').disabled=el('difficulty').disabled=el('offset').disabled=busy||active;
  el('start').disabled=busy||active;el('stop').disabled=!(busy||active);
  el('dash').disabled=!active;
  document.body.classList.toggle('playing',active||busy);
}
function clearPointers(){
  router?.reset();
  for(const id of captured){if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}
  captured.clear();
}
function updateStats(){
  const s=run?.summary();
  el('acc').textContent=pct(s?.liveAccuracy);el('combo').textContent=s?.combo??0;
  el('hits').textContent=s?.hits??0;el('time').textContent=Math.max(0,run?.clock??0).toFixed(1);
}
function report(){
  const lines=[];
  for(const diff of ['normal','hard'])for(const mode of ['A','B','B2']){
    const s=history.get(diff+mode);if(!s)continue;
    lines.push(diff.toUpperCase()+' / '+mode+'  '+pct(s.accuracy)+'  HIT '+s.hits+'  COMBO '+s.maxCombo,
      'P '+s.counts.PERFECT+' · G '+s.counts.GREAT+' · GOOD '+s.counts.GOOD+(mode==='B2'?' · BAD '+s.counts.BAD:'')+' · MISS '+s.counts.MISS,
      '입력 '+s.inputCount+' / 시간 오류 '+s.rejectedTime+' / 미인식 '+s.ignoredCount,
      '평균오차 '+(s.meanMs==null?'—':s.meanMs.toFixed(1)+'ms')+' / 편차 '+(s.sdMs==null?'—':s.sdMs.toFixed(1)+'ms')+
      (mode!=='A'?' / WARP '+s.warps+' · 대시중 보류 '+s.deniedWarps:' / HELD '+s.held),'');
  }
  el('report').textContent=lines.join('\n')||'완주 기록 없음';
}
function end(message,completed=false,stopAudio=true){
  serial++;active=false;busy=false;clockReady=false;cancelAnimationFrame(raf);raf=0;
  clearPointers();
  if(stopAudio)transport.stop(completed?'finished':'idle');
  if(completed&&run){
    const s={...run.finish(),inputCount,rejectedTime,ignoredCount};history.set(fixture.difficulty+run.mode,s);report();
    message='완주 · '+pct(s.accuracy)+' / HIT '+s.hits+' · 아래 결과 비교';
  }
  updateStats();controls();setStatus(message);el('overlay').hidden=false;el('overlay').textContent=completed?'COMPLETE':'START로 재시작';
}
function layout(){
  const w=field.clientWidth,h=field.clientHeight;if(w<=0||h<=0)return;
  const next=fitWorld(w,h),changed=fit&&(Math.abs(next.width-fit.width)>1||Math.abs(next.height-fit.height)>1);
  if(changed&&(active||busy))end('화면 크기 변경 · START로 다시 시작');
  fit=next;canvas.style.width=fit.width+'px';canvas.style.height=fit.height+'px';
  canvas.style.left=fit.left+'px';canvas.style.top=fit.top+'px';
  if(!active)paint();
}
new ResizeObserver(layout).observe(field);
function radius(){return touchRadius(run?.mode||'B2',fit?.scale||1);}
function paint(){
  if(!renderTrack||!run)return;
  const t=run.clock,notes=run.visible(t);
  canvas.dataset.songTime=String(t);
  canvas.dataset.warps=String(run.warps);
  renderer.draw(t,{track:renderTrack,notes:run.mode==='B2'?[]:notes,resolved:[],player:run.player,low:true,reduced:true,flash:false,bass:0,
    lastHitT:-Infinity,mercyUntil:-Infinity,labDash:run.stage.charge(t),clearT:fixture.end});
  const c=renderer.ctx;c.save();
  c.setTransform(renderer.dpr,0,0,renderer.dpr,0,0);
  if(run.mode==='B2'){
    // Stable, nonflashing mobile target. The shrinking ring meets the disc at t=at.
    const r=radius(),body=Math.min(25,r*.58);
    for(const n of [...notes].reverse()){
      const [x,y]=toPx(WORLD_RECT,n.x,n.y);
      const remaining=n.at-t, eligible=Math.abs(remaining)<=B2_WINDOWS.BAD+1e-9;
      const progress=Math.max(0,Math.min(1,(t-n.warnAt)/Math.max(.001,n.at-n.warnAt)));
      const approach=body+Math.max(24,body*1.6)*(1-progress);
      c.globalAlpha=eligible?1:.48;
      c.fillStyle='#10151f';c.strokeStyle=eligible?'#e4edff':'#a8badb';c.lineWidth=2;
      c.beginPath();c.arc(x,y,body,0,Math.PI*2);c.fill();c.stroke();
      c.lineWidth=1.8;c.beginPath();c.arc(x,y,Math.min(body+38,approach),0,Math.PI*2);c.stroke();
      if(eligible){c.globalAlpha=.58;c.setLineDash([3,4]);c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();c.setLineDash([]);}
      c.globalAlpha=1;c.fillStyle='#e4edff';c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fill();
      const order=notes.indexOf(n)+1;
      if(order<=3){c.font='bold 12px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(String(order),x,y-10);}
    }
  }
  if(run.mode!=='A'){
    c.strokeStyle='#b6cdf7';c.lineWidth=1.25;c.setLineDash([3,4]);
    for(const n of notes)if(run.mode==='B'&&Math.abs(t-n.at)<=WINDOW){
      const [x,y]=toPx(WORLD_RECT,n.x,n.y);c.beginPath();c.arc(x,y,radius(),0,Math.PI*2);c.stroke();
    }
    c.setLineDash([]);
    const warp=run.lastWarp,age=warp?t-warp.at:Infinity;
    if(warp&&age>=0&&age<.13&&!reduce.matches){
      c.globalAlpha=.6*(1-age/.13);c.lineWidth=2;c.beginPath();c.moveTo(warp.fromX,warp.fromY);c.lineTo(warp.x,warp.y);c.stroke();c.globalAlpha=1;
    }
  }
  if(t<fixture.start){
    c.fillStyle='#e4e9f4';c.font='bold 42px system-ui';c.textAlign='center';
    c.fillText(String(Math.max(1,Math.ceil((fixture.start-t)/(60/130)))),WORLD.width/2,WORLD.height/2);
  }
  c.restore();
}
function feedback(e){
  if(e.kind==='rhythm'){
    const suffix=Number.isFinite(e.errorMs)?' · '+Math.round(e.errorMs)+'ms':'';
    setStatus(e.rating+suffix+(e.reason==='HELD'?' · HELD':''));
    audio.tone(e.rating==='BAD'?'GOOD':e.rating);
  }else if(e.kind==='hit'){setStatus((run?.mode==='B2'&&/^(PERFECT|GREAT|GOOD|BAD)/.test(el('status').textContent)?el('status').textContent+' / ':'')+'HIT · 리듬 판정과 별개');audio.tone('hit');}
  else if(e.kind==='dash')audio.tone('dash');
  else if(e.kind==='denied')setStatus('DASH 충전 중');
}
function advance(t=transport.time()){
  if(!active)return false;
  if(!Number.isFinite(t)){end('오디오 클록 중단 · 다시 시작');return false;}
  if(!clockReady&&t<fixture.countIn)return false;
  clockReady=true;
  if(!run.advance(t)){end('프레임/오디오 중단 · 다시 시작');return false;}
  if(run.ended){paint();end('',true);return false;}
  return true;
}
function frame(now){
  if(!active)return;
  if(clockReady&&lastFrame&&now-lastFrame>120){end('프레임 지연 · 다시 시작');return;}
  lastFrame=now;
  if(advance()||active){paint();if(now-lastStat>100){updateStats();lastStat=now;}}
  if(active)raf=requestAnimationFrame(frame);
}
function point(e,clamp=false){
  const r=canvas.getBoundingClientRect();
  if(!r.width||!r.height)return null;
  let x=(e.clientX-r.left)*WORLD.width/r.width,y=(e.clientY-r.top)*WORLD.height/r.height;
  if(clamp){x=Math.max(0,Math.min(WORLD.width,x));y=Math.max(0,Math.min(WORLD.height,y));}
  return toWorld(x,y,{left:0,top:0,scale:1});
}
// One clock snapshot for both event mapping and simulation commit. No second
// audio read after an expensive advance(), which could reject a valid fresh tap.
function inputSnapshot(stamp){
  const now=transport.time(), wall=performance.now();
  const t=eventAudioTime(stamp,wall,now,{timeOrigin:performance.timeOrigin});
  if(!Number.isFinite(t)){rejectedTime++;return null;}
  if(!advance(now)||!run.active)return null;
  return t;
}
function begin(id,position,t){
  inputCount++;
  if(!position){ignoredCount++;return false;}
  const result=router.down({...position,pointerId:id,seq:seq++,audioTime:t});
  if(result.status==='invalid'||result.status==='duplicate-pointer'||(run.mode!=='A'&&result.tap?.status!=='hit'))ignoredCount++;
  return result.status!=='invalid'&&result.status!=='duplicate-pointer';
}
function move(id,position){
  if(router?.pointers.has(id)&&position)router.move({...position,pointerId:id});
}
// Native touch events on phones: process every changed touch, prevent synthesized
// click/zoom, and release by identifier. No pointer capture for touchscreen taps.
// Mouse and pen retain pointer events; the two paths never judge the same touch.
const touchId=id=>-id-1;
canvas.addEventListener('touchstart',e=>{
  e.preventDefault();
  if(!active)return;
  const t=inputSnapshot(e.timeStamp);if(t===null)return;
  for(const finger of Array.from(e.changedTouches)){
    const id=touchId(finger.identifier);
    // touchstart is an authoritative new contact; recover from a stale cancelled ID.
    router.up(id);
    begin(id,point(finger),t);
  }
},{passive:false});
canvas.addEventListener('touchmove',e=>{
  e.preventDefault();if(!active||!advance()||!run.active)return;
  for(const finger of Array.from(e.changedTouches))move(touchId(finger.identifier),point(finger,true));
},{passive:false});
function touchRelease(e){
  e.preventDefault();
  for(const finger of Array.from(e.changedTouches))router?.up(touchId(finger.identifier));
}
canvas.addEventListener('touchend',touchRelease,{passive:false});
canvas.addEventListener('touchcancel',touchRelease,{passive:false});
canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'||(e.pointerType==='mouse'&&e.button!==0)||!active)return;
  const t=inputSnapshot(e.timeStamp);if(t===null)return;
  if(!begin(e.pointerId,point(e),t))return;
  try{canvas.setPointerCapture(e.pointerId);captured.add(e.pointerId);}catch{}
  e.preventDefault();
});
canvas.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||!router?.pointers.has(e.pointerId)||!advance()||!run.active)return;
  move(e.pointerId,point(e,true));
});
function release(e){if(e.pointerType==='touch')return;router?.up(e.pointerId);captured.delete(e.pointerId);}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
function dash(e){
  if(!active)return;
  const t=inputSnapshot(e.timeStamp);if(t!==null)run.dash(t);
}
el('dash').addEventListener('pointerdown',e=>{e.preventDefault();dash(e);});
el('dash').addEventListener('click',e=>{if(e.detail===0)dash(e);});
document.addEventListener('keydown',e=>{if(e.code==='Space'&&e.target===document.body&&active&&!e.repeat){e.preventDefault();dash(e);}});
el('stop').addEventListener('click',()=>end('중단 · 기록하지 않음'));
el('mode').addEventListener('change',()=>{
  el('help').textContent=el('mode').value==='A'?'드래그하여 박자에 맞춰 코어를 노트 안으로 이동. DASH는 별도 버튼.':el('mode').value==='B2'?'B2 · 링이 맞닿을 때 터치. BAD까지 순간이동, 빈 곳은 드래그.':'박자에 맞춰 노트 터치 → 순간이동. 빈 곳을 드래그하면 이동.';
});
el('start').addEventListener('click',async()=>{
  if(active||busy)return;
  if(el('results').open){el('results').open=false;layout();}
  const token=++serial;busy=true;controls();setStatus('음원 로딩 중…');el('overlay').textContent='LOADING';
  try{
    fixture=makeFixture(el('difficulty').value);
    settings.offset=Math.max(-150,Math.min(150,Number(el('offset').value)||0));
    el('offset').value=String(settings.offset);
    run=new LabRun(fixture,el('mode').value,{feedback});
    renderTrack={...fixture.song,chart:fixture.song.chart.filter(e=>e.hazard),presentation:null,
      sections:fixture.song.sections.filter(s=>s.start<fixture.end),endAt:fixture.end,clearAt:fixture.end};
    router=new PointerRouter({mode:run.mode,onTap:e=>run.tap(e,radius()),onMove:(dx,dy)=>run.move(dx,dy),onRelease:()=>run.release()});
    seq=0;inputCount=0;rejectedTime=0;ignoredCount=0;clockReady=false;lastFrame=0;lastStat=0;renderer.resetEffects();updateStats();
    const ok=await transport.start(fixture);
    if(token!==serial)return;
    if(!ok){end('오디오 재생 실패 · '+(transport.error?.message||'다시 시작'));return;}
    busy=false;active=true;controls();el('overlay').hidden=true;setStatus('COUNT IN · 준비');raf=requestAnimationFrame(frame);
  }catch(error){if(token===serial)end('실험 오류 · '+error.message);}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(active||busy))end('앱 전환 · START로 다시 시작');});
window.addEventListener('pagehide',()=>{if(active||busy)end('페이지 중단');});
el('results').addEventListener('toggle',()=>{if((active||busy)&&el('results').open)el('results').open=false;});
controls();layout();
