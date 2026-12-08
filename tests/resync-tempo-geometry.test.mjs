import test from 'node:test';
import assert from 'node:assert/strict';
import {TempoMap} from '../src/engine/tempo-map.js';
import {AnchorTempoMap} from '../src/engine/anchor-tempo-map.js';
import {elapsedBeats,blockCentre,zoneRect,openCells,hazardDistance,arenaRect,toPx} from '../src/chart/geometry.js';
import {StageRun} from '../src/engine/stage.js';
const rect=arenaRect(390,664),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const moving={id:'m',type:'block',hazard:true,x:.2,y:.5,w:.1,h:.15,move:{dx:.1,dy:0},tWarn:.5,tHit:1,tEnd:3};
test('variable tempo integrates beats through a tempo boundary; numeric legacy is unchanged',()=>{
 const tempo=new TempoMap({bpm:120,changes:[{beat:2,bpm:60}]});
 near(elapsedBeats(tempo,.5,2),2);near(elapsedBeats(.5,.5,2),3);
 const [x,y]=blockCentre(moving,rect,2,tempo),[px,py]=toPx(rect,.4,.5);
 near(x,px);near(y,py);near(zoneRect(moving,2,tempo)[0],.35);
 assert.ok(hazardDistance(moving,rect,x,y,2,tempo)<0);
 assert.ok(hazardDistance(moving,rect,x,y,2,.5)>0);
 assert.ok(openCells([moving],2,tempo).length>0);
});
test('anchored recording uses measured beat intervals, not a fixed BPM',()=>{
 const tempo=new AnchorTempoMap({anchors:[0,.4,1,1.3,2]});
 near(elapsedBeats(tempo,.4,1.3),2);
 near(elapsedBeats(tempo,1.3,.4),0);
});
test('StageRun chooses exact geometry clock for V2 and legacy clock for classic',()=>{
 const tempo=new TempoMap({bpm:120,changes:[{beat:2,bpm:60}]});
 const track={tempo,chart:[moving],rhythm:[],endAt:3,clearAt:3};
 const a=new StageRun({track:{...track,rhythmRules:'resync-1'},rect,from:0,mode:'stage'});
 const b=new StageRun({track,rect,from:0,mode:'stage'});
 assert.equal(a.keeper.geometryClock,tempo);assert.equal(b.keeper.geometryClock,.5);
 const [x,y]=blockCentre(moving,rect,2,tempo);
 assert.equal(a.keeper.step([moving],rect,x,y,2,false)[0].kind,'hit');
 assert.equal(b.keeper.step([moving],rect,x,y,2,false).some(e=>e.kind==='hit'),false);
});
