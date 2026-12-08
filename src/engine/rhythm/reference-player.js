// Reference input driver for RE:SYNC. Uses public StageRun tap, traceMove, drag and release.
// It is a deterministic probe, not a proof of human reachability. Hazard runs are diagnostic.
import {StageRun,SIM_STEP} from '../stage.js';
import {worldDistance,WALK_WORLD,DRAG_GAIN} from './world.js';
import {Autopilot} from '../autopilot.js';
import {toPx,arenaRect} from '../../chart/geometry.js';
import {radius,WINDOWS} from './timing.js';

const GAIN=1-Math.exp(-38*SIM_STEP);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function performResync(song,rect,{hazards=true,feedback=()=>{}}={}){
 const track=hazards?song:{...song,chart:[]};
 const hitLog=[],run=new StageRun({track,rect,from:-.5,mode:'stage',integrity:1000000,
  feedback:(e,t,p)=>{if(e.kind==='hit')hitLog.push({id:e.id,t,x:p.x,y:p.y});feedback(e,t,p);}});
 const avoid=hazards?new Autopilot(run):null;
 let seq=0,approach=null;
 function walk(x,y){
  const p=run.player,dx=x-p.x,dy=y-p.y,d=worldDistance(rect,dx,dy);
  run.release();if(d<.05)return;
  const stride=Math.min(d,WALK_WORLD*SIM_STEP);
  run.drag(dx/d*stride/GAIN/DRAG_GAIN,dy/d*stride/GAIN/DRAG_GAIN);
 }
 function target(x,y,noteAt=Infinity){
  const p=run.player;
  if(avoid){
   const refuge=avoid.zoneRefuge(p,x,y,noteAt);
   if(refuge)[x,y]=refuge;
   if(avoid.blocked(p.x,p.y,8)){
    const esc=avoid.escape(p,x,y);if(esc)[x,y]=esc;
   }
   const d=Math.hypot(x-p.x,y-p.y),stride=Math.min(d,18);
   if(d>0&&avoid.blocked(p.x+(x-p.x)*stride/d,p.y+(y-p.y)*stride/d,5)&&!avoid.blocked(p.x,p.y))return;
  }
  walk(x,y);
 }
 const maxSteps=Math.ceil((track.endAt+.6)/SIM_STEP)+10;
 for(let step=0;!run.result&&step<maxSteps;step++){
  const t=run.t,p=run.player,r=run.rhythm;
  if(t>=0&&t<run.clearTime){
   if(r.trace){
    const g=r.trace.points,look=t+.026;
    let a=g[0],b=g.at(-1);
    for(let i=1;i<g.length;i++)if(look<=g[i].at){a=g[i-1];b=g[i];break;}
    const u=clamp((look-a.at)/(b.at-a.at),0,1);
    const [x,y]=toPx(rect,a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u);
    run.traceMove({pointerId:1,x,y,audioTime:t});
   }else{
    const n=r.notes.slice(r.first).find(n=>!r.events.has(n.id));
    if(n){
     const [cx,cy]=toPx(rect,n.x,n.y),delta=n.at-t;
     if(n.type==='pulse'||n.type==='trace'){
      if(delta<=0&&delta>=-WINDOWS[n.type][3]&&(!avoid||!avoid.blocked(cx,cy,3))){
       run.tap({x:cx,y:cy,audioTime:t,pointerId:1,seq:seq++});
      }else target(p.x,p.y,n.at);
     }else if(n.type==='flow'){
      const rad=radius('flow',rect);
      if(approach?.id!==n.id){
       const angle=Math.atan2(p.y-cy,p.x-cx);
       approach={id:n.id,ux:Math.cos(angle),uy:Math.sin(angle)};
      }
      const offset=delta>.07?rad+5:0;
      target(clamp(cx+approach.ux*offset,rect.l,rect.r),clamp(cy+approach.uy*offset,rect.t,rect.b),n.at);
     }else target(p.x,p.y);
    }else target(p.x,p.y);
   }
  }
  run.step();
 }
 if(!run.result)throw Error('RE:SYNC simulation failed to terminate');
 return {result:run.result,missed:[...run.rhythm.events.values()].filter(e=>e.rating==='MISS').map(e=>({id:e.id,action:e.action,at:e.at,reason:e.reason})),hitLog};
}
