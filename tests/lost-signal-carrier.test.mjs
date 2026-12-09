import test from 'node:test';
import assert from 'node:assert/strict';
import { TempoMap } from '../src/engine/tempo-map.js';
import { presentation } from '../src/tracks/lost-signal/presentation.js';
import { BPM, MELODY, stepOf, buildScore } from '../src/tracks/lost-signal/score.js';

const tempo = new TempoMap({ bpm: BPM });
const at = (bar, step = 0) => tempo.posToSec(bar, step);
const sec = { id: 'drop', from: 17, to: 28, start: at(17), end: at(29) };
class MockPath2D {
  moveTo(...v) { assert.ok(v.every(Number.isFinite)); }
  lineTo(...v) { assert.ok(v.every(Number.isFinite)); }
  ellipse(...v) { assert.ok(v.every(Number.isFinite)); }
  closePath() {}
}
function sample(t, { low = false, reduced = false, calm = 1, W = 390, H = 664, scene = sec } = {}) {
  const rect = { l: 12, t: 28, r: W - 12, b: H - 28, w: W - 24, h: H - 56 };
  const ops = [], polygons = [], stack = [];
  let path = [], clips = 0;
  const ctx = { globalAlpha: 1, fillStyle: '#FFFFFF', strokeStyle: '#FFFFFF', lineWidth: 1 };
  const record = (name, args = []) => {
    assert.ok(args.filter(v => typeof v === 'number').every(Number.isFinite), name);
    assert.ok(Number.isFinite(ctx.globalAlpha) && ctx.globalAlpha >= 0 && ctx.globalAlpha <= 1, name + ' alpha');
    ops.push([name, args, ctx.globalAlpha, ctx.fillStyle, ctx.strokeStyle]);
  };
  ctx.save = () => { stack.push([ctx.globalAlpha,ctx.fillStyle,ctx.strokeStyle,ctx.lineWidth,clips]); record('save'); };
  ctx.restore = () => { assert.ok(stack.length); [ctx.globalAlpha,ctx.fillStyle,ctx.strokeStyle,ctx.lineWidth,clips]=stack.pop(); record('restore'); };
  ctx.beginPath = () => { path = []; record('begin'); };
  ctx.moveTo = (x,y) => { path.push([x,y]); record('move',[x,y]); };
  ctx.lineTo = (x,y) => { path.push([x,y]); record('line',[x,y]); };
  ctx.rect = (...v) => record('rect',v);
  ctx.clip = () => { clips++; record('clip'); };
  ctx.closePath = () => record('close');
  ctx.fill = (p) => {
    if (!p) { assert.ok(clips > 0); polygons.push({ path: path.slice(), alpha: ctx.globalAlpha }); }
    record(p ? 'glyph' : 'fill');
  };
  ctx.stroke = p => record(p ? 'glyphStroke' : 'stroke');
  for (const n of ['translate','rotate','scale','fillRect','strokeRect','fillText']) ctx[n] = (...v) => record(n,v);
  const st = { W,H,cx:W/2,cy:H/2,calm,motion:!reduced,rich:!low&&!reduced,low,spb:tempo.spb(0),scheme:scene.id==='breakdown'?{fg:'#09090B',bg:'#FFFFFF'}:{fg:'#FFFFFF',bg:'#09090B'},band:{},glitch:0 };
  const prev = globalThis.Path2D;
  globalThis.Path2D = MockPath2D;
  try { presentation.draw(ctx,rect,t,{track:{tempo,clearAt:at(48),chart:[]}},tempo.describe(t),null,[],st,scene); }
  finally { if (prev === undefined) delete globalThis.Path2D; else globalThis.Path2D = prev; }
  assert.equal(stack.length,0); assert.equal(clips,0); assert.equal(ctx.globalAlpha,1);
  return {ops,polygons,rect,glitch:st.glitch};
}
const upper = result => result.polygons.filter((_,i)=>i%2===0);
const notes = first => MELODY.filter(n=>n.pos>=stepOf(first)&&n.pos<stepOf(first+4));

test('carrier A prime and B use actual score durations, clipped finite paths, distinct shapes',()=>{
  for (const first of [21,25]) {
    const result=sample(at(first,6),{calm:.42});
    const plate=upper(result), ns=notes(first);
    assert.equal(plate.length,ns.length);
    for (let i=0;i<plate.length;i++) {
      const {path,alpha}=plate[i], {rect}=result;
      assert.ok(path.every(([x,y])=>x>=rect.l&&x<=rect.r&&y>=rect.t&&y<=rect.b));
      assert.ok(alpha<=.62*.42+1e-9);
      const width=path[1][0]-path[0][0];
      const expected=rect.w*.76*ns[i].len/64;
      assert.ok(Math.abs(width-(expected-Math.min(1.5,expected*.22)))<1e-7);
    }
    assert.equal(result.glitch,0);
  }
  const a=upper(sample(at(21,6))), b=upper(sample(at(25,6)));
  assert.notDeepEqual(a.map(p=>p.path),b.map(p=>p.path));
  const bNotes=notes(25), firsts=[25,26,27].map(bar=>bNotes.findIndex(n=>n.pos===stepOf(bar)));
  assert.ok(b[firsts[0]].path[0][1]>b[firsts[1]].path[0][1]);
  assert.ok(b[firsts[1]].path[0][1]>b[firsts[2]].path[0][1]);
  const aNotes=notes(21), i=aNotes.findIndex(n=>n.pos===stepOf(24));
  const j=aNotes.findIndex(n=>n.pos===stepOf(21));
  const height=p=>p.path[0][1]-p.path[2][1];
  assert.ok(height(a[i])>height(a[j]),'Ab6 engraves higher than F5');
});

test('full, low and reduced carrier are deterministic, low/reduced omit cursor and moving seam',()=>{
  for (const [W,H] of [[320,418],[390,664],[430,900],[234,300]]) {
    for (const [bar,step] of [[21,0],[23,8],[24,14],[25,0],[27,14],[28,8],[28,12]]) {
      const t=at(bar,step)+.04;
      const full=sample(t,{W,H}), low=sample(t,{W,H,low:true}), reduced=sample(t,{W,H,reduced:true});
      assert.deepEqual(full,sample(t,{W,H}));
      assert.deepEqual(low,reduced);
      assert.ok(full.ops.length>low.ops.length);
      assert.equal(full.polygons.length,low.polygons.length);
      assert.ok(low.ops.every(o=>o[0]!=='rotate'&&o[0]!=='fillRect'&&o[0]!=='strokeRect'));
      assert.equal(low.glitch,0);
    }
  }
});

test('B28 F6 to E6 resolves once, holds outgoing plate, exact phrase boundaries choose the new scene',()=>{
  const f=sample(at(28,8)-.001,{reduced:true});
  const e=sample(at(28,8),{reduced:true});
  const i=notes(25).findIndex(n=>n.pos===stepOf(28,8));
  assert.ok(upper(f)[i].alpha<upper(e)[i].alpha);
  assert.ok(upper(e)[i].path[2][1]>upper(f)[i].path[2][1],'E6 local fold settles downward');
  const after=sample(at(29)+.1,{reduced:true});
  assert.deepEqual(after.polygons,sample(at(29),{reduced:true}).polygons);
  assert.equal(upper(sample(at(21))).length,notes(21).length);
  assert.equal(upper(sample(at(25))).length,notes(25).length);
  const old=sample(at(20,8),{reduced:true});
  assert.ok(old.ops.some(o=>o[0]==='fillText'&&o[1][0]==='FREQUENCY ENGRAVING'));
});

const section = (id,from,to) => ({id,from,to,start:at(from),end:at(to+1)});
const paper = section('breakdown',29,36), final = section('final',37,44), outro = section('outro',45,48);
const late = (bar,step,scene,options={}) => sample(at(bar,step),{scene,...options});
const caption = result => result.ops.filter(o=>o[0]==='fillText').map(o=>o[1][0]);
const highest = result => Math.min(...result.polygons.flatMap(p=>p.path.map(v=>v[1])));

test('paper void inverts the actual phrase, reconnects and holds through the B36 gap',()=>{
  const inv=late(29,6,paper,{reduced:true}), rec=late(33,6,paper,{reduced:true});
  assert.equal(inv.polygons.length,notes(29).length);
  assert.equal(rec.polygons.length,notes(33).length);
  assert.ok(inv.polygons[0].path[2][1]>inv.polygons[0].path[0][1]);
  assert.ok(rec.polygons[0].path[2][1]<rec.polygons[0].path[0][1]);
  const gap=late(36,14,paper);
  assert.ok(caption(gap).includes('HOLD / NO NEW ATTACK'));
  assert.deepEqual(gap,late(36,15,paper));
  assert.deepEqual(late(37,0,paper),late(37,1,paper));
});

test('final hook registers at B39, real C7 peak is distinct from crash and dissolves in B44',()=>{
  const split=late(37,6,final,{reduced:true}), joined=late(39,0,final,{reduced:true});
  assert.equal(split.polygons.length,notes(37).length);
  assert.ok(split.polygons[0].path[0][1]!==split.polygons[1].path[0][1]);
  assert.equal(joined.polygons[0].path[0][1],joined.polygons[1].path[0][1]);
  const crash=late(43,0,final), peak=late(43,6,final), end=late(43,10,final);
  assert.ok(!caption(crash).includes('C7 / PEAK'));
  assert.ok(caption(peak).includes('C7 / PEAK'));
  assert.ok(!caption(end).includes('C7 / PEAK'));
  const i=notes(41).findIndex(n=>n.pos===stepOf(43,6));
  assert.ok(peak.polygons[i].alpha>crash.polygons[i].alpha);
  assert.ok(peak.polygons[i].path[2][1]<=highest(peak)+1e-9);
  assert.ok(late(44,12,final).polygons[i].alpha<end.polygons[i].alpha);
  assert.deepEqual(late(45,0,final),late(45,1,final));
});

test('outro uses authored 1/3/2/1 note counts, last F5 persists across clear',()=>{
  for(const [bar,count] of [[45,1],[46,3],[47,2],[48,1]]) {
    const r=late(bar,0,outro,{reduced:true});
    assert.equal(r.polygons.length,count);
  }
  assert.deepEqual(late(48,0,outro),late(48,15,outro));
  assert.ok(caption(late(48,0,outro)).includes('END OF TRANSMISSION / F5'));
});

test('late carrier finite clipped calm shapes, deterministic and low/reduced across four sizes',()=>{
  for(const [W,H] of [[234,300],[320,418],[390,664],[430,900]]) {
    for(const [bar,step,scene] of [[29,0,paper],[33,6,paper],[36,14,paper],[37,0,final],[39,0,final],[41,0,final],[43,6,final],[44,12,final],[45,0,outro],[46,6,outro],[47,3,outro],[48,0,outro]]) {
      const opts={W,H,calm:.42}, full=late(bar,step,scene,opts), low=late(bar,step,scene,{...opts,low:true}), reduced=late(bar,step,scene,{...opts,reduced:true});
      assert.deepEqual(full,late(bar,step,scene,opts)); assert.deepEqual(low,reduced);
      assert.equal(full.glitch,0); assert.ok(full.ops.every(o=>o[0]!=='rotate'));
      for(const p of full.polygons) {
        assert.ok(p.alpha<=.62*.42+1e-9);
        assert.ok(p.path.every(([x,y])=>x>=full.rect.l&&x<=full.rect.r&&y>=full.rect.t&&y<=full.rect.b));
      }
    }
  }
});

const intro = section('intro',1,8), build = section('build',9,16);
test('intro acquires actual piano onsets, then reveals a wider carrier at B5',()=>{
  const start=late(1,0,intro,{reduced:true}), third=late(1,6,intro,{reduced:true});
  assert.equal(upper(start).length,1);
  assert.equal(upper(third).length,3);
  assert.equal(upper(late(4,15,intro)).length,notes(1).length);
  assert.equal(upper(late(5,0,intro)).length,notes(5).length);
  assert.ok(caption(late(5,0,intro)).includes('CARRIER / ACQUIRED'));
  assert.deepEqual(late(9,0,intro),late(9,1,intro));
});
test('build registers four plates on the actual snare roll, and holds every draw input from B16.14',()=>{
  const a=upper(late(13,0,build)), b=upper(late(16,14,build));
  const ns=notes(13), idx=[13,14,15,16].map(bar=>ns.findIndex(n=>n.pos===stepOf(bar)));
  const base=(p)=>p.path[0][1]+(p.alpha===.62?2:1);
  assert.ok(base(a[idx[0]])!==base(a[idx[3]]));
  for(const j of idx) assert.equal(base(b[j]),base(b[idx[0]]));
  const rolls=buildScore().drums.snare.filter(n=>n.roll&&n.pos>=stepOf(15)&&n.pos<stepOf(16,14));
  assert.equal(rolls.length,24);
  assert.ok(caption(late(15,0,build)).includes('REGISTER / 1/24'));
  assert.ok(caption(late(16,13.5,build)).includes('REGISTER / 24/24'));
  for(const options of [{},{low:true},{reduced:true}]){
    const hold=late(16,14,build,options);
    assert.ok(caption(hold).includes('16.14 / HOLD'));
    assert.deepEqual(hold,late(16,15,build,options));
    assert.deepEqual(hold,late(17,0,build,options));
    assert.deepEqual(hold,late(17,1,build,options));
  }
});
test('four actual pickup onsets have duration widths and pitch-ordered heights',()=>{
  const ns=notes(13), plate=upper(late(16,13,build,{reduced:true})), rect=late(16,13,build).rect;
  const picks=[10,11,12,13].map(step=>ns.findIndex(n=>n.pos===stepOf(16,step)));
  const hs=picks.map(i=>plate[i].path[0][1]-plate[i].path[2][1]);
  assert.ok(hs.every((h,i)=>i===0||h>hs[i-1]));
  for(const i of picks){
    const w=rect.w*.76*ns[i].len/64;
    assert.ok(Math.abs(plate[i].path[1][0]-plate[i].path[0][0]-(w-Math.min(1.5,w*.22)))<1e-7);
  }
});
test('intro and build stay clipped, finite, calm and deterministic across four fields and modes',()=>{
  for(const [W,H] of [[234,300],[320,418],[390,664],[430,900]])for(const [bar,step,scene] of [[1,0,intro],[3,6,intro],[5,0,intro],[7,6,intro],[8,12,intro],[9,0,build],[12,8,build],[13,0,build],[14,4,build],[15,12,build],[16,13,build],[16,14,build]]){
    const o={W,H,calm:.42}, full=late(bar,step,scene,o), low=late(bar,step,scene,{...o,low:true}), reduced=late(bar,step,scene,{...o,reduced:true});
    assert.deepEqual(full,late(bar,step,scene,o)); assert.deepEqual(low,reduced);
    assert.equal(full.glitch,0); assert.ok(full.ops.every(x=>x[0]!=='rotate'));
    for(const p of full.polygons){
      assert.ok(p.alpha<=.62*.42+1e-9);
      assert.ok(p.path.every(([x,y])=>x>=full.rect.l&&x<=full.rect.r&&y>=full.rect.t&&y<=full.rect.b));
    }
  }
});
