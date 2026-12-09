import test from 'node:test';
import assert from 'node:assert/strict';
import { arenaRect, toPx } from '../src/chart/geometry.js';
import { drawResyncNotes } from '../src/render/resync-notes.js';

class MockPath2D {
  moveTo() {} lineTo() {} ellipse() {} closePath() {}
}
function render(rect,resolved,{low=false,motion=true,player=null,light=false,notes=[]}={}){
  const arcs=[], labels=[], tags=[], commands=[];
  const scheme=light?{fg:'#101418',bg:'#F7F8F6'}:{fg:'#FFFFFF',bg:'#09090B'};
  const ctx=new Proxy({globalAlpha:1,lineWidth:1},{
    get(target,key){
      if(key in target)return target[key];
      if(key==='arc')return (x,y,r,a,b)=>{arcs.push({x,y,r,a,b,width:target.lineWidth,color:target.strokeStyle});commands.push(['arc',x,y,r,a,b]);};
      if(key==='fillRect')return (x,y,w,h)=>labels.push({x,y,w,h});
      if(key==='fillText')return (word,x,y)=>tags.push({word,x,y});
      return (...args)=>commands.push([key,...args]);
    },
    set(target,key,value){target[key]=value;return true;},
  });
  const previous=globalThis.Path2D;
  globalThis.Path2D=MockPath2D;
  try {
    drawResyncNotes(ctx,rect,1.02,{notes,track:{rhythm:notes},resolved,player},{
      low,motion,scheme,accent:light?'#C2A15E':'#B6FF2E',
    });
    return {arcs,labels,tags,commands};
  } finally {
    if(previous===undefined)delete globalThis.Path2D;else globalThis.Path2D=previous;
  }
}
const hit=(id,x,y,rating='PERFECT')=>({n:{id,type:'pulse',x,y,at:1},event:{rating,errorMs:-12},t:1});
const partial=ops=>ops.arcs.filter(a=>a.b-a.a<Math.PI);
function assertInside(rect,a){
  for(let i=0;i<=100;i++){
    const angle=a.a+(a.b-a.a)*i/100, x=a.x+a.r*Math.cos(angle), y=a.y+a.r*Math.sin(angle),pad=a.width/2;
    assert.ok(x-pad>=rect.l-1e-8 && x+pad<=rect.r+1e-8 && y-pad>=rect.t-1e-8 && y+pad<=rect.b+1e-8,
      'clearance arc extends beyond playable rectangle');
  }
}
function intersects(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;}

test('B07 clearance arc stays on the hit center and inside arena at corners/edges in full and reduced motion',()=>{
  for(const [W,H] of [[320,418],[390,664],[430,900]])for(const motion of [true,false])for(const light of [true,false]){
    const rect=arenaRect(W,H);
    for(const [x,y] of [[0,0],[1,0],[0,1],[1,1],[0,.5],[1,.5],[.5,0],[.5,1],[.5,.5]]){
      const out=render(rect,[hit('edge',x,y)],{motion,light});
      const arcs=partial(out);
      assert.equal(arcs.length,1,'confirmation arc not lost');
      const a=arcs[0], [cx,cy]=toPx(rect,x,y);
      assert.equal(a.x,cx);assert.equal(a.y,cy);
      assert.ok(a.r>=37,'preserve clearance radius');
      assertInside(rect,a);
      if(x===.5&&y===.5){assert.ok(Math.abs(a.a+Math.PI*.78)<1e-8);assert.ok(Math.abs(a.b+Math.PI*.22)<1e-8);}
      assert.equal(a.color,light?'#101418':'#B6FF2E');
      const label=out.labels[0];
      assert.ok(label.x>=rect.l && label.x+label.w<=rect.r && label.y>=rect.t && label.y+label.h<=rect.b);
      if(y===0)assert.ok(label.y>cy+20,'top-edge judgement must move below fingertip');
    }
  }
});

test('B07 overlapping resolved judgements use separate in-bounds lanes and low mode stays calm',()=>{
  for(const [W,H] of [[320,418],[390,664],[430,900]]){
    const rect=arenaRect(W,H);
    const hits=[hit('one',0,0),hit('two',0,0,'GREAT'),hit('three',0,0,'GOOD'),hit('four',0,0,'MISS')];
    for(const low of [false,true])for(const motion of [false,true]){
      const out=render(rect,hits,{low,motion,player:{x:rect.l,y:rect.t}});
      assert.equal(out.labels.length,4);
      for(let i=0;i<out.labels.length;i++){
        const a=out.labels[i];
        assert.ok(a.x>=rect.l&&a.x+a.w<=rect.r&&a.y>=rect.t&&a.y+a.h<=rect.b);
        assert.ok(a.y>rect.t+20,'label avoids the top-edge hit center');
        for(let j=0;j<i;j++)assert.ok(!intersects(a,out.labels[j]),'simultaneous judgement halos overlap');
      }
      assert.equal(partial(out).length,low?0:2);
      assert.equal(out.tags.length,low?0:4);
      for(const a of partial(out))assertInside(rect,a);
    }
  }
});

test('B07 feedback layout does not change active note geometry',()=>{
  const rect=arenaRect(390,664);
  const notes=[{id:'live',type:'pulse',at:1.05,warnAt:.5,x:.5,y:.5,progress:1}];
  const opts={low:true,motion:false,notes};
  const plain=render(rect,[],opts), withFeedback=render(rect,[hit('old',0,0)],opts);
  assert.deepEqual(withFeedback.commands.slice(0,plain.commands.length-1),plain.commands.slice(0,-1));
  assert.deepEqual(withFeedback.arcs.slice(0,plain.arcs.length),plain.arcs);
});
