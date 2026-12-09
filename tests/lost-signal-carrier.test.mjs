import test from 'node:test';
import assert from 'node:assert/strict';
import { TempoMap } from '../src/engine/tempo-map.js';
import { presentation } from '../src/tracks/lost-signal/presentation.js';
import { BPM, MELODY, stepOf } from '../src/tracks/lost-signal/score.js';

const tempo = new TempoMap({ bpm: BPM });
const at = (bar, step = 0) => tempo.posToSec(bar, step);
const sec = { id: 'drop', from: 17, to: 28, start: at(17), end: at(29) };
class MockPath2D {
  moveTo(...v) { assert.ok(v.every(Number.isFinite)); }
  lineTo(...v) { assert.ok(v.every(Number.isFinite)); }
  ellipse(...v) { assert.ok(v.every(Number.isFinite)); }
  closePath() {}
}
function sample(t, { low = false, reduced = false, calm = 1, W = 390, H = 664 } = {}) {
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
  const st = { W,H,cx:W/2,cy:H/2,calm,motion:!reduced,rich:!low&&!reduced,low,spb:tempo.spb(0),scheme:{fg:'#FFFFFF',bg:'#09090B'},band:{},glitch:0 };
  const prev = globalThis.Path2D;
  globalThis.Path2D = MockPath2D;
  try { presentation.draw(ctx,rect,t,{track:{tempo,clearAt:at(48),chart:[]}},tempo.describe(t),null,[],st,sec); }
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
