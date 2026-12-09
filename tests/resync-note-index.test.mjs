import test from 'node:test';
import assert from 'node:assert/strict';
import { arenaRect, toPx } from '../src/chart/geometry.js';
import { RhythmV2 } from '../src/engine/rhythm/engine.js';
import { drawResyncNotes, computeFlowTangent } from '../src/render/resync-notes.js';

const rect=arenaRect(390,664);
const st={scheme:{fg:'#FFFFFF',bg:'#09090B'},accent:'#B6FF2E',low:true,motion:false};
const note=(id,type,at,x,y,extra={})=>({id,type,at,warnAt:at-.6,x,y,...extra});
const frozen=notes=>Object.freeze(notes.map(n=>Object.freeze(n)));

function render(notes,track,t){
 const ops=[];
 // Record geometric commands, including head transform and conduit segment order.
 const ctx=new Proxy({}, {
   get(target,key){
     return key in target?target[key]:(...args)=>{ops.push([key,...args]);};
   },
   set(target,key,value){target[key]=value;return true;},
 });
 drawResyncNotes(ctx,rect,t,{notes,track,resolved:[]},st);
 return ops;
}
function headAngle(ops,head){
 const [x,y]=toPx(rect,head.x,head.y);
 const i=ops.findIndex((op,j)=>op[0]==='translate'&&op[1]===x&&op[2]===y&&ops[j+1]?.[0]==='rotate');
 assert.ok(i>=0,'TRACE head transform exists');
 return ops[i+1][1];
}
function near(actual,expected){assert.ok(Math.abs(actual-expected)<1e-8,`expected ${expected}, got ${actual}`);}
function assertConduit(ops,points){
 const path=points.map((n,i)=>[i?'lineTo':'moveTo',...toPx(rect,n.x,n.y)]);
 assert.ok(ops.some((_,i)=>path.every((op,j)=>JSON.stringify(ops[i+j])===JSON.stringify(op))),
   'TRACE conduit follows head and checkpoints in chronological order');
}

test('stable full chart cache preserves chronological TRACE head/conduit and refreshes a replacement array',()=>{
 const h=note('h','trace',1,.5,.5,{group:'g'});
 const a=note('a','trace-point',1.2,.5,.2,{group:'g'});
 const b=note('b','trace-point',1.4,.8,.2,{group:'g'});
 // Intentionally unordered renderer input: the renderer must sort a copy, not the caller array.
 const rhythm=frozen([b,h,a]);
 const visible=[{...h,progress:1}];
 const first=render(visible,{rhythm},1);
 near(headAngle(first,h),-Math.PI/2);
 assertConduit(first,[h,a,b]);
 assert.deepEqual(render(visible,{rhythm},1),first);
 assert.deepEqual(rhythm.map(n=>n.id),['b','h','a']);
 const replacement=frozen([b,h,{...a,x:.8,y:.5}]);
 const second=render(visible,{rhythm:replacement},1);
 near(headAngle(second,h),0);
 assertConduit(second,[h,replacement[2],b]);
});

test('pooled visible TRACE groups with equal length cannot reuse stale group membership',()=>{
 const h1=note('h1','trace',1,.5,.5,{group:'g1'});
 const a1=note('a1','trace-point',1.2,.8,.5,{group:'g1'});
 const h2=note('h2','trace',4,.5,.5,{group:'g2'});
 const a2=note('a2','trace-point',4.2,.5,.2,{group:'g2'});
 const engine=new RhythmV2([h1,a1,h2,a2]);
 const pool=engine.visible(1);
 assert.equal(pool.length,2);
 const first=render(pool,{},1);
 near(headAngle(first,h1),0);
 assertConduit(first,[h1,a1]);
 const next=engine.visible(4);
 assert.equal(next,pool,'actual engine reuses array identity');
 assert.equal(next.length,2);
 assert.deepEqual(next.map(n=>n.id),['h2','a2']);
 const second=render(next,{},4);
 near(headAngle(second,h2),-Math.PI/2);
 assertConduit(second,[h2,a2]);
 assert.deepEqual(second,render([...next],{},4),'pooled and fresh fallback must render identically');
});

test('pooled equal-length FLOW windows use current neighbours and a chronological full-chart tangent',()=>{
 const a=note('f1','flow',1,.2,.5),b=note('f2','flow',1.2,.5,.5);
 const c=note('f3','flow',4,.8,.5),d=note('f4','flow',4.2,.5,.5);
 const engine=new RhythmV2([a,b,c,d]);
 const pool=engine.visible(1);
 assert.equal(pool.length,2);
 render(pool,{},1);
 const next=engine.visible(4);
 assert.equal(next,pool);
 assert.equal(next.length,2);
 assert.deepEqual(next.map(n=>n.id),['f3','f4']);
 const expected=render([...next],{},4);
 assert.deepEqual(render(next,{},4),expected,'current flow tail/chevrons must match fresh index');
 const tan=computeFlowTangent(d,[c,d],rect);
 near(tan.ux,-1);near(tan.uy,0);
 const chart=frozen([d,c,b,a]);
 assert.deepEqual(render(next,{rhythm:chart},4),expected,'full chart sorting preserves FLOW geometry');
 assert.deepEqual(chart.map(n=>n.id),['f4','f3','f2','f1']);
});
