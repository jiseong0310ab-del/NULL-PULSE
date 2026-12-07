#!/usr/bin/env node
// TRACK 02 — SYNAPTIC ERROR offline render: score → stereo master → WAV → MP3 + audio-meta.js
//
//   node tools/render-track.mjs synaptic-error [--no-mp3] [--stems]
//
// Same signal chain philosophy as TRACK 01 (calibrated buses, deterministic sidechain from the
// kick list, FDN hall + ping-pong delay, look-ahead limiter), with drum & bass voices from
// tools/dsp/dnb.mjs: reese bass, break kick/snare, ride, and a tape stop in the outro.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SR, Stereo, lane, gainToDb, dbToGain } from './dsp/core.mjs';
import { eqStereo, automatedLowpass } from './dsp/filters.mjs';
import * as I from './dsp/instruments.mjs';
import * as DNB from './dsp/dnb.mjs';
import { fdnReverb, pingPong, duckCurve, applyGain, compressor, limiter, stutter, peakOf, rmsOf } from './dsp/effects.mjs';
import { writeTrackOutputs } from './dsp/output.mjs';
import { buildScore, SEC_PER_STEP as SPS, stepOf } from '../src/tracks/synaptic-error/score.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const ID = 'synaptic-error';

const LEAD_IN = 0.5;   // digital silence before bar 1 (sync anchor + codec priming room)
const TAIL = 4.0;
const score = buildScore();
const SONG = score.meta.bars * 16 * SPS;
const N = Math.ceil((LEAD_IN + SONG + TAIL) * SR);
const T = pos => LEAD_IN + pos * SPS;
const barOf = pos => Math.floor(pos / 16) + 1;
const CODA = stepOf(67);  // after the tape stop: rendered on separate buses so no tail leaks back in
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s]`, ...a);

const DROP = [T(stepOf(17)), T(stepOf(25))];
const BREAK = [T(stepOf(41)), T(stepOf(45))];
const DROP_A2 = [T(stepOf(25)), T(stepOf(33))]; // arps join the drop in its second half
const MIX = {
  kick:  { target: -15.5, ref: DROP },
  snare: { target: -18.0, ref: DROP },
  hats:  { target: -25.0, ref: DROP },
  sub:   { target: -20.0, ref: DROP },
  reese: { target: -22.0, ref: DROP },
  lead:  { target: -21.0, ref: DROP },
  piano: { target: -24.5, ref: BREAK },
  pad:   { target: -28.0, ref: DROP },
  arp:   { target: -26.0, ref: DROP_A2 },
  fx:    { target: null },
};
const names = ['piano', 'lead', 'pad', 'arp', 'sub', 'reese', 'kick', 'snare', 'hats', 'fx'];
const buses = Object.fromEntries(names.map(k => [k, new Stereo(N)]));
const coda = { piano: new Stereo(N), pad: new Stereo(N), fx: new Stereo(N) };
const into = (k, pos) => (pos >= CODA && coda[k]) ? coda[k] : buses[k];

// ---------------------------------------------------------------------------
log('piano', score.piano.length, 'notes');
score.piano.forEach((n, i) => I.piano(into('piano', n.pos), T(n.pos) + (n.rollMs || 0) / 1000, n.len * SPS, n.midi, n.vel, i + 1));

log('lead', score.lead.length);
for (const n of score.lead) {
  const b = barOf(n.pos), counter = n.voice === 'counter';
  I.superSaw(buses.lead, T(n.pos), n.len * SPS * 0.94, n.midi, n.vel, {
    cutoff: counter ? 2300 : b >= 49 ? 4300 : b >= 33 && b <= 40 ? 2600 : 3600, gain: counter ? 0.1 : 0.16, seed: counter ? 7 : 3,
  });
}

log('pad', score.pad.length);
for (const c of score.pad) {
  const b = barOf(c.pos);
  I.padChord(into('pad', c.pos), T(c.pos), c.len * SPS, c.notes, { attack: b <= 8 || (b >= 41 && b <= 48) || b >= 67 ? 1.0 : 0.35 });
}

log('arp', score.arp.length);
const arpCut = lane(score.automation.arpCutoff.map(([p, v]) => [T(p), v]));
score.arp.forEach((n, i) => I.pluck(buses.arp, T(n.pos), n.midi, n.vel, { base: arpCut(T(n.pos)) * (n.accent ? 1.25 : 1), p: i % 2 ? 0.3 : -0.3 }));

// Reese filter: build opens it, drops breathe over two bars, the halftime switch wobbles in the
// 3+3+2 rhythm of the motif (peaks on steps 0, 3, 6 of each half bar).
log('bass', score.bass.length);
const RC = score.automation.reeseCutoff;
const posAt = t => (t - LEAD_IN) / SPS;
const reeseCut = t => {
  const p = posAt(t), b = barOf(p), inBar = p - (b - 1) * 16;
  if (b <= 16) return 260 + 1100 * Math.max(0, Math.min(1, (p - stepOf(11)) / (stepOf(16, 12) - stepOf(11))));
  if (b >= 33 && b <= 40) {
    const [lo, hi] = RC.switch, h = inBar % 8;
    const since = h >= 6 ? h - 6 : h >= 3 ? h - 3 : h;
    return lo + (hi - lo) * Math.exp(-since / 1.1);
  }
  const [lo, hi] = RC.drop, u = ((p - stepOf(17)) / 32) % 1;
  return lo + (hi - lo) * (0.5 - 0.5 * Math.cos(2 * Math.PI * u)) * (b >= 49 ? 1.15 : 1);
};
for (const n of score.bass) {
  I.sub(buses.sub, T(n.pos), n.len * SPS, n.midi, n.vel);
  if (n.reese) DNB.reese(buses.reese, T(n.pos), n.len * SPS, n.midi, n.vel, { cutoffAt: reeseCut, drive: barOf(n.pos) >= 33 && barOf(n.pos) <= 40 ? 2.8 : 2.2 });
}

log('drums');
const D = score.drums;
for (const h of D.kick) DNB.breakKick(buses.kick, T(h.pos), h.vel);
for (const h of D.snare) DNB.breakSnare(buses.snare, T(h.pos), h.vel, { ghost: !!h.ghost, roll: !!h.roll });
for (const h of D.clap) I.clap(buses.snare, T(h.pos), h.vel, { gain: 0.24 });
for (const h of D.rim) I.rim(buses.snare, T(h.pos), h.vel);
for (const h of D.tom) I.tom(buses.snare, T(h.pos), h.vel, h.tone);
for (const h of D.hat) I.hat(buses.hats, T(h.pos), h.vel);
for (const h of D.open) I.hat(buses.hats, T(h.pos), h.vel, { open: true });
for (const h of D.ride) DNB.ride(buses.hats, T(h.pos), h.vel);
for (const h of D.crash) I.crash(buses.hats, T(h.pos), h.vel, { gain: 0.45 });
D.click.forEach((h, i) => I.signalClick(buses.fx, T(h.pos), h.vel, i % 2 ? 0.4 : -0.4));

log('fx');
const F = score.fx;
for (const r of F.risers) I.riser(buses.fx, T(r.from), T(r.to), { amount: r.amount ?? 1, saw: r.kind.includes('saw'), gain: 0.15 });
for (const r of F.reverse) I.crash(buses.fx, T(r.to) - r.len * SPS, r.soft ? 0.35 : 0.8, { reverse: true, len: r.len * SPS, gain: 0.3 });
for (const m of F.impacts) I.impact(buses.fx, T(m.pos), m.size, { gain: 0.5 });
const staticLane = lane(F.static.map(([p, v]) => [T(p), v]));
I.staticBed(buses.fx, staticLane, 0, T(stepOf(67)));
F.blips.forEach((b, i) => I.blip(buses.fx, T(b.pos), b.midi, b.vel, i % 2 ? 0.65 : -0.65, { gain: 0.9 }));
for (const p of F.glitchHits) I.glitchBurst(buses.fx, T(p), 0.8, { len: SPS * 0.9 });
I.glitchBurst(coda.fx, T(F.finalClick), 0.5, { len: 0.03, gain: 0.2 });

// ---------------------------------------------------------------------------
log('bus processing');
const pianoEq = [['hp', 60, 0.7], ['lowshelf', 240, 0.7, -4], ['peak', 3000, 0.9, 2], ['highshelf', 9000, 0.7, 0.5]];
const padCut = lane(score.automation.padCutoff.map(([p, v]) => [T(p), v]));
const padLvl = lane(score.automation.padLevel.map(([p, v]) => [T(p), v]));
for (const [piano, pad] of [[buses.piano, buses.pad], [coda.piano, coda.pad]]) {
  eqStereo(piano, pianoEq);
  automatedLowpass(pad, padCut, 0.9);
  eqStereo(pad, [['hp', 150, 0.7]]);
  for (let i = 0; i < N; i++) { const g = padLvl(i / SR); pad.L[i] *= g; pad.R[i] *= g; }
}
eqStereo(buses.arp, [['hp', 300, 0.7]]);
eqStereo(buses.lead, [['hp', 180, 0.7], ['peak', 3400, 1.0, 1]]);
eqStereo(buses.hats, [['hp', 420, 0.7]]);
eqStereo(buses.reese, [['hp', 90, 0.8], ['peak', 220, 1.0, -2], ['peak', 900, 1.2, 1.5]]);
eqStereo(buses.sub, [['hp', 28, 0.7], ['lp', 160, 0.7]]);
eqStereo(buses.snare, [['hp', 120, 0.7], ['peak', 220, 1.2, 1.5]]);

const gains = {};
for (const [k, m] of Object.entries(MIX)) {
  if (m.target == null) { gains[k] = 1; continue; }
  const r = rmsOf(buses[k], Math.round(m.ref[0] * SR), Math.round(m.ref[1] * SR));
  gains[k] = dbToGain(m.target) / Math.max(1e-9, r);
  buses[k].scale(gains[k]);
}
coda.piano.scale(gains.piano); coda.pad.scale(gains.pad);
log('calibration gains (dB):', Object.fromEntries(Object.entries(gains).map(([k, g]) => [k, +gainToDb(g).toFixed(1)])));

const kicks = score.sidechain.map(T);
applyGain(buses.sub, duckCurve(N, kicks, { depth: 0.75, release: 0.09 }));
applyGain(buses.reese, duckCurve(N, kicks, { depth: 0.65, release: 0.1 }));
applyGain(buses.pad, duckCurve(N, kicks, { depth: 0.55, release: 0.13 }));
applyGain(buses.arp, duckCurve(N, kicks, { depth: 0.3, release: 0.1 }));
applyGain(buses.lead, duckCurve(N, kicks, { depth: 0.22, release: 0.09 }));

// drums: glue, then the filtered break of the intro (bars 5–8 heard through a lowpass)
const drums = new Stereo(N);
for (const k of ['kick', 'snare', 'hats']) buses[k].mixInto(drums);
compressor(drums, { threshold: -13, ratio: 3, attack: 0.006, release: 0.07, makeup: 1 });
{ // the drop has to arrive: the filtered intro break and the build sit under it
  const lvl = lane([[T(stepOf(5)), 0.42], [T(stepOf(8, 15)), 0.5], [T(stepOf(9)), 0.58], [T(stepOf(13)), 0.68], [T(stepOf(15)), 0.8], [T(stepOf(16, 15)), 0.92], [T(stepOf(17)), 1]]);
  for (let i = Math.round(T(stepOf(5)) * SR); i < Math.round(T(stepOf(17)) * SR); i++) { const g = lvl(i / SR); drums.L[i] *= g; drums.R[i] *= g; }
}
{
  const lp = lane(score.automation.drumLowpass.map(([p, v]) => [T(p), v]));
  const a = Math.round(T(stepOf(5)) * SR), b = Math.round(T(stepOf(9)) * SR);
  const seg = new Stereo(b - a); seg.L.set(drums.L.subarray(a, b)); seg.R.set(drums.R.subarray(a, b));
  automatedLowpass(seg, lp, 0.9, a);
  drums.L.set(seg.L, a); drums.R.set(seg.R, a);
}

log('reverb / delay');
const hallIn = new Stereo(N);
buses.piano.mixInto(hallIn, 0.3); buses.pad.mixInto(hallIn, 0.28); buses.lead.mixInto(hallIn, 0.16);
buses.arp.mixInto(hallIn, 0.14); buses.fx.mixInto(hallIn, 0.3); buses.snare.mixInto(hallIn, 0.05);
const hall = fdnReverb(hallIn, { rt60: 3.0, size: 1.2, damp: 5600, predelay: 0.02, hp: 240 });
applyGain(hall, duckCurve(N, kicks, { depth: 0.35, release: 0.15 }));
const roomIn = new Stereo(N); buses.snare.mixInto(roomIn, 0.3);
const room = fdnReverb(roomIn, { rt60: 0.8, size: 0.5, damp: 7500, predelay: 0.006, hp: 380 });
const pianoDelaySend = lane([[0, 0.24], [T(stepOf(9)), 0.12], [T(stepOf(17)), 0.04], [T(stepOf(33)), 0.1], [T(stepOf(41)), 0.3], [T(stepOf(49)), 0.04], [T(stepOf(65)), 0.12]]);
const delayIn = new Stereo(N);
buses.arp.mixInto(delayIn, 0.26); buses.lead.mixInto(delayIn, 0.1);
for (let i = 0; i < N; i++) { const g = pianoDelaySend(i / SR); delayIn.L[i] += buses.piano.L[i] * g; delayIn.R[i] += buses.piano.R[i] * g; }
const delay = pingPong(delayIn, { time: SPS * 3, feedback: 0.34, lp: 3800, hp: 320 });

// ---------------------------------------------------------------------------
log('summing');
const music = new Stereo(N);
drums.mixInto(music);
for (const k of ['piano', 'lead', 'pad', 'arp', 'sub', 'reese', 'fx']) buses[k].mixInto(music);
hall.mixInto(music, 0.75); room.mixInto(music, 0.55); delay.mixInto(music, 0.65);

for (const s of F.stutters) stutter(music, T(s.from), T(s.to), s.slices.map(x => x * SPS), { crush: s.crush, pitchDrop: s.pitchDrop });
// the overload: everything slows to a halt across bar 66, silence, then the coda alone
DNB.tapeStop(music, T(F.tapeStop.from), T(F.tapeStop.to), T(F.tapeStop.silentUntil));
{
  const codaMix = new Stereo(N);
  coda.piano.mixInto(codaMix); coda.pad.mixInto(codaMix); coda.fx.mixInto(codaMix);
  const codaHallIn = new Stereo(N); coda.piano.mixInto(codaHallIn, 0.36); coda.pad.mixInto(codaHallIn, 0.3);
  const codaHall = fdnReverb(codaHallIn, { rt60: 3.6, size: 1.3, damp: 5000, predelay: 0.024, hp: 220 });
  codaHall.mixInto(codaMix, 0.8);
  // bars 67–68 are quieter than the drop, so the master stage is matched to the music bus below
  DNB.mixWindow(codaMix, music, T(CODA) - 0.01, N / SR);
}

log('master');
eqStereo(music, [['hp', 26, 0.7], ['peak', 320, 0.8, -1.2], ['highshelf', 9500, 0.7, 1.2]]);
compressor(music, { threshold: -14, ratio: 2, attack: 0.015, release: 0.18, knee: 8 });
const fadeA = Math.round((LEAD_IN + SONG + 1.4) * SR);
for (let i = fadeA; i < N; i++) { const g = Math.max(0, 1 - (i - fadeA) / (N - fadeA)) ** 2; music.L[i] *= g; music.R[i] *= g; }
for (let i = 0; i < Math.round(LEAD_IN * SR); i++) { music.L[i] = 0; music.R[i] = 0; }
const dropRms = rmsOf(music, Math.round(DROP[0] * SR), Math.round(DROP[1] * SR));
music.scale(dbToGain(-13.3) / dropRms);
// −2 dBFS: the bright break transients overshoot by > 1 dB after MP3 encoding at −1
const lim = limiter(music, { ceilingDb: -2.0, lookahead: 0.004, release: 0.07 });
log('limiter', JSON.stringify(lim));
log('peak', gainToDb(peakOf(music)).toFixed(2), 'dBFS');

// section loudness report (RMS dBFS)
const rmsBars = (a, b) => gainToDb(rmsOf(music, Math.round(T(stepOf(a)) * SR), Math.round(T(stepOf(b + 1)) * SR))).toFixed(1);
log('loudness', score.sections.map(s => `${s.name} ${rmsBars(s.from, s.to)}`).join(' | '));

writeTrackOutputs({
  root: ROOT, id: ID, music, leadIn: LEAD_IN, songSec: SONG, sections: score.sections, secPerStep: SPS,
  renderedWith: 'tools/render-synaptic-error.mjs', mp3: !args.has('--no-mp3'),
  stems: args.has('--stems') ? { ...buses, hall, delay } : null, log,
});
log('done');
