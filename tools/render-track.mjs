#!/usr/bin/env node
// Offline renderer: score data → stereo master → WAV (build/) → MP3 (assets/audio/) + audio-meta.js
//
//   node tools/render-track.mjs lost-signal [--no-mp3] [--stems]
//
// Deterministic: the same score always renders the same samples (all randomness is seeded).
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SR, Stereo, lane, gainToDb, dbToGain } from './dsp/core.mjs';
import { eqStereo, automatedLowpass, Biquad } from './dsp/filters.mjs';
import * as I from './dsp/instruments.mjs';
import { fdnReverb, pingPong, duckCurve, applyGain, compressor, limiter, stutter, dropout, crushAutomation, peakOf, rmsOf } from './dsp/effects.mjs';
import { buildScore, SEC_PER_STEP as SPS, stepOf } from '../src/tracks/lost-signal/score.js';
import { detectOnset } from '../src/engine/sync-onset.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const trackId = process.argv[2] || 'lost-signal';
// Each later track has its own render module (its own instruments and mix); TRACK 01 stays here
// unchanged so its committed MP3 keeps its hash.
// Every later track renders with its own tools/render-<id>.mjs (found by name, so adding a track
// never edits this file); LOST SIGNAL's renderer is the code below.
const ownRenderer = new URL(`./render-${trackId}.mjs`, import.meta.url);
if (trackId !== 'lost-signal' && existsSync(ownRenderer)) { await import(ownRenderer.href); process.exit(0); }
if (trackId !== 'lost-signal') { console.error(`no renderer for ${trackId}`); process.exit(1); }

const LEAD_IN = 0.5;   // seconds of digital silence before bar 1 (sync anchor + codec priming room)
const TAIL = 4.2;      // reverb tail after bar 49
const score = buildScore();
const SONG = score.meta.bars * 16 * SPS;
const N = Math.ceil((LEAD_IN + SONG + TAIL) * SR);
const T = pos => LEAD_IN + pos * SPS;
const barOf = pos => Math.floor(pos / 16) + 1;
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s]`, ...a);

// Mix recipe: target RMS (dBFS) of each bus measured over the reference window.
// The renderer scales each bus to its target, so balance is set by numbers, not by guesswork.
const DROP = [T(stepOf(17)), T(stepOf(29))];
const BREAK = [T(stepOf(29)), T(stepOf(35))];
const MIX = {
  kick:    { target: -16.0, ref: DROP },
  snare:   { target: -19.5, ref: DROP },
  hats:    { target: -25.5, ref: DROP },
  sub:     { target: -20.5, ref: DROP },
  mid:     { target: -24.0, ref: DROP },
  lead:    { target: -20.0, ref: DROP },
  piano:   { target: -25.0, ref: BREAK },   // piano is calibrated where it is the lead voice
  pad:     { target: -27.0, ref: DROP },
  arp:     { target: -25.0, ref: DROP },
  fx:      { target: null },               // absolute levels set in the instrument calls
};

const buses = Object.fromEntries(['piano', 'lead', 'pad', 'arp', 'sub', 'mid', 'kick', 'snare', 'hats', 'fx'].map(k => [k, new Stereo(N)]));

// ---------------------------------------------------------------------------
log('piano', score.piano.length, 'notes');
score.piano.forEach((n, i) => I.piano(buses.piano, T(n.pos) + (n.rollMs || 0) / 1000, n.len * SPS, n.midi, n.vel, i + 1)); // rollMs: spread chords only, melody stays on the grid

log('lead', score.lead.length);
for (const n of score.lead) {
  const final = barOf(n.pos) >= 37;
  I.superSaw(buses.lead, T(n.pos), n.len * SPS * 0.94, n.midi, n.vel, { cutoff: final ? 4200 : 3400, gain: n.voice === 'harmony' ? 0.75 : 1 });
}

log('pad', score.pad.length);
for (const c of score.pad) I.padChord(buses.pad, T(c.pos), c.len * SPS, c.notes, { attack: barOf(c.pos) <= 8 || (barOf(c.pos) >= 29 && barOf(c.pos) <= 34) ? 1.1 : 0.45 });

log('arp', score.arp.length);
const arpCut = lane(score.automation.arpCutoff.map(([p, v]) => [T(p), v]));
score.arp.forEach((n, i) => I.pluck(buses.arp, T(n.pos), n.midi, n.vel, {
  base: arpCut(T(n.pos)) * (n.layer === 'poly' ? 1.3 : 1), p: n.layer === 'poly' ? 0.45 : (i % 2 ? 0.22 : -0.22),
}));

log('bass', score.bass.length);
for (const n of score.bass) {
  I.sub(buses.sub, T(n.pos), n.len * SPS, n.midi, n.vel);
  const b = barOf(n.pos);
  if ((b >= 17 && b <= 28) || (b >= 37 && b <= 44) || b === 16 || b === 36) I.midBass(buses.mid, T(n.pos), n.len * SPS, n.midi, n.vel, { cutoff: b >= 37 ? 760 : 620 });
}

log('drums');
const D = score.drums;
for (const h of D.kick) I.kick(buses.kick, T(h.pos), h.vel);
for (const h of D.snare) I.snare(buses.snare, T(h.pos), h.vel * (h.ghost ? 0.7 : 1), { roll: !!h.roll });
for (const h of D.clap) I.clap(buses.snare, T(h.pos), h.vel);
for (const h of D.rim) I.rim(buses.snare, T(h.pos), h.vel);
for (const h of D.tom) I.tom(buses.snare, T(h.pos), h.vel, h.tone);
for (const h of D.hat) I.hat(buses.hats, T(h.pos), h.vel);
for (const h of D.open) I.hat(buses.hats, T(h.pos), h.vel, { open: true });
for (const h of D.crash) I.crash(buses.hats, T(h.pos), h.vel, { gain: 0.5 });
D.click.forEach((h, i) => I.signalClick(buses.fx, T(h.pos), h.vel, i % 2 ? 0.35 : -0.35));

log('fx');
const F = score.fx;
for (const r of F.risers) I.riser(buses.fx, T(r.from), T(r.to), { amount: r.amount ?? 1, saw: r.kind.includes('saw'), gain: 0.16 });
for (const r of F.reverse) I.crash(buses.fx, T(r.to) - r.len * SPS, r.soft ? 0.35 : 0.8, { reverse: true, len: r.len * SPS, gain: 0.3 });
for (const m of F.impacts) I.impact(buses.fx, T(m.pos), m.size, { gain: 0.5 });
const staticLane = lane(F.static.map(([p, v]) => [T(p), v]));
I.staticBed(buses.fx, staticLane, 0, T(stepOf(49)));
F.beeps.forEach((b, i) => I.beep(buses.fx, T(b.pos), b.midi, b.vel, [-0.3, 0, 0.3][i % 3]));
F.blips.forEach((b, i) => I.blip(buses.fx, T(b.pos), b.midi, b.vel, i % 2 ? 0.6 : -0.6, { gain: 0.9 }));
for (const p of F.glitchHits) I.glitchBurst(buses.fx, T(p), 0.8, { len: SPS * 0.9 });
I.glitchBurst(buses.fx, T(F.finalClick), 0.5, { len: 0.03, gain: 0.2 });

// ---------------------------------------------------------------------------
log('bus processing');
const pianoEq = [['hp', 55, 0.7], ['lowshelf', 240, 0.7, -4], ['peak', 2800, 0.9, 1.5], ['highshelf', 9000, 0.7, 0]];
eqStereo(buses.piano, pianoEq);
const padCut = lane(score.automation.padCutoff.map(([p, v]) => [T(p), v]));
automatedLowpass(buses.pad, padCut, 0.9);
eqStereo(buses.pad, [['hp', 140, 0.7]]);
const padLvl = lane(score.automation.padLevel.map(([p, v]) => [T(p), v]));
for (let i = 0; i < N; i++) { const g = padLvl(i / SR); buses.pad.L[i] *= g; buses.pad.R[i] *= g; }
eqStereo(buses.arp, [['hp', 260, 0.7]]);
eqStereo(buses.lead, [['hp', 170, 0.7], ['peak', 3200, 1.0, 1]]);
eqStereo(buses.hats, [['hp', 380, 0.7]]);
eqStereo(buses.mid, [['hp', 70, 0.7]]);
eqStereo(buses.sub, [['hp', 26, 0.7]]);

// level calibration
const gains = {};
for (const [k, m] of Object.entries(MIX)) {
  if (m.target == null) { gains[k] = 1; continue; }
  const r = rmsOf(buses[k], Math.round(m.ref[0] * SR), Math.round(m.ref[1] * SR));
  gains[k] = dbToGain(m.target) / Math.max(1e-9, r);
  buses[k].scale(gains[k]);
}
log('calibration gains (dB):', Object.fromEntries(Object.entries(gains).map(([k, g]) => [k, +gainToDb(g).toFixed(1)])));

// sidechain (deterministic, from the kick list)
const kicks = score.sidechain.map(T);
applyGain(buses.sub, duckCurve(N, kicks, { depth: 0.72, release: 0.11 }));
applyGain(buses.mid, duckCurve(N, kicks, { depth: 0.6, release: 0.12 }));
applyGain(buses.pad, duckCurve(N, kicks, { depth: 0.5, release: 0.16 }));
applyGain(buses.arp, duckCurve(N, kicks, { depth: 0.3, release: 0.12 }));
applyGain(buses.lead, duckCurve(N, kicks, { depth: 0.18, release: 0.1 }));

// drum glue
const drums = new Stereo(N);
for (const k of ['kick', 'snare', 'hats']) buses[k].mixInto(drums);
compressor(drums, { threshold: -14, ratio: 2.5, attack: 0.008, release: 0.09, makeup: 1 });

// sends
log('reverb / delay');
const hallIn = new Stereo(N);
buses.piano.mixInto(hallIn, 0.32); buses.pad.mixInto(hallIn, 0.30); buses.lead.mixInto(hallIn, 0.2);
buses.arp.mixInto(hallIn, 0.16); buses.fx.mixInto(hallIn, 0.3); buses.snare.mixInto(hallIn, 0.06);
const hall = fdnReverb(hallIn, { rt60: 3.4, size: 1.25, damp: 5200, predelay: 0.024, hp: 220 });
applyGain(hall, duckCurve(N, kicks, { depth: 0.3, release: 0.18 }));
const roomIn = new Stereo(N); buses.snare.mixInto(roomIn, 0.35);
const room = fdnReverb(roomIn, { rt60: 1.0, size: 0.55, damp: 7000, predelay: 0.008, hp: 350 });
const pianoDelaySend = lane([[0, 0.22], [T(stepOf(9)), 0.12], [T(stepOf(17)), 0.05], [T(stepOf(29)), 0.2], [T(stepOf(37)), 0.05], [T(stepOf(45)), 0.3]]);
const delayIn = new Stereo(N);
buses.arp.mixInto(delayIn, 0.3); buses.lead.mixInto(delayIn, 0.12);
for (let i = 0; i < N; i++) { const g = pianoDelaySend(i / SR); delayIn.L[i] += buses.piano.L[i] * g; delayIn.R[i] += buses.piano.R[i] * g; }
const delay = pingPong(delayIn, { time: SPS * 3, feedback: 0.36, lp: 3600, hp: 300 });

// ---------------------------------------------------------------------------
log('summing');
const music = new Stereo(N);
drums.mixInto(music);
for (const k of ['piano', 'lead', 'pad', 'arp', 'sub', 'mid', 'fx']) buses[k].mixInto(music);
hall.mixInto(music, 0.8); room.mixInto(music, 0.6); delay.mixInto(music, 0.7);

// glitch: beat-repeat windows, drop-outs, outro decay
for (const s of F.stutters) stutter(music, T(s.from), T(s.to), s.slices.map(x => x * SPS), { crush: s.crush, pitchDrop: s.pitchDrop });
for (const d of F.dropouts) dropout(music, T(d.pos), d.len * SPS);
const crushLane = lane(score.automation.outroCrush.map(([p, v]) => [T(p), v]));
crushAutomation(music, crushLane, T(stepOf(45)), T(stepOf(48)));
const outroLp = lane(score.automation.outroLowpass.map(([p, v]) => [T(p), v]));
{ // outro lowpass only inside its window
  const a = Math.round(T(stepOf(45)) * SR), b = Math.round(T(stepOf(48)) * SR);
  const seg = new Stereo(b - a); seg.L.set(music.L.subarray(a, b)); seg.R.set(music.R.subarray(a, b));
  automatedLowpass(seg, outroLp, 0.75, a);
  music.L.set(seg.L, a); music.R.set(seg.R, a);
}

// master
log('master');
eqStereo(music, [['hp', 24, 0.7], ['peak', 300, 0.8, -1.0], ['highshelf', 9000, 0.7, 2.0]]);
compressor(music, { threshold: -15, ratio: 2, attack: 0.02, release: 0.22, knee: 8 });
// fade the tail; keep the lead-in digitally silent
const fadeA = Math.round((LEAD_IN + SONG + 1.6) * SR);
for (let i = fadeA; i < N; i++) { const g = Math.max(0, 1 - (i - fadeA) / (N - fadeA)) ** 2; music.L[i] *= g; music.R[i] *= g; }
for (let i = 0; i < Math.round(LEAD_IN * SR); i++) { music.L[i] = 0; music.R[i] = 0; }
// loudness pre-gain: set the drop to ≈ -9.5 dBFS RMS before limiting
const dropRms = rmsOf(music, Math.round(DROP[0] * SR), Math.round(DROP[1] * SR));
const pre = dbToGain(-12.5) / dropRms;
music.scale(pre);
const lim = limiter(music, { ceilingDb: -1.0, lookahead: 0.004, release: 0.08 });
log('limiter', JSON.stringify(lim));
log('peak', gainToDb(peakOf(music)).toFixed(2), 'dBFS');

// ---------------------------------------------------------------------------
// outputs
mkdirSync(join(ROOT, 'build'), { recursive: true });
mkdirSync(join(ROOT, 'assets/audio'), { recursive: true });
const wavPath = join(ROOT, 'build/lost-signal.wav');
writeFileSync(wavPath, encodeWav(music));
log('wrote', wavPath);
if (args.has('--stems')) for (const [k, b] of Object.entries({ ...buses, hall, delay })) writeFileSync(join(ROOT, `build/stem-${k}.wav`), encodeWav(b));

const onset = detectOnset([music.L, music.R], SR);
const sections = score.sections.map(s => ({ id: s.id, name: s.name, fromBar: s.from, toBar: s.to, start: (s.from - 1) * 16 * SPS, end: s.to * 16 * SPS }));
const mp3Rel = 'assets/audio/lost-signal.mp3';
let mp3Hash = null, mp3Bytes = 0;
if (!args.has('--no-mp3')) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wavPath, '-c:a', 'libmp3lame', '-b:a', '192k', '-ar', '44100', join(ROOT, mp3Rel)]);
  const buf = readFileSync(join(ROOT, mp3Rel));
  mp3Hash = createHash('sha256').update(buf).digest('hex').slice(0, 16); mp3Bytes = buf.length;
  log('wrote', mp3Rel, (mp3Bytes / 1e6).toFixed(2), 'MB');
}
const pcmHash = createHash('sha256').update(Buffer.from(music.L.buffer)).update(Buffer.from(music.R.buffer)).digest('hex').slice(0, 16);
const meta = {
  id: 'lost-signal', file: mp3Rel, format: 'mp3', bitrateKbps: 192, sampleRate: SR, channels: 2,
  leadInSec: LEAD_IN, songSec: +SONG.toFixed(6), fileSec: +(N / SR).toFixed(6),
  syncOnsetSec: +onset.toFixed(6), pcmSha256_16: pcmHash, mp3Sha256_16: mp3Hash, mp3Bytes,
  sections, renderedWith: 'tools/render-track.mjs',
};
const metaJs = `// GENERATED by tools/render-track.mjs — do not edit by hand.\n// Song time 0 (bar 1, beat 1) = file time leadInSec. syncOnsetSec is used to measure decoder delay.\nexport const AUDIO_META = ${JSON.stringify(meta, null, 2)};\n`;
if (!args.has('--no-mp3')) writeFileSync(join(ROOT, 'src/tracks/lost-signal/audio-meta.js'), metaJs); // meta must describe the committed MP3
log('onset', onset.toFixed(4), 'pcm', pcmHash, 'done');

function encodeWav(bus) { // 32-bit float stereo
  const n = bus.n, data = Buffer.alloc(n * 8), hdr = Buffer.alloc(44);
  for (let i = 0; i < n; i++) { data.writeFloatLE(bus.L[i], i * 8); data.writeFloatLE(bus.R[i], i * 8 + 4); }
  hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + data.length, 4); hdr.write('WAVE', 8); hdr.write('fmt ', 12);
  hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(3, 20); hdr.writeUInt16LE(2, 22); hdr.writeUInt32LE(SR, 24);
  hdr.writeUInt32LE(SR * 8, 28); hdr.writeUInt16LE(8, 32); hdr.writeUInt16LE(32, 34); hdr.write('data', 36); hdr.writeUInt32LE(data.length, 40);
  return Buffer.concat([hdr, data]);
}
