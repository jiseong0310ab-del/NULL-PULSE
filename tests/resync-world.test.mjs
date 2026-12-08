import test from 'node:test';
import assert from 'node:assert/strict';
import {StageRun,SIM_STEP} from '../src/engine/stage.js';
import {TempoMap} from '../src/engine/tempo-map.js';
import {arenaRect} from '../src/chart/geometry.js';
import {worldDistance,scaleX,scaleY,WALK_WORLD,DASH_WORLD} from '../src/engine/rhythm/world.js';
const fields=[[320,418],[390,664],[430,900],[669,1180]].map(([w,h])=>arenaRect(w,h));
const tempo=new TempoMap({bpm:120});
const track={rhythmRules:'resync-1',rhythm:[],chart:[],tempo,clearAt:8,endAt:8};
const make=rect=>new StageRun({track,rect,from:0,mode:'stage'});
const xy=(run)=>[(run.player.x-run.rect.l)/run.rect.w,(run.player.y-run.rect.t)/run.rect.h];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);
test('normalized drag and walking paths agree across four aspect ratios',()=>{
 const paths=fields.map(r=>{
  const run=make(r),path=[];
  for(let i=0;i<80;i++){
   const x=run.player.x,y=run.player.y;
   run.drag((i<40?10:-5)*scaleX(r),6*scaleY(r));run.step();
   assert.ok(worldDistance(r,run.player.x-x,run.player.y-y)<=WALK_WORLD*SIM_STEP+1e-8);
   path.push(xy(run));
  }
  return path;
 });
 for(const p of paths.slice(1))for(let i=0;i<p.length;i++){close(p[i][0],paths[0][i][0]);close(p[i][1],paths[0][i][1]);}
});
test('normalized dash displacement agrees across four fields',()=>{
 const points=fields.map(r=>{
  const run=make(r);
  assert.ok(run.dash(2*scaleX(r),-scaleY(r),0));
  for(let i=0;i<30;i++)run.step();
  const p=xy(run);close(worldDistance(r,run.player.x-r.l-r.w/2,run.player.y-r.t-r.h/2),DASH_WORLD*30*SIM_STEP);
  return p;
 });
 for(const p of points.slice(1)){close(p[0],points[0][0]);close(p[1],points[0][1]);}
});
test('resize preserves normalized position and dash heading, clears queued drag',()=>{
 const a=make(fields[0]),b=make(fields[0]);
 for(const run of [a,b]){run.dash(scaleX(fields[0]),scaleY(fields[0]),0);for(let i=0;i<12;i++)run.step();}
 b.resize(fields[3]);close(xy(a)[0],xy(b)[0]);close(xy(a)[1],xy(b)[1]);
 for(let i=0;i<12;i++){a.step();b.step();}
 close(xy(a)[0],xy(b)[0]);close(xy(a)[1],xy(b)[1]);
 assert.equal(b.player.tx,b.player.x);assert.equal(b.player.ty,b.player.y);
});
