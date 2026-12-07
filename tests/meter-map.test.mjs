// E1 METER MAP (docs/ENGINE_EXTENSIONS.md): time-signature changes in the tempo map, the chart
// compiler, the validator, the metronome, the HUD and the preview — and proof that the 4/4 tracks
// compile and play exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { TempoMap } from '../src/engine/tempo-map.js';
import { compileChart } from '../src/chart/schema.js';
import { checkSync } from '../src/chart/validate.js';
import { metronomeClicks } from '../src/app/audio.js';
import { previewWindow } from '../src/app/library-model.js';
import { meterLabel } from '../src/render/poster-hud.js';
import { perform } from '../src/engine/autopilot.js';
import { arenaRect } from '../src/chart/geometry.js';
import { TRACKS } from '../src/tracks/registry.js';

// ZERO DIVISION's DIVISION section: bars 49–64 alternate 7/8 and 5/8, back to 4/4 at bar 65.
const DIVISION = [...Array.from({ length: 16 }, (_, i) => ({ bar: 49 + i, beats: i % 2 ? 2.5 : 3.5 })), { bar: 65, beats: 4 }];
const zd = new TempoMap({ bpm: 180, meters: DIVISION });
const plain = new TempoMap({ bpm: 180 });

test('without meters every conversion is the original 4/4 arithmetic', () => {
  for (let bar = -1; bar <= 70; bar++) for (const step of [0, 1, 4.5, 8, 12.5, 15, 15.75]) {
    const beat = (bar - 1) * 4 + step / 4;
    assert.equal(plain.posToBeat(bar, step), beat);
    assert.equal(plain.posToStep(bar, step), (bar - 1) * 16 + step);
    const back = plain.beatToPos(beat), oldBar = Math.floor(beat / 4) + 1;
    assert.deepEqual(back, { bar: oldBar, step: (beat - (oldBar - 1) * 4) * 4 });
  }
  for (let sec = -1; sec < 30; sec += 0.0371) {
    const b = plain.secToBeat(sec), bar = Math.floor(b / 4) + 1, inBar = b - (bar - 1) * 4;
    assert.deepEqual(plain.describe(sec), { bar, beat: Math.floor(inBar) + 1, step: Math.floor(inBar * 4), phase: inBar - Math.floor(inBar), beatFloat: b, beats: 4 });
  }
  assert.equal(plain.hasMeters, false);
  assert.equal(plain.totalBeats(64), 256);
});

test('7/8 + 5/8: bar starts, lengths and the song total (96 bars = 368 beats = 122.67 s)', () => {
  assert.equal(zd.barStartBeat(49), 192);
  assert.equal(zd.barStartBeat(50), 195.5);
  assert.equal(zd.barStartBeat(51), 198);
  assert.equal(zd.barStartBeat(65), 240);
  assert.equal(zd.beatsInBar(48), 4);
  assert.equal(zd.beatsInBar(49), 3.5);
  assert.equal(zd.beatsInBar(64), 2.5);
  assert.equal(zd.stepsInBar(49), 14);
  assert.equal(zd.stepsInBar(50), 10);
  assert.equal(zd.totalBeats(96), 368);
  assert.ok(Math.abs(zd.beatToSec(zd.totalBeats(96)) - 122.667) < 1e-3);
  assert.equal(zd.hasMeters, true);
});

test('beatToPos inverts posToBeat on every 16th of every bar, across each meter change', () => {
  for (let bar = 1; bar <= 96; bar++) for (let step = 0; step < zd.stepsInBar(bar); step += 0.5) {
    const beat = zd.posToBeat(bar, step), back = zd.beatToPos(beat);
    assert.equal(back.bar, bar, `bar ${bar} step ${step}`);
    assert.ok(Math.abs(back.step - step) < 1e-9, `bar ${bar} step ${step} → ${back.step}`);
  }
});

test('describe (HUD) reports the bar, beat and bar length in odd meters', () => {
  const at = (bar, step) => zd.describe(zd.posToSec(bar, step) + 1e-6);
  assert.deepEqual([at(49, 0).bar, at(49, 0).beat, at(49, 0).beats], [49, 1, 3.5]);
  assert.deepEqual([at(49, 12).bar, at(49, 12).beat], [49, 4]);   // the half beat at the end of 7/8
  assert.deepEqual([at(50, 0).bar, at(50, 0).beats], [50, 2.5]);
  assert.deepEqual([at(50, 8).beat], [3]);
  assert.deepEqual([at(65, 0).bar, at(65, 0).beats], [65, 4]);
  assert.equal(meterLabel(3.5), '7/8');
  assert.equal(meterLabel(2.5), '5/8');
  assert.equal(meterLabel(4), '4/4');
});

test('compileChart checks the step range against the bar length and stores the absolute pos', () => {
  assert.throws(() => compileChart([{ type: 'laser', at: [49, 14], x: 0.5, y: 0.5 }], zd), /bad position/);
  assert.throws(() => compileChart([{ type: 'laser', at: [50, 10], x: 0.5, y: 0.5 }], zd), /bad position/);
  const [a, b] = compileChart([
    { type: 'laser', at: [49, 13.5], x: 0.5, y: 0.5 },
    { type: 'laser', at: [66, 4], x: 0.5, y: 0.5 },
  ], zd);
  assert.equal(a.pos, 192 * 4 + 13.5);
  assert.equal(a.beat, 192 + 13.5 / 4);
  assert.equal(b.pos, 244 * 4 + 4);
  assert.equal(b.tHit, zd.posToSec(66, 4));
});

test('echo copies land on beatToPos across a 7/8 → 5/8 boundary', () => {
  const echoes = compileChart([{ type: 'block', at: [49, 8], x: 0.5, y: 0.5, warn: 1, dur: 0.5, echo: { count: 3, beats: 1 } }], zd);
  assert.deepEqual(echoes.map(e => e.at), [[49, 8], [49, 12], [50, 2], [50, 6]]);
  for (const e of echoes) assert.equal(e.beat, zd.posToBeat(...e.at));
  assert.ok(echoes.slice(1).every(e => e.echoOriginPos === echoes[0].pos));
});

test('checkSync matches cues to the score by absolute step in odd meters', () => {
  const kick = zd.posToStep(50, 4); // 5/8 bar, second 8th-note pulse
  const score = { drums: { kick: [{ pos: kick }], snare: [], clap: [], tom: [] }, arp: [], melody: [], fx: { impacts: [], stutters: [] }, lastNote: {} };
  const ok = compileChart([{ type: 'laser', at: [50, 4], x: 0.5, y: 0.5, cue: 'kick' }], zd);
  const off = compileChart([{ type: 'laser', at: [50, 6], x: 0.5, y: 0.5, cue: 'kick' }], zd);
  assert.deepEqual(checkSync(ok, score), []);
  assert.equal(checkSync(off, score).length, 1);
});

test('metronome: one click per beat, the accent exactly on every bar start (4/4 unchanged)', () => {
  const four = metronomeClicks(plain, 8);
  assert.equal(four.length, 32);
  assert.deepEqual(four.filter(c => c.down).map(c => c.beat), [0, 4, 8, 12, 16, 20, 24, 28]);
  const odd = metronomeClicks(zd, 96), downs = odd.filter(c => c.down).map(c => c.beat);
  assert.equal(downs.length, 96);
  for (let bar = 1; bar <= 96; bar++) assert.equal(downs[bar - 1], zd.barStartBeat(bar));
  // 7/8 = 4 clicks (0, 1, 2, 3), the next downbeat half a beat after the last click
  assert.deepEqual(odd.filter(c => c.beat >= 192 && c.beat < 198).map(c => c.beat), [192, 193, 194, 195, 195.5, 196.5, 197.5]);
});

test('preview window measures bars by the meter at the sample point', () => {
  const at = zd.posToSec(17);
  assert.deepEqual(previewWindow({ tempo: zd, sample: { at, duration: 12 } }).bars, 9);
  const odd = previewWindow({ tempo: zd, sample: { at: zd.posToSec(49), duration: 12 } });
  assert.ok(Math.abs(odd.barSec - 3.5 / 3) < 1e-9);
});

test('meter entries must be whole steps, positive and unique', () => {
  assert.throws(() => new TempoMap({ bpm: 120, meters: [{ bar: 3, beats: 3.3 }] }));
  assert.throws(() => new TempoMap({ bpm: 120, meters: [{ bar: 3, beats: 0 }] }));
  assert.throws(() => new TempoMap({ bpm: 120, meters: [{ bar: 3, beats: 3.5 }, { bar: 3, beats: 2.5 }] }));
  assert.throws(() => new TempoMap({ bpm: 120, meters: [{ bar: 2.5, beats: 3 }] }));
});

// ---- regression: the 4/4 tracks compile and play bit-for-bit as before E1/E2 ---------------------
// Fingerprints taken on main b906ca6 (before E1/E2) with the same fields. If a chart of TRACK 01–03
// is ever changed on purpose, this table changes in that PR together with its rhythm-data key.
const BEFORE = {
  'lost-signal/normal': ['b81cee3f376a611b', '059e7b083ebd939b'],
  'lost-signal/hard': ['752c713d3e1c3ac2', '43cdd73f617f49d3'],
  'lost-signal/expert': ['67c62238d6ed491c', '85ae06f34026c5bc'],
  'synaptic-error/normal': ['fac2de3c0c737a38', '456bdcf2dcfbe0e3'],
  'synaptic-error/hard': ['4a82680be8732561', 'c3911ec6f0254c26'],
  'synaptic-error/expert': ['a2388fb156f43105', '8446c4f842bc17b2'],
  'afterlight/normal': ['877102f7efbde0ba', '18d49f0478acb39a'],
  'afterlight/hard': ['000ea253a02e6a84', '9da93b095e4ab596'],
  'afterlight/expert': ['c8bc07f9a7da2d8e', '095f29a32d1ae1b1'],
};
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
const chartPrint = d => hash(d.chart.map(e => ({ id: e.id, at: e.at, beat: e.beat, tHit: e.tHit, tWarn: e.tWarn, tEnd: e.tEnd, x: e.x, y: e.y, type: e.type, echoOriginPos: e.echoOriginPos })));
const notePrint = d => hash(d.rhythm.map(n => ({ id: n.id, at: n.at, warnAt: n.warnAt, endAt: n.endAt, x: n.x, y: n.y })));

test('TRACK 01–03: compiled charts and note times are bit-identical to the pre-E1 engine', async () => {
  const seen = [];
  for (const entry of TRACKS.slice(0, 3)) {
    const track = await entry.load();
    assert.equal(track.tempo.hasMeters, false, `${track.id} is 4/4`);
    for (const d of track.difficulties) {
      const key = `${track.id}/${d.id}`;
      for (const e of d.chart) assert.equal(e.pos ?? (e.at[0] - 1) * 16 + e.at[1], (e.at[0] - 1) * 16 + e.at[1], `${key} #${e.id}`);
      if (!BEFORE[key]) continue;
      assert.deepEqual([chartPrint(d), notePrint(d)], BEFORE[key], key);
      seen.push(key);
    }
  }
  assert.equal(seen.length, Object.keys(BEFORE).length);
});

test('TRACK 01–03: the reference player still no-hits every difficulty with all PERFECT', async () => {
  for (const entry of TRACKS.slice(0, 3)) {
    const track = await entry.load();
    for (const d of track.difficulties) {
      const r = perform({ ...track, chart: d.chart, rhythm: d.rhythm }, arenaRect(390, 600)).result;
      assert.equal(r.cleared, true, `${track.id}/${d.id}`);
      assert.equal(r.hits, 0, `${track.id}/${d.id}`);
      assert.equal(r.counts.PERFECT, d.rhythm.length, `${track.id}/${d.id}`);
      assert.equal(r.score, 1e6, `${track.id}/${d.id}`);
    }
  }
});
