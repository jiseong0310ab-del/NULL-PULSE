import { chartTimeline } from '../chart/timeline.js';
import { PulseSync } from './pulse-sync.js';
import { ScoreKeeper } from './scoring.js';
import { RhythmV2 } from './rhythm/engine.js';
import { ScoreV2 } from './rhythm/score.js';
import { toPx } from '../chart/geometry.js';
import { sliceRhythmV2 } from '../chart/rhythm-v2-schema.js';
import {worldDistance,worldDirection,scaleX,scaleY,WALK_WORLD,DASH_WORLD,QUEUE_WORLD,DRAG_GAIN} from './rhythm/world.js';

export const SIM_STEP = 1 / 240;
export const MAX_CLOCK_GAP = 0.12;

export const WALK_SPEED = 580;
export const DASH_LENGTH = 0.16;      // s (also capped at DASH_BEATS)
export const DASH_BEATS = 0.38;
export const COOLDOWN_BEATS = 1;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
/** Dash speed (px/s) scales with the field so a dash covers about a third of its width. */
export const dashSpeed = rect => clamp(rect.w * 2.05, 570, 880);
export const dashDuration = (tempo, t) => Math.min(DASH_LENGTH, tempo.beatToSec(tempo.secToBeat(t) + DASH_BEATS) - t);

export class StageRun {
  constructor({ track, rect, from, mode, startAt = Math.max(0, from), endAt, feedback = () => {}, integrity }) {
    this.track = track;
    this.rect = rect;
    this.mode = mode;
    this.feedback = feedback;
    this.t = from;
    this.timeline = chartTimeline(track.chart);
    const attacks = new Set(track.chart.filter(e => e.hazard).map(e => e.group ?? e.id));
    this.v2=track.rhythmRules==='resync-1';
    this.rhythm = this.v2 ? new RhythmV2(sliceRhythmV2(track.rhythm,startAt,endAt??track.endAt)) : track.rhythm && new PulseSync(track.rhythm.filter(n => n.at >= startAt && n.at < (endAt ?? track.endAt)), track.chart);
    const Keeper=this.v2?ScoreV2:ScoreKeeper;
    this.keeper = new Keeper({ rhythm: this.rhythm, hazardCount: attacks.size, beatSec: track.tempo.spb(0), geometryClock:this.v2?track.tempo:track.tempo.spb(0), integrity });
    const x = rect.l + rect.w / 2, y = rect.t + rect.h / 2;
    this.player = { x, y, tx: x, ty: y, dx: 0, dy: -1, dashAt: -Infinity, dashUntil: -Infinity, coolUntil: -Infinity, deniedAt: -Infinity };
    this.lastHitT = -Infinity;
    this.startAt = startAt;
    this.outroAt = endAt ?? (mode === 'stage' ? track.endAt : track.clearAt);
    const lastRhythm = this.rhythm?.notes.reduce((m, n) => Math.max(m, n.endAt ?? n.at), -Infinity) ?? -Infinity;
    this.clearTime = Math.min(Math.max(track.clearAt, lastRhythm + (this.v2?.33:.14)), this.outroAt);
    this.result = null;
    this.dashJudged = false;
  }

  resize(rect) {
    const p = this.player, old = this.rect;
    p.x = rect.l + (p.x - old.l) / Math.max(1, old.w) * rect.w;
    p.y = rect.t + (p.y - old.t) / Math.max(1, old.h) * rect.h;
    if (p.fromX != null) {
      p.fromX = rect.l + (p.fromX-old.l)/Math.max(1,old.w)*rect.w;
      p.fromY = rect.t + (p.fromY-old.t)/Math.max(1,old.h)*rect.h;
    }
    if(this.v2){
      const dx=p.dx*scaleX(rect)/scaleX(old),dy=p.dy*scaleY(rect)/scaleY(old),m=Math.hypot(dx,dy);
      if(m){p.dx=dx/m;p.dy=dy/m;}
      if(p.warpFromX!=null){p.warpFromX=rect.l+(p.warpFromX-old.l)/Math.max(1,old.w)*rect.w;p.warpFromY=rect.t+(p.warpFromY-old.t)/Math.max(1,old.h)*rect.h;}
    }
    p.tx = p.x;
    p.ty = p.y;
    this.rect = rect;
  }

  drag(dx, dy) {
    const p = this.player, r = this.rect;
    if (this.result || this.t < p.dashUntil || this.t >= this.clearTime) return;
    const m = Math.hypot(dx, dy);
    if (m >= 1) { p.dx = dx / m; p.dy = dy / m; }
    if ((p.tx - p.x) * dx < 0) p.tx = p.x;
    if ((p.ty - p.y) * dy < 0) p.ty = p.y;
    // Keep the virtual target near the core so a fast swipe doesn't queue movement.
    const qx=this.v2?QUEUE_WORLD*scaleX(r):72,qy=this.v2?QUEUE_WORLD*scaleY(r):72;
    p.tx = clamp(p.tx + dx * DRAG_GAIN, Math.max(r.l, p.x - qx), Math.min(r.r, p.x + qx));
    p.ty = clamp(p.ty + dy * DRAG_GAIN, Math.max(r.t, p.y - qy), Math.min(r.b, p.y + qy));
  }

  release() {
    const p = this.player;
    p.tx = p.x;
    p.ty = p.y;
  }

  // Timestamp is captured before advance by the input adapter. Spatial commit is now.
  tap(input) {
    if(!this.v2||this.result||this.t<this.startAt||this.t>=this.clearTime||input.audioTime<this.startAt)return null;
    const e=this.rhythm.down(input,this.rect,this.t,{allowRegrab:this.t>=this.player.dashUntil});
    if(!e)return null;
    if(e.regrab){this.traceMove(input);return e;}
    const p=this.player,[x,y]=toPx(this.rect,e.x,e.y);
    p.warpFromX=p.x;p.warpFromY=p.y;p.warpAt=this.t;
    if(this.t<p.dashUntil){p.dashUntil=this.t;this.dashJudged=true;}
    p.x=p.tx=x;p.y=p.ty=y;
    this.feedback(e,this.t,p);
    for(const hit of this.keeper.step(this.timeline.active(this.t),this.rect,x,y,this.t,false)){
      if(hit.kind==='hit')this.lastHitT=this.t;
      this.feedback(hit,this.t,p);
    }
    if(this.keeper.failed)this.finish(false);
    return e;
  }
  traceMove(input){
    if(!this.v2||this.result||!this.rhythm.traceMove(input))return false;
    const p=this.player,r=this.rect;
    if(this.t>=p.dashUntil){p.tx=clamp(input.x,r.l,r.r);p.ty=clamp(input.y,r.t,r.b);}
    return true;
  }
  releasePointer(id){if(this.v2&&this.rhythm.trace?.pointerId===id){this.rhythm.release(id);this.release();}}
  resetRhythmInput(){if(this.v2)this.rhythm.resetInput();this.release();}

  dashTo(x, y, t) {
    const dx = x - this.player.x, dy = y - this.player.y;
    return Math.hypot(dx, dy) < 10 ? this.dash(0, 0, t) : this.dash(dx, dy, t);
  }

  charge(t) {
    const p = this.player, tempo = this.track.tempo;
    if (t >= p.coolUntil) return 1;
    return clamp((tempo.secToBeat(t) - p.dashBeat) / (tempo.secToBeat(p.coolUntil) - p.dashBeat), 0, 1);
  }

  dash(dx = 0, dy = 0, t = this.t) {
    const p = this.player;
    if (this.result || t < this.startAt || t >= this.clearTime || (this.v2&&this.rhythm.trace?.pointerId!=null)) return false;
    if (t < p.coolUntil) {
      // A refused dash is answered on screen and in sound, never silently dropped.
      if (t - p.deniedAt > 0.12) { p.deniedAt = t; this.feedback({ kind: 'denied', charge: this.charge(t) }, t, p); }
      return false;
    }
    const m = Math.hypot(dx, dy);
    if (m > 0) { p.dx = dx / m; p.dy = dy / m; }
    p.fromX = p.x; // dash origin, used by the renderer's vector tear
    p.fromY = p.y;
    // Input time scores the accent. Motion starts at the committed simulation
    // position, even when the browser delivered the gesture one frame late.
    p.inputAt = t;
    p.dashAt = Math.max(t, this.t);
    const tempo = this.track.tempo;
    p.dashBeat = tempo.secToBeat(t);
    p.coolUntil = tempo.beatToSec(p.dashBeat + COOLDOWN_BEATS);
    p.dashUntil = p.dashAt + dashDuration(tempo, p.dashAt);
    this.dashJudged = false;
    this.keeper.dashes++;
    this.release();
    this.feedback({ kind: 'dash' }, t, p);
    return true;
  }

  advance(to) {
    if (this.result || to < this.t) return true;
    // Leave the checkpoint untouched. The caller pauses the transport and
    // replays from this tick after a stall, including all intervening attacks.
    if (to - this.t > MAX_CLOCK_GAP) return false;
    while (!this.result && this.t + SIM_STEP <= to) this.step();
    return true;
  }

  step() {
    this.t += SIM_STEP;
    const t = this.t, p = this.player, r = this.rect;
    if (t >= this.outroAt) { this.finish(true); return; }
    if (t >= this.clearTime) return;
    const dashing = t >= p.dashAt && t < p.dashUntil;
    const x = p.x, y = p.y;
    if (dashing) {
      const [dx,dy]=this.v2?worldDirection(r,p.dx,p.dy,DASH_WORLD*SIM_STEP):[p.dx*dashSpeed(r)*SIM_STEP,p.dy*dashSpeed(r)*SIM_STEP];
      p.x = clamp(p.x + dx, r.l, r.r);
      p.y = clamp(p.y + dy, r.t, r.b);
      this.release();
    } else {
      const dx = p.tx - p.x, dy = p.ty - p.y, distance = this.v2?worldDistance(r,dx,dy):Math.hypot(dx,dy);
      const k = distance ? Math.min(1 - Math.exp(-38 * SIM_STEP), (this.v2?WALK_WORLD:WALK_SPEED) * SIM_STEP / distance) : 0;
      p.x += dx * k;
      p.y += dy * k;
    }
    if (t < this.startAt) return;
    const active = this.timeline.active(t);
    const collisionEvents=this.v2?this.keeper.stepSegment([...new Set([...this.timeline.active(t-SIM_STEP),...active])],r,x,y,p.x,p.y,t-SIM_STEP,t,p.dashAt,p.dashUntil,this.startAt):this.keeper.step(active,r,p.x,p.y,t,dashing);
    for (const event of collisionEvents) {
      if (event.kind === 'hit') this.lastHitT = t;
      this.feedback(event, t, p);
    }
    if (this.keeper.failed) { this.finish(false); return; }
    if (this.rhythm) {
      for (const event of this.rhythm.step(t, SIM_STEP, x, y, p, r, active)) {
        if (event.action === 'phase' && event.rating === 'PERFECT') {
          p.coolUntil = this.track.tempo.beatToSec(p.dashBeat + 0.5);
        }
        this.feedback(event, t, p);
      }
    } else if (dashing && !this.dashJudged) {
      const timing = this.keeper.dash(active, r, p.x, p.y, p.dashAt, t);
      if (timing) {
        this.dashJudged = true;
        this.feedback(timing, t, p);
      }
    }
  }

  get score() {
    return this.rhythm ? Math.round(1e6*this.keeper.syncRate(this.progress)) : this.keeper.score;
  }

  get progress() {
    return this.result?.cleared ? 1 : clamp((this.t - this.startAt) / Math.max(SIM_STEP, this.outroAt - this.startAt), 0, 0.999);
  }

  finish(cleared) {
    const score = this.keeper.finish(cleared, cleared ? 1 : this.progress);
    this.result = Object.freeze({ ...score, mode: this.mode, progress: score.cleared ? 1 : this.progress });
  }
}
