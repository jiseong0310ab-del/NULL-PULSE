import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK } from '../src/tracks/lost-signal/track.js';
import { makeFixture, fitWorld, toWorld, WORLD, WORLD_RECT, MISS_GRACE } from '../lab/fixture.js';
import { WINDOW } from '../src/engine/pulse-sync.js';

test('E01 uses source music and identical authored note times and hazard timeline', () => {
  for (const [id,count,excluded] of [['normal',26,1],['hard',35,0]]) {
    const f = makeFixture(id), source = TRACK.difficulties.find(d=>d.id===id);
    assert.equal(f.notes.length,count);
    assert.equal(f.excluded.length,excluded);
    assert.equal(f.song.audio,TRACK.audio);
    assert.equal(f.song.tempo,TRACK.tempo);
    assert.equal(f.song.chart,source.chart);
    assert.equal(f.song.rhythm,f.notes);
    assert.ok(Math.abs(f.end-48*60/130)<1e-9);
    assert.ok(f.countIn<0);
    for (const n of f.notes) {
      const original = source.rhythm.find(o=>o.id===n.id);
      assert.equal(n.type,'node');
      assert.equal(n.at,original.at);
      assert.equal(n.warnAt,original.warnAt);
      assert.equal(n.x,original.x); assert.equal(n.y,original.y);
      assert.equal(n.sourceType,original.type);
      assert.ok(n.at+WINDOW+MISS_GRACE<f.end);
      assert.equal(n.next,undefined);
      assert.ok(Object.isFrozen(n));
    }
    assert.ok(Object.isFrozen(f.notes));
    assert.ok(f.provenance.audioHash);
    assert.ok(f.provenance.bakedChartKey);
  }
  assert.equal(makeFixture('normal').excluded[0].type,'phase');
  assert.throws(()=>makeFixture('expert'),/Unsupported/);
});
test('fixture creation is deterministic and never rewrites source notes', () => {
  const before=JSON.stringify(TRACK.difficulties.map(d=>d.rhythm));
  const a=makeFixture(), b=makeFixture();
  assert.deepEqual(a.notes,b.notes);
  assert.equal(JSON.stringify(TRACK.difficulties.map(d=>d.rhythm)),before);
});
test('fixed world is isotropic, letterboxed and round-trips across viewports', () => {
  for (const [w,h] of [[320,418],[390,844],[669,1180],[1280,720],[390,664]]) {
    const f=fitWorld(w,h);
    assert.ok(Math.abs(f.width/WORLD.width-f.height/WORLD.height)<1e-12);
    assert.ok(f.width<=w+1e-9 && f.height<=h+1e-9);
    const x=WORLD_RECT.l+WORLD_RECT.w*.27,y=WORLD_RECT.t+WORLD_RECT.h*.83;
    const p=toWorld(f.left+x*f.scale,f.top+y*f.scale,f);
    assert.ok(Math.abs(p.x-x)<1e-9 && Math.abs(p.y-y)<1e-9);
    assert.equal(toWorld(f.left-1,f.top,f),null);
    assert.equal(toWorld(NaN,0,f),null);
  }
  assert.throws(()=>fitWorld(0,100),/Invalid/);
});
