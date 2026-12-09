import test from 'node:test';
import assert from 'node:assert/strict';
import { titlePoster } from '../src/render/posters.js';
import { SvgPen } from '../src/render/pen.js';
import { measure } from '../src/render/lettering.js';

const roster = { playable: 'TR.01–05 · 05 TRACKS  ·  PLAYABLE', production: 'TR.06–13 · 08 TRACKS — IN PRODUCTION' };
const fields = [[320,505],[390,781],[844,327],[320,448],[750,300]];
function capture(W,H,t=1e9,o={}) {
  const words=[], micros=[], discs=[];
  const p=new Proxy({}, { get(_,key) {
    if(key==='word') return (text,x,y,size,opts)=>words.push({text,x,y,size,opts});
    if(key==='micro') return (text,x,y,opts)=>micros.push({text,x,y,opts});
    if(key==='disc') return (x,y,r,opts)=>discs.push({x,y,r,opts});
    if(key==='group') return (_,draw)=>draw(p);
    return ()=>{};
  } });
  titlePoster(p,W,H,t,{roster,...o});
  return {words,micros,discs};
}
test('settled title preserves two wordmark lines, a separate pink slash and roster reading lane',()=>{
  for(const [W,H] of fields) {
    const {words,micros,discs}=capture(W,H), [slash,nul,pulse]=words;
    assert.deepEqual(words.map(w=>w.text),['//','NULL','PULSE']);
    const right=w=>w.x+measure(w.text,w.size), leftSlash=slash.x-measure(slash.text,slash.size);
    assert.ok(Math.max(right(nul),right(pulse))<=leftSlash+1e-8,'wordmark and slash separate');
    assert.ok(nul.y+nul.size<=pulse.y);
    assert.ok(slash.y>=0&&slash.y+slash.size<=H);
    const production=micros.find(x=>x.text===roster.production);
    assert.ok(production.y>pulse.y+pulse.size);
    assert.ok(micros.some(x=>x.text===roster.playable));
    if(W>H*1.25){
      assert.ok(slash.x<=W*.46+1e-8);
      assert.ok(discs[0].x-discs[0].r>=W*.60);
      assert.ok(production.y+9<H);
    }else{
      assert.ok(production.y+9<=H-Math.min(150,H*.42)+1e-8,'portrait CTA reserve');
      assert.ok(discs[0].y-discs[0].r>=production.y+9-1e-8,'pink mass below roster');
    }
  }
});
test('actual SVG output is finite and deterministic across target fields and entry/exit states',()=>{
  for(const [W,H] of fields)for(const [t,o] of [[0,{}],[.24,{}],[.55,{intensity:.4,speed:1.8}],[3,{}],[1e9,{}],[3,{exit:.18}],[3,{exit:.36}]]){
    const draw=()=>{const pen=new SvgPen();titlePoster(pen,W,H,t,{roster,...o});return pen.svg(W,H);};
    const svg=draw();assert.equal(svg,draw());assert.ok(!/NaN|Infinity/.test(svg));
    if(t===1e9){assert.ok(svg.includes('PLAYABLE'));assert.ok(svg.includes('IN PRODUCTION'));}
  }
});
test('revisit settles earlier than first visit; skip completes all glyph parts',()=>{
  // Latest possible assembly is .06+.36+.28 = .70s; revisit at .40*1.8=.72.
  const first=capture(320,505,.40), back=capture(320,505,.40,{intensity:.4,speed:1.8}), skip=capture(320,505,3);
  const offsets=w=>Array.from({length:8},(_,gi)=>Array.from({length:10},(_,pi)=>w.opts.part?.(gi,pi))).flat();
  assert.ok(offsets(first.words[1]).some(x=>!x||Math.abs(x.dx)+Math.abs(x.dy)>.01),'first still assembling');
  assert.ok(offsets(back.words[1]).every(x=>x&&Math.abs(x.dx)+Math.abs(x.dy)<1e-8),'revisit assembled');
  assert.ok(offsets(skip.words[1]).every(x=>x&&Math.abs(x.dx)+Math.abs(x.dy)<1e-8),'skip assembled');
});
