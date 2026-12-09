import test from 'node:test';
import assert from 'node:assert/strict';
import { ART, album, result, signalFigure } from '../src/tracks/lost-signal/art.js';
import { MELODY, stepOf } from '../src/tracks/lost-signal/score.js';
import { SvgPen } from '../src/render/pen.js';
import { RESULT_ART, resultPoster } from '../src/render/posters.js';

const hook=MELODY.filter(n=>n.pos>=stepOf(17)&&n.pos<stepOf(21));
const scheme=['#09090B','#FFFFFF','#FF1E56'];
const draw=(rank,options={},W=1080,H=1350,t=1e9)=>{
  const p=new SvgPen();
  result(p,W,H,t,{syncRate:.9021,accuracy:.92,...options},scheme,rank,t>1e8?1:.5,t>1e8);
  return p.svg(W,H);
};
class RecordingPen {
  constructor(){this.polys=[];this.lines=[];this.labels=[];this.clips=[];}
  group(o,fn){this.clips.push(o.clip);fn(this);}
  poly(points,o){this.polys.push({points,o});}
  line(...args){this.lines.push(args);}
  rect(){}
  word(){}
  micro(text){this.labels.push(text);}
}
const record=(rank,options={})=>{
  const p=new RecordingPen();
  result(p,1080,1350,1e9,{syncRate:.9021,accuracy:.92,...options},scheme,rank,1,true);
  return p;
};

test('album uses 18 real hook notes, retains title metadata and is static in low/reduced mode',()=>{
  assert.equal(hook.length,18);
  assert.equal(ART.album,album);
  assert.equal(typeof ART.backdrop,'function');
  assert.equal(typeof signalFigure,'function');
  const render=(size,t,o={})=>{const p=new SvgPen();album(p,size,t,o);return p.svg(size,size);};
  for(const size of [96,320,640]){
    const s=render(size,1e9);
    assert.equal(s,render(size,1e9));
    assert.ok(s.includes('CARRIER / 17—20')&&s.includes('130 BPM')&&s.includes('F MINOR'));
    assert.ok(!/NaN|Infinity/.test(s));
    assert.equal(render(size,0,{reduced:true}),render(size,2,{reduced:true}));
    assert.equal(render(size,0,{low:true}),render(size,2,{low:true}));
  }
  const p=new RecordingPen();album(p,640);
  assert.equal(p.polys.length,36);
  for(let i=0;i<hook.length;i++){
    const pts=p.polys[2*i].points;
    const expected=640*.84*hook[i].len/64;
    assert.ok(Math.abs(pts[1][0]-pts[0][0]-(expected-Math.min(640*.84*.004,expected*.2)))<1e-8);
  }
});

test('module result preserves all rank count labels, actual reassembled piece count, practice contract',()=>{
  for(const [rank,sync,count] of [['S',.99,18],['A',.9021,16],['A',.999,17],['B',.70,13],['C',.4,7],['F',.05,2]]){
    const p=record(rank,{syncRate:sync});
    const upper=p.polys.filter((_,i)=>i%2===0);
    assert.equal(upper.length,18);
    assert.equal(upper.filter(a=>a.o.alpha===.90).length,count);
    assert.equal(upper[11].o.alpha,rank==='S'?.90:.84);
    assert.ok(p.labels.includes(rank==='S'?'SIGNAL RESTORED 18/18':'SIGNAL '+String(count).padStart(2,'0')+'/18'));
    assert.ok(draw(rank,{syncRate:sync}).includes(p.labels.at(-1)));
  }
  const p=record('P',{practice:true});
  assert.equal(p.polys.length,18);
  assert.ok(p.polys.every(a=>a.o.stroke===scheme[1]&&!a.o.fill));
  assert.ok(!/SIGNAL (\d\d\/18|RESTORED)/.test(draw('P',{practice:true})));
});

test('result geometry stays in its editorial column, finite deterministic SVG at all sizes',()=>{
  for(const [W,H] of [[320,400],[390,664],[1080,1350]]){
    for(const rank of ['S','A','B','C','F','P']){
      const o={practice:rank==='P'};
      const svg=draw(rank,o,W,H);
      assert.equal(svg,draw(rank,o,W,H));
      assert.ok(!/NaN|Infinity/.test(svg));
      assert.equal(draw(rank,{...o,reduced:true},W,H,0),draw(rank,{...o,reduced:true},W,H,2));
      const p=new RecordingPen(); result(p,W,H,1e9,{...o,syncRate:.2,accuracy:0},scheme,rank,1,true);
      for(const a of p.polys) for(const [x,y] of a.points){
        assert.ok(Number.isFinite(x)&&Number.isFinite(y));
        assert.ok(x>=W*.55&&x<=W*.95&&y>=H*.10&&y<=H*.50);
      }
    }
  }
});

test('shared result poster uses installed track art without changing record and practice labels',()=>{
  const previous=RESULT_ART['lost-signal'];
  RESULT_ART['lost-signal']=ART.result;
  try {
    const render=options=>{
      const p=new SvgPen();
      resultPoster(p,1080,1350,1e9,{track:'lost-signal',title:'LOST SIGNAL',no:'01',rank:'A',
        score:902150,difficulty:'HARD',level:7,syncRate:.9021,accuracy:.92,
        counts:{PERFECT:101,GREAT:26,GOOD:5,MISS:3},early:40,late:31,maxCombo:88,hits:1,...options});
      return p.svg(1080,1350);
    };
    const a=render({});
    for(const label of ['SIGNAL 16/18','ACCURACY 92.0%','SYNC RATE 90.2%','PERFECT 101','GREAT 26','GOOD 5','MISS 3','MAX COMBO 88','TR.01 LOST SIGNAL / HARD LV7']) assert.ok(a.includes(label),label);
    assert.ok(render({rank:'S'}).includes('SIGNAL RESTORED 18/18'));
    const practice=render({practice:true});
    assert.ok(practice.includes('PRACTICE RUN'));
    assert.ok(!/SIGNAL (\d\d\/18|RESTORED)/.test(practice));
  } finally { RESULT_ART['lost-signal']=previous; }
});
