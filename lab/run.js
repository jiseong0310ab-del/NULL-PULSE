// A/B comparison run: common legacy spatial simulation, independent B tap judgment.
// No production record writes, no ranking, no new invulnerability. C/D are intentionally absent.
import { StageRun, MAX_CLOCK_GAP } from '../src/engine/stage.js';
import { toPx } from '../src/chart/geometry.js';
import { WORLD_RECT } from './world.js';
import { MISS_GRACE } from './rules.js';
import { TapJudge } from './tap-judge.js';

const EPS=1e-9;
const NO_FAIL_INTEGRITY=1_000_000;

export class LabRun {
  constructor(fixture,mode,{feedback=()=>{}}={}){
    if(!['A','B','B2'].includes(mode))throw new RangeError('Unknown lab mode');
    this.fixture=fixture;this.mode=mode;this.feedback=feedback;
    this.clock=fixture.countIn;this.ended=false;this.warps=0;this.deniedWarps=0;
    this.lastWarp=null;this.lastFeedback=null;
    // B must never let the old core-entry judge consume the tap notes.
    const song=mode!=='A'?{...fixture.song,rhythm:[]}:fixture.song;
    this.stage=new StageRun({track:song,rect:WORLD_RECT,from:fixture.countIn,
      mode:'practice',startAt:fixture.start,endAt:fixture.end,
      integrity:NO_FAIL_INTEGRITY,feedback:(e,t,p)=>this.emit(e,t,p)});
    this.rhythm=mode!=='A'?new TapJudge(fixture.notes,{mode}):this.stage.rhythm;
  }
  get player(){return this.stage.player;}
  get active(){return !this.ended && this.clock>=this.fixture.start && this.clock<this.fixture.end;}
  emit(event,t,p=this.player){
    if(event.kind==='hit')this.stage.lastHitT=t;
    this.lastFeedback={event,t};
    this.feedback(event,t,p);
  }
  /** Advance with audible clock; caller restarts on real interruption, no skipped damage. */
  advance(now){
    if(this.ended)return true;
    if(!Number.isFinite(now)||now<this.clock-.055)return false;
    const target=Math.min(this.fixture.end,Math.max(now,this.clock));
    if(target-this.stage.t>MAX_CLOCK_GAP+EPS || !this.stage.advance(target))return false;
    this.clock=target;
    if(this.mode!=='A')for(const e of this.rhythm.expire(target))this.emit(e,target);
    if(this.stage.result || target>=this.fixture.end-EPS)this.finish();
    return true;
  }
  move(dx,dy){
    if(this.active&&[dx,dy].every(Number.isFinite))this.stage.drag(dx,dy);
  }
  release(){this.stage.release();}
  dash(t=this.clock){
    if(!this.active||!Number.isFinite(t)||t<this.fixture.start||t>this.clock+.002||this.clock-t>MISS_GRACE+EPS)return false;
    return this.stage.dash(0,0,t);
  }
  tap(input,radius){
    if(this.mode==='A'||!this.active||!Number.isFinite(input?.audioTime)||
       input.audioTime<this.fixture.start||input.audioTime>this.clock+.002||
       this.clock-input.audioTime>MISS_GRACE+EPS)return {status:'inactive'};
    const result=this.rhythm.down(input,radius,WORLD_RECT);
    if(result.status!=='hit')return result;
    const p=this.player,e=result.event;
    // B preserves the original dash-active rule; B2 interrupts dash on a hit.
    if(this.stage.t>=p.dashAt && this.stage.t<p.dashUntil){
      if(this.mode==='B'){
        this.deniedWarps++;
        this.emit(e,this.clock,p);
        return {...result,action:'dash-active'};
      }
      // B2: a successful rhythm tap always lands. End dash motion/immunity
      // immediately but retain the spent cooldown and existing hit mercy.
      p.dashUntil=this.stage.t;
      this.stage.dashJudged=true;
    }
    const [x,y]=toPx(WORLD_RECT,e.x,e.y);
    this.lastWarp={fromX:p.x,fromY:p.y,x,y,at:this.clock};
    p.x=p.tx=x;p.y=p.ty=y;
    this.warps++;
    this.emit(e,this.clock,p);
    // Immediate collision at the committed simulation tick, not along the warp path.
    // ScoreKeeper's existing mercy rules are unchanged; warp itself gives no immunity.
    const t=this.stage.t;
    if(t>=this.fixture.start){
      for(const hit of this.stage.keeper.step(this.stage.timeline.active(t),WORLD_RECT,x,y,t,false))this.emit(hit,t,p);
    }
    return {...result,action:'warped'};
  }
  visible(t=this.clock){return this.ended?[]:this.rhythm.visible(t);}
  finish(){
    if(this.ended)return this.summary();
    if(!this.stage.result)this.stage.finish(true);
    if(this.mode!=='A')this.rhythm.finish(this.clock);
    this.ended=true;this.release();
    return this.summary();
  }
  summary(){
    const r=this.rhythm,errors=[...r.events.values()].map(e=>e.errorMs).filter(Number.isFinite);
    const mean=errors.length?errors.reduce((a,b)=>a+b,0)/errors.length:null;
    const sd=mean===null?null:Math.sqrt(errors.reduce((sum,x)=>sum+(x-mean)**2,0)/errors.length);
    return {fixture:this.fixture.id,mode:this.mode,total:this.fixture.notes.length,judged:r.events.size,
      accuracy:r.accuracy,liveAccuracy:r.liveAccuracy,counts:{...r.counts},combo:r.combo,maxCombo:r.maxCombo,
      held:r.held??0,hits:this.stage.keeper.hits,dashes:this.stage.keeper.dashes,
      warps:this.warps,deniedWarps:this.deniedWarps,ignored:r.ignored??0,
      meanMs:mean,sdMs:sd,complete:this.ended,progress:Math.max(0,Math.min(1,
        (this.clock-this.fixture.start)/(this.fixture.end-this.fixture.start)))};
  }
}
