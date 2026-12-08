// E8 EXTERNAL AUDIO (docs/ENGINE_EXTENSIONS.md §E8): a recording this project did not compose.
//   · AnchorTempoMap — beat ↔ second through measured beat anchors (drifting / uneven beats)
//   · applyPlaybackGain — loudness correction after decoding, so a signed file ships byte-identical
//   · the production gate accepts analysis.js (detected events) in place of score.js
//   · TRACK 05's adapter only re-shapes what the analysis detected
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { AnchorTempoMap } from '../src/engine/anchor-tempo-map.js';
import { TempoMap } from '../src/engine/tempo-map.js';
import { applyPlaybackGain, decodeTrackAudio } from '../src/engine/audio-loader.js';
import { compileChart } from '../src/chart/schema.js';
import { gateTrack } from '../tools/track-gate.mjs';
import { MANIFESTS } from '../src/tracks/registry.js';
import { beatsOf } from '../src/tracks/manifest-schema.js';
import * as FM from '../src/tracks/false-memory/analysis.js';
import { AUDIO_META } from '../src/tracks/false-memory/audio-meta.js';

const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} vs ${b} (±${eps})`);

test('AnchorTempoMap: evenly spaced anchors reproduce the constant TempoMap (meters included)', () => {
  const bpm = 136, spb = 60 / bpm, meters = [{ bar: 36, beats: 2 }, { bar: 37, beats: 4 }];
  const anchors = Array.from({ length: 319 }, (_, k) => k * spb);
  const a = new AnchorTempoMap({ anchors, meters }), c = new TempoMap({ bpm, meters });
  close(a.bpm, bpm, 1e-9);
  assert.equal(a.lastBeat, 318);
  for (let beat = -3; beat <= 322; beat += 0.37) {
    close(a.beatToSec(beat), c.beatToSec(beat), 1e-9, `beat ${beat}`);
    close(a.secToBeat(c.beatToSec(beat)), beat, 1e-9, `sec of beat ${beat}`);
  }
  for (const [bar, step] of [[1, 0], [35, 12], [36, 0], [36, 7], [37, 0], [80, 15]]) {
    assert.equal(a.posToStep(bar, step), c.posToStep(bar, step));
    close(a.posToSec(bar, step), c.posToSec(bar, step), 1e-9);
  }
  assert.equal(a.totalBeats(80), 318);
});

test('AnchorTempoMap: a drifting performance is followed exactly at the anchors, linearly between', () => {
  // a rubato line: 120 → 100 BPM over 16 beats, with one late beat (beat 9 is 30 ms behind)
  const anchors = [0];
  for (let k = 1; k <= 16; k++) anchors.push(anchors[k - 1] + 60 / (120 - 20 * (k - 1) / 15));
  anchors[9] += 0.03;
  const m = new AnchorTempoMap({ anchors });
  for (let k = 0; k <= 16; k++) { close(m.beatToSec(k), anchors[k], 1e-12); close(m.secToBeat(anchors[k]), k, 1e-9); }
  close(m.beatToSec(8.5), (anchors[8] + anchors[9]) / 2, 1e-12);
  for (let s = -0.5; s < anchors[16] + 2; s += 0.0137) close(m.beatToSec(m.secToBeat(s)), s, 1e-9, 'round trip');
  close(m.beatToSec(-1), -anchors[1], 1e-12, 'before beat 0 the first interval continues (count-in)');
  close(m.beatToSec(18), anchors[16] + 2 * (anchors[16] - anchors[15]), 1e-12, 'after the last anchor the last interval continues');
  close(m.spb(8), anchors[9] - anchors[8], 1e-12);
  // the chart compiler puts each hit on the measured second, not on a nominal-BPM grid
  const chart = compileChart([{ at: [3, 4], type: 'laser', cue: 'kick', x: 0.5, y: 0.5, warn: 2, dur: 0.5 }], m);
  close(chart[0].tHit, anchors[9], 1e-12);
  close(chart[0].tWarn, anchors[7], 1e-12);
});

test('AnchorTempoMap rejects anchors that cannot be a clock', () => {
  assert.throws(() => new AnchorTempoMap({ anchors: [0] }), /two/);
  assert.throws(() => new AnchorTempoMap({ anchors: [0.1, 0.5] }), /anchors\[0\]/);
  assert.throws(() => new AnchorTempoMap({ anchors: [0, 0.5, 0.5] }), /increase/);
  assert.throws(() => new AnchorTempoMap({ anchors: [0, 0.5, 0.4] }), /increase/);
});

function fakeBuffer(channels) {
  const data = channels.map(c => Float32Array.from(c));
  return { numberOfChannels: data.length, sampleRate: 44100, length: data[0].length, getChannelData: i => data[i] };
}

test('applyPlaybackGain scales every channel once; 0 / absent leaves a composed track untouched', () => {
  const b = fakeBuffer([[0.5, -1, 0.25], [1, 0, -0.5]]);
  const k = applyPlaybackGain(b, -6);
  close(k, 10 ** (-6 / 20), 1e-12);
  close(b.getChannelData(0)[1], -k, 1e-7);
  close(b.getChannelData(1)[0], k, 1e-7);
  const u = fakeBuffer([[0.5, -1]]);
  assert.equal(applyPlaybackGain(u, 0), 1);
  assert.equal(applyPlaybackGain(u, undefined), 1);
  assert.deepEqual([...u.getChannelData(0)], [0.5, -1]);
});

test('decodeTrackAudio applies the playback gain before measuring the decoder offset', async () => {
  const sr = 44100, n = sr; // 1 s: silence, then a tone from 0.2 s
  const tone = Array.from({ length: n }, (_, i) => (i >= 0.2 * sr ? 0.9 * Math.sin(i * 0.05) : 0));
  const ctx = { decodeAudioData: () => Promise.resolve({ ...fakeBuffer([tone, tone]), sampleRate: sr }) };
  const plain = await decodeTrackAudio(ctx, new ArrayBuffer(8), { syncOnsetSec: 0.2 });
  const gained = await decodeTrackAudio(ctx, new ArrayBuffer(8), { syncOnsetSec: 0.2, playbackGainDb: -1.5 });
  close(plain.buffer.getChannelData(0)[sr / 2], tone[sr / 2], 1e-7, 'no gain field: samples untouched');
  close(gained.buffer.getChannelData(0)[sr / 2], tone[sr / 2] * 10 ** (-1.5 / 20), 1e-6);
  assert.ok(!gained.suspicious && Math.abs(gained.decoderOffsetSec) < 0.01, JSON.stringify({ ...gained, buffer: null }));
});

test('gate: an external recording passes P0 through its analysis adapter; a wrong nominal BPM does not', async () => {
  const m = MANIFESTS.find(x => x.id === 'false-memory');
  assert.equal(m.source, 'external');
  const r = await gateTrack(m);
  assert.deepEqual(r.stages.P0, [], JSON.stringify(r.stages));
  const wrong = await gateTrack({ ...m, bpm: 138, lengthSec: +(beatsOf(m) * 60 / 138).toFixed(1) });
  assert.equal(wrong.reached, 'P0');
  assert.ok(wrong.stages.P0.some(p => /nominal 138/.test(p)), wrong.stages.P0.join('\n'));
});

test('TRACK 05 audio: shipped byte-identical, hash and length as analysed; licence stays unverified', () => {
  const buf = readFileSync(new URL(`../${AUDIO_META.file}`, import.meta.url));
  assert.equal(buf.length, AUDIO_META.mp3Bytes);
  const sha = createHash('sha256').update(buf).digest('hex');
  assert.equal(sha.slice(0, 16), AUDIO_META.mp3Sha256_16);
  const meta = JSON.parse(readFileSync(new URL('../src/tracks/false-memory/analysis/audio-metadata.json', import.meta.url)));
  assert.equal(meta.sha256, sha, 'the analysis was run on this exact file');
  assert.equal(FM.ANALYSIS.audio, AUDIO_META.mp3Sha256_16, 'analysis-data was generated from this file');
  assert.equal(AUDIO_META.source, 'external');
  assert.match(AUDIO_META.provenance.license, /^UNVERIFIED/);
  assert.equal(MANIFESTS.find(x => x.id === 'false-memory').license, 'unverified');
  assert.ok(AUDIO_META.playbackGainDb < 0 && AUDIO_META.playbackGainDb >= -3, 'loudness correction stays minimal');
  assert.ok(AUDIO_META.loudness.playbackTruePeakDb < 0, 'no true-peak overs after the playback gain');
});

test('TRACK 05 tempo: measured anchors, nominal 136, a 2/4 pickup bar, 80 bars = 318 beats = songSec', () => {
  const spb = 60 / FM.TEMPO.bpm, a = FM.ANALYSIS.tempo.anchors;
  close(FM.TEMPO.bpm, 136, 0.01);
  assert.equal(FM.BPM, 136);
  assert.deepEqual(FM.METERS.map(x => [x.bar, x.beats]), [[36, 2], [37, 4]]);
  assert.equal(FM.BEATS, 318);
  assert.equal(a.length - 1, 318);
  close(FM.TEMPO.beatToSec(318), AUDIO_META.songSec, 1e-6);
  let worst = 0;
  for (let k = 0; k < a.length; k++) worst = Math.max(worst, Math.abs(a[k] - k * spb));
  assert.ok(worst < 0.002, `anchors stay on one line (constant model): worst ${worst * 1000} ms`);
  assert.equal(FM.TEMPO.barStartBeat(37), 142, 'the drop lands on beat 142');
  assert.equal(FM.barOf(FM.stepOf(36, 4)), 36);
  assert.equal(FM.barSteps(36), 8);
});

test('TRACK 05 adapter: every score event is a detected event on the grid — nothing composed', () => {
  const s = FM.buildScore(), A = FM.ANALYSIS;
  const sections = FM.SECTIONS;
  assert.equal(sections[0].from, 1);
  assert.equal(sections.at(-1).to, 80);
  for (let i = 1; i < sections.length; i++) assert.equal(sections[i].from, sections[i - 1].to + 1);
  assert.equal(s.meta.source, 'external');
  assert.deepEqual([s.drums.clap, s.drums.tom, s.fx.stutters], [[], [], []], 'not detected → empty, never invented');
  const detected = (list, pick = r => r[0]) => new Set(list.map(r => Math.round(pick(r) * 4)));
  for (const kind of ['kick', 'snare', 'hat']) {
    const src = detected(A[kind].filter(r => r[2]));
    assert.ok(s.drums[kind].length > 20, kind);
    for (const h of s.drums[kind]) { assert.ok(src.has(h.pos), `${kind} @${h.pos}`); assert.ok(Number.isInteger(h.pos)); }
  }
  const voc = detected(A.vocal, r => r[1]);
  for (const n of s.melody) assert.ok(voc.has(n.pos), `melody @${n.pos} is a detected vocal onset`);
  const lead = detected(A.lead, r => r[1]);
  for (const n of s.arp) assert.ok(lead.has(n.pos), `arp @${n.pos}`);
  assert.equal(s.vocal.length, A.vocal.length, 'every detected vocal note is kept with its real onset');
  const kicks = new Set(s.drums.kick.map(h => h.pos));
  for (const imp of s.fx.impacts) assert.ok(kicks.has(imp.pos), `impact @bar ${imp.bar} sits on a detected kick`);
  assert.deepEqual(s.fx.impacts.map(i => i.section), ['room', 'latent', 'exposure', 'false-memory']);
  assert.equal(s.lastNote.pos, Math.round(310.5 * 4), 'the last keys attack: bar 79, beat 310.5');
  assert.ok(s.arp.some(n => n.pos === s.lastNote.pos));
  // no vocal melody in the instrumental drop (EXPOSURE 37–52): the stem bleed was filtered out
  const drop = [FM.stepOf(37), FM.stepOf(53)];
  assert.equal(s.melody.filter(n => n.pos >= drop[0] && n.pos < drop[1]).length, 0);
});
