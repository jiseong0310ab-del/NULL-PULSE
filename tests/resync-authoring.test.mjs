import test from 'node:test';
import assert from 'node:assert/strict';
import {trackById} from '../src/tracks/registry.js';
import {compileAuthoredRhythm} from '../src/chart/resync-authoring.js';
import {inspectChart,rangeFor} from '../tools/chart/report.mjs';
import {extractEvents} from '../tools/chart/events.mjs';
import {lostSignalV2} from '../src/tracks/lost-signal/resync.js';
test('authored units compile on irregular meters without modifying input',async()=>{
 const track=await trackById('zero-division').load(),beat=track.tempo.posToBeat(50,2);
 const src=[{id:'a',type:'pulse',beat,warnBeats:1,x:.5,y:.5}];
 const notes=compileAuthoredRhythm(track,src);
 assert.equal(notes[0].at,track.tempo.posToSec(50,2));assert.equal(src[0].at,undefined);
 assert.throws(()=>compileAuthoredRhythm(track,[{...src[0],beat:-1}]),/Invalid authored/);
 assert.throws(()=>compileAuthoredRhythm(track,[{...src[0],warnBeats:0}]),/Invalid authored/);
});
test('inspect respects range, emits evidence and preserves original data',async()=>{
 const track=await trackById('lost-signal').load(),d=lostSignalV2(track.difficulties[0]),before=JSON.stringify(d);
 const report=inspectChart(track,d,[1,8]);
 assert.ok(report.count>0);assert.ok(report.notes.every(n=>n.at<track.tempo.posToSec(9)));
 assert.equal(JSON.stringify(d),before);assert.throws(()=>rangeFor(track,[0,1]),/Invalid bars/);
});
test('score events use authored grid and external detection remains labeled',async()=>{
 const track=await trackById('zero-division').load(),{buildScore}=await import('../src/tracks/zero-division/score.js');
 const a=extractEvents(track,buildScore(),[49,50],['drums.kick']);
 assert.ok(a.events.length>0);assert.ok(a.events.every(e=>e.part==='drums.kick'&&e.gridAt===track.tempo.beatToSec(e.beat)&&e.bar>=49&&e.bar<=50));
 const fm=await trackById('false-memory').load(),f=await import('../src/tracks/false-memory/analysis.js');
 const b=extractEvents(fm,f.buildScore(),[1,80],['vocal']);
 assert.equal(b.source,'analysis-derived');assert.ok(b.events.length>0);assert.ok(b.events.every(e=>e.role==='detected'&&Number.isFinite(e.detectedAt)));
});
