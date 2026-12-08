import test from 'node:test';
import assert from 'node:assert/strict';
import { TapJudge } from '../lab/tap-judge.js';
import { WORLD_RECT } from '../lab/fixture.js';
import { toPx } from '../src/chart/geometry.js';

const note=(id,at=1,x=.5,y=.5)=>({id,type:'node',at,warnAt:at-.8,x,y});
const event=(n,t=n.at,seq=1,pointerId=1)=>{
  const [x,y]=toPx(WORLD_RECT,n.x,n.y);
  return {seq,pointerId,x,y,audioTime:t};
};
test('legacy inclusive timing windows in direct tap judge; outside does not consume',()=>{
  for(const [ms,r] of [[0,'PERFECT'],[45,'PERFECT'],[-45,'PERFECT'],[45.1,'GREAT'],[85,'GREAT'],[-85,'GREAT'],[85.1,'GOOD'],[130,'GOOD'],[-130,'GOOD'],[130.1,null],[-130.1,null]]){
    const n=note('a'),j=new TapJudge([n]);
    const e=j.down(event(n,1+ms/1000),26);
    assert.equal(e.event?.rating??null,r,'offset '+ms);
    assert.equal(j.events.size,r?1:0);
  }
});
test('one sequence consumes at most one note; same position stream supports separate downs',()=>{
  const a=note('a'),b=note('b',1.07),j=new TapJudge([a,b]);
  assert.equal(j.down(event(a),26).event.id,'a');
  assert.equal(j.down(event(b,1.07,1,2),26).status,'duplicate');
  assert.equal(j.down(event(b,1.07,2,2),26).event.id,'b');
  assert.equal(j.counts.PERFECT,2);
  assert.equal(j.accuracy,1);
});
test('overlap priority is timing, then distance, then stable ID; input order is irrelevant',()=>{
  const a=note('a',1.03,.5,.5),b=note('b',1,.52,.5);
  assert.equal(new TapJudge([a,b]).down(event(a,1),26).event.id,'b');
  const c=note('c',1,.5,.5),d=note('d',1,.52,.5);
  assert.equal(new TapJudge([d,c]).down(event(c),26).event.id,'c');
  const z=note('z'),k=note('k');
  assert.equal(new TapJudge([z,k]).down(event(z),26).event.id,'k');
});
test('invalid or ignored inputs do not consume notes; early input has no lockout',()=>{
  const n=note('a'),j=new TapJudge([n]);
  assert.equal(j.down({...event(n),x:NaN},26).status,'invalid');
  assert.equal(j.down({...event(n),x:-1},26).status,'invalid');
  assert.equal(j.down(event(n,.7,2),26).status,'ignored');
  assert.equal(j.down({...event(n,1,3),x:0,y:0},26).status,'ignored');
  assert.equal(j.down(event(n,1,4),26).event.rating,'PERFECT');
  assert.equal(j.counts.MISS,0);
});
test('grace permits delayed delivery but never widens grading window',()=>{
  const n=note('a'),a=new TapJudge([n]),b=new TapJudge([n]),c=new TapJudge([n]);
  assert.deepEqual(a.expire(1.2),[]);
  assert.equal(a.down(event(n,1.12),26).event.rating,'GOOD');
  assert.deepEqual(b.expire(1.2),[]);
  assert.equal(b.down(event(n,1.14),26).status,'ignored');
  assert.equal(b.expire(1.231)[0].rating,'MISS');
  assert.deepEqual(c.expire(1.23),[]);
  assert.equal(c.expire(1.231)[0].reason,'TIMEOUT');
  assert.equal(c.down(event(n,1),26).status,'ignored');
  assert.deepEqual(c.expire(1.3),[]);
});
test('whole-chart vs live accuracy, no double finish or further judging',()=>{
  const a=note('a'),b=note('b',2),j=new TapJudge([a,b]);
  assert.equal(j.liveAccuracy,null);
  j.down(event(a),26);
  assert.equal(j.accuracy,.5); assert.equal(j.liveAccuracy,1);
  assert.equal(j.finish(1.5).counts.MISS,1);
  assert.equal(j.liveAccuracy,.5);
  assert.equal(j.down(event(b,2,2),26).status,'finished');
  assert.equal(j.finish(2).counts.MISS,1);
  assert.equal(j.maxCombo,1);
});
test('same valid ordered input trace produces same results; source fixture stays intact',()=>{
  const ns=[note('b',2),note('a',1)];const before=JSON.stringify(ns);
  function run(){const j=new TapJudge(ns);j.down(event(ns[1],1.06),26);j.expire(2.3);j.finish(3);return j.summary();}
  assert.deepEqual(run(),run());assert.equal(JSON.stringify(ns),before);
  assert.throws(()=>new TapJudge([ns[0],ns[0]]),/Invalid/);
  assert.throws(()=>new TapJudge([{...ns[0],type:'hold'}]),/Invalid/);
  assert.throws(()=>new TapJudge(ns,{grace:.2}),/Invalid/);
});
test('visibility excludes resolved and expired display windows, not delivery grace',()=>{
  const n=note('a'),j=new TapJudge([n]);
  assert.equal(j.visible(.1).length,0);
  assert.equal(j.visible(1).length,1);
  assert.equal(j.visible(1.14).length,0);
  j.down(event(n),26);
  assert.equal(j.visible(1).length,0);
});

test('late deliveries and pending misses cannot inflate musical-order combo',()=>{
  const a=note('a',1,.3),b=note('b',1.1,.5),c=note('c',1.2,.7);
  const j=new TapJudge([a,b,c]);
  j.down(event(a,1,1),26);
  j.down(event(c,1.2,2),26);
  assert.equal(j.maxCombo,1);
  j.expire(1.331);
  assert.equal(j.summary().counts.MISS,1);
  assert.equal(j.maxCombo,1);
  assert.equal(j.combo,1);
  const k=new TapJudge([a,b,c]);
  k.down(event(a,1,1),26);
  k.down(event(c,1.2,2),26);
  k.down(event(b,1.1,3),26);
  assert.equal(k.maxCombo,3);
  assert.equal(k.combo,3);
});
test('hit radius boundary and not-yet-visible notes',()=>{
  const n=note('a'),e=event(n),j=new TapJudge([n]);
  assert.equal(j.down({...e,x:e.x+26.01},26).status,'ignored');
  assert.equal(j.down({...e,x:e.x+26,seq:2},26).status,'hit');
  const lateWarn={...n,warnAt:1};
  assert.equal(new TapJudge([lateWarn]).down(event(lateWarn,.96),26).status,'ignored');
});

test('B2 timing boundaries, BAD points, early retry and timeout',()=>{
  for(const [ms,r] of [[45,'PERFECT'],[-45,'PERFECT'],[45.1,'GREAT'],[90,'GREAT'],[-90,'GREAT'],[90.1,'GOOD'],[135,'GOOD'],[-135,'GOOD'],[135.1,'BAD'],[180,'BAD'],[-180,'BAD'],[180.1,null],[-180.1,null]]){
    const n=note('a'),j=new TapJudge([n],{mode:'B2'});
    assert.equal(j.down(event(n,1+ms/1000),32).event?.rating??null,r,'offset '+ms);
  }
  const n=note('a'),j=new TapJudge([n],{mode:'B2'});
  assert.equal(j.down(event(n,.7),32).status,'ignored');
  assert.equal(j.down(event(n,.84,2),32).event.rating,'BAD');
  assert.equal(j.accuracy,.1);assert.equal(j.combo,0);
  assert.equal(j.down(event(n,1,3),32).status,'ignored');
  const k=new TapJudge([n],{mode:'B2'});
  assert.equal(k.visible(1.17).length,1);
  assert.equal(k.visible(1.181).length,0);
  assert.deepEqual(k.expire(1.28),[]);
  assert.equal(k.expire(1.281)[0].rating,'MISS');
});
test('B2 center priority avoids a nearby fringe note stealing a direct touch',()=>{
  const a=note('a',1.16,.5,.5),b=note('b',1,.56,.5);
  const j=new TapJudge([a,b],{mode:'B2'});
  assert.equal(j.down(event(a,1),32).event.id,'a');
  assert.equal(j.events.get('a').rating,'BAD');
  assert.equal(j.down(event(b,1,2),32).event.id,'b');
});
