#!/usr/bin/env node
// TRACK 03 — AFTERLIGHT offline render: score → stereo master → WAV → MP3 + audio-meta.js
//
//   node tools/render-track.mjs afterlight [--no-mp3] [--stems]
//
// Deterministic pure-JS synthesis using bespoke voices in tools/dsp/afterlight.mjs:
// felt piano + dedicated 3-step stereo echo bus, crystalline FM glass bell canon, bowed string
// pad, 3-band formant choir, dreamy glass arpeggio, luminous counter-melody lead, warm deep sub,
// 54%-swung artcore breakbeat, and harmonic shimmer hall reverb.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SR, Stereo, lane, gainToDb, dbToGain } from './dsp/core.mjs';
import { eqStereo, automatedLowpass } from './dsp/filters.mjs';
import * as A from './dsp/afterlight.mjs';
import { fdnReverb, duckCurve, applyGain, compressor, limiter, peakOf, rmsOf } from './dsp/effects.mjs';
import { writeTrackOutputs } from './dsp/output.mjs';
import { buildScore, SEC_PER_STEP as SPS, stepOf, ECHO_STEPS, SWING_RATIO } from '../src/tracks/afterlight/score.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const ID = 'afterlight';

const LEAD_IN = 0.5;   // digital silence before bar 1 (sync anchor + codec priming room)
const TAIL = 4.6;      // sunlit reverb & echo tail after bar 64
const score = buildScore();
const SONG = score.meta.bars * 16 * SPS;
const N = Math.ceil((LEAD_IN + SONG + TAIL) * SR);
const T = pos => LEAD_IN + pos * SPS;
const barOf = pos => Math.floor(pos / 16) + 1;

// 54% 16th-note swing applied to off-beat 16ths in the breakbeat groove (downbeats stay exact)
const swingShift = (SWING_RATIO - 0.5) * 2; // +0.08 steps ≈ +8.2 ms
const Tswing = pos => {
  const step = pos % 16;
  const odd16 = Math.abs(step - Math.round(step)) < 1e-6 && (Math.round(step) % 2 === 1);
  return T(odd16 ? pos + swingShift : pos);
};

const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s]`, ...a);

const DAWN_CAL = [T(stepOf(4)), T(stepOf(8))];
const LIGHT_A  = [T(stepOf(17)), T(stepOf(25))];
const LIGHT_A2 = [T(stepOf(25)), T(stepOf(33))];
const LIGHT_B  = [T(stepOf(49)), T(stepOf(61))];

const MIX = {
  kick:    { target: -16.8, ref: LIGHT_A },
  snare:   { target: -19.2, ref: LIGHT_A },
  hats:    { target: -25.5, ref: LIGHT_A2 },
  sub:     { target: -19.6, ref: LIGHT_A },
  piano:   { target: -21.6, ref: DAWN_CAL },
  bell:    { target: -24.8, ref: LIGHT_A },
  pad:     { target: -25.8, ref: LIGHT_A },
  choir:   { target: -24.6, ref: LIGHT_B },
  arp:     { target: -26.4, ref: LIGHT_A2 },
  counter: { target: -26.8, ref: LIGHT_B },
  fx:      { target: null },
};

const names = ['piano', 'bell', 'pad', 'choir', 'arp', 'counter', 'sub', 'kick', 'snare', 'hats', 'fx'];
const buses = Object.fromEntries(names.map(k => [k, new Stereo(N)]));

// ---------------------------------------------------------------------------
log('felt piano', score.piano.length, 'notes');
score.piano.forEach((n, i) => {
  A.feltPiano(buses.piano, T(n.pos) + (n.rollMs || 0) / 1000, n.len * SPS, n.midi, n.vel, i + 1);
});

log('glass bell canon', score.bell.length, 'notes');
score.bell.forEach((n, i) => {
  // Alternate stereo reflection for each echo so the canon floats around the piano
  const panPos = n.resolutionEcho ? 0.18 : (i % 2 ? 0.42 : -0.42);
  A.glassBell(buses.bell, T(n.pos), n.len * SPS, n.midi, n.vel, { seed: 17 + i, panPos });
});

log('bowed pad', score.pad.length, 'chords');
score.pad.forEach((c, i) => {
  const b = barOf(c.pos);
  const slow = b <= 8 || (b >= 33 && b <= 40) || b >= 61;
  A.bowedPad(buses.pad, T(c.pos), c.len * SPS, c.notes, {
    attack: slow ? 1.15 : 0.48,
    release: b === 48 ? 0.15 : (slow ? 2.1 : 1.5),
    octaveAir: b >= 17 && b <= 60 ? 0.30 : 0.15,
    seed: 23 + i,
  });
});

log('formant choir', score.choir.length, 'chords');
score.choir.forEach((c, i) => {
  const b = barOf(c.pos);
  A.formantChoir(buses.choir, T(c.pos), c.len * SPS, c.notes, {
    vowel: c.vowel,
    vel: c.vel,
    attack: b === 43 ? 0.95 : 0.42,
    release: b === 48 ? 0.12 : 1.35,
    seed: 41 + i,
  });
});

log('glass arpeggio', score.arp.length, 'notes');
const arpCut = lane(score.automation.arpCutoff.map(([p, v]) => [T(p), v]));
score.arp.forEach((n, i) => {
  const spread = [0.38, -0.22, 0.18, -0.42][i % 4];
  A.glassPluck(buses.arp, T(n.pos), n.midi, n.vel, {
    base: arpCut(T(n.pos)) * (n.accent ? 1.2 : 1),
    p: spread,
    seed: 53 + i,
  });
});

log('luminous counter-melody', score.counter.length, 'notes');
score.counter.forEach((n, i) => {
  const b = barOf(n.pos);
  A.luminousLead(buses.counter, T(n.pos), n.len * SPS * 0.96, n.midi, n.vel, {
    cutoff: b >= 57 ? 4200 : 3200,
    seed: 67 + i,
  });
});

log('warm sub', score.bass.length, 'notes');
for (const n of score.bass) A.warmSub(buses.sub, T(n.pos), n.len * SPS, n.midi, n.vel);

log('artcore swing drums');
const D = score.drums;
for (const h of D.kick) A.softKick(buses.kick, Tswing(h.pos), h.vel);
for (const h of D.snare) A.brushSnare(buses.snare, h.roll ? T(h.pos) : Tswing(h.pos), h.vel, { ghost: !!h.ghost, roll: !!h.roll });
for (const h of D.tom) A.warmTom(buses.snare, T(h.pos), h.vel, h.tone);
for (const h of D.rim) A.rimEcho(buses.snare, T(h.pos), h.vel, { p: ((h.pos % 16) % 2 ? -0.26 : 0.24) });
for (const h of D.hat) A.crispHat(buses.hats, Tswing(h.pos), h.vel);
for (const h of D.open) A.crispHat(buses.hats, Tswing(h.pos), h.vel, { open: true });
for (const h of D.ride) A.shimmerRide(buses.hats, T(h.pos), h.vel);
for (const h of D.crash) A.warmCrash(buses.hats, T(h.pos), h.vel, { gain: 0.34 });

log('luminous fx');
const F = score.fx;
for (const r of F.risers) A.airRiser(buses.fx, T(r.from), T(r.to), { amount: r.amount ?? 1, gain: 0.14 });
for (const r of F.reverse) A.warmCrash(buses.fx, T(r.to) - r.len * SPS, r.soft ? 0.32 : 0.72, { reverse: true, len: r.len * SPS, gain: 0.26 });
for (const m of F.impacts) A.warmImpact(buses.fx, T(m.pos), m.size, { gain: 0.42 });
const airLane = lane(F.airBed.map(([p, v]) => [T(p), v]));
A.filmAir(buses.fx, airLane, 0, T(stepOf(65)));

// ---------------------------------------------------------------------------
log('bus processing & EQ');
// Felt piano: clean sub-65 Hz, slight mud trim around 260 Hz, warm presence around 2.4 kHz, smooth air
eqStereo(buses.piano, [['hp', 65, 0.7], ['peak', 260, 0.8, -2.5], ['peak', 2400, 0.85, 1.4], ['highshelf', 8500, 0.7, 0.8]]);
// Glass bell: clean below 420 Hz, silky upper shine, controlled above 11 kHz
eqStereo(buses.bell, [['hp', 420, 0.7], ['peak', 3600, 0.9, 1.2], ['lp', 12500, 0.7]]);
// Bowed pad: automated lowpass + clean low-mid shelf
const padCut = lane(score.automation.padCutoff.map(([p, v]) => [T(p), v]));
const padLvl = lane(score.automation.padLevel.map(([p, v]) => [T(p), v]));
automatedLowpass(buses.pad, padCut, 0.8);
eqStereo(buses.pad, [['hp', 145, 0.7], ['peak', 320, 0.9, -1.8]]);
for (let i = 0; i < N; i++) { const g = padLvl(i / SR); buses.pad.L[i] *= g; buses.pad.R[i] *= g; }
// Formant choir: airy, clean below 260 Hz, gentle vocal glow around 1.8 kHz
eqStereo(buses.choir, [['hp', 260, 0.7], ['peak', 1800, 0.85, 1.5], ['lp', 9500, 0.7]]);
// Glass arpeggio: clear shimmer above 340 Hz
eqStereo(buses.arp, [['hp', 340, 0.7], ['highshelf', 7000, 0.7, 1.2]]);
// Luminous counter-melody: clear vocal space above 220 Hz
eqStereo(buses.counter, [['hp', 220, 0.7], ['peak', 2800, 0.9, 1.2], ['lp', 10500, 0.7]]);
// Sub & drums
eqStereo(buses.sub, [['hp', 28, 0.7], ['lp', 145, 0.7]]);
eqStereo(buses.snare, [['hp', 135, 0.7], ['peak', 220, 1.1, 1.2], ['lp', 11500, 0.7]]);
eqStereo(buses.hats, [['hp', 480, 0.7], ['lp', 13500, 0.7]]);

// Level calibration (RMS-targeted)
const gains = {};
for (const [k, m] of Object.entries(MIX)) {
  if (m.target == null) { gains[k] = 1; continue; }
  const r = rmsOf(buses[k], Math.round(m.ref[0] * SR), Math.round(m.ref[1] * SR));
  gains[k] = dbToGain(m.target) / Math.max(1e-9, r);
  buses[k].scale(gains[k]);
}
log('calibration gains (dB):', Object.fromEntries(Object.entries(gains).map(([k, g]) => [k, +gainToDb(g).toFixed(1)])));

// Gentle breathing sidechain (less aggressive than D&B — preserves warmth & flow)
const kicks = score.sidechain.map(Tswing);
applyGain(buses.sub,     duckCurve(N, kicks, { depth: 0.62, release: 0.11 }));
applyGain(buses.pad,     duckCurve(N, kicks, { depth: 0.42, release: 0.16 }));
applyGain(buses.choir,   duckCurve(N, kicks, { depth: 0.34, release: 0.15 }));
applyGain(buses.arp,     duckCurve(N, kicks, { depth: 0.24, release: 0.11 }));
applyGain(buses.counter, duckCurve(N, kicks, { depth: 0.20, release: 0.10 }));

// Drum glue + GLOW filtered entrance (bars 9–16)
const drums = new Stereo(N);
for (const k of ['kick', 'snare', 'hats']) buses[k].mixInto(drums);
compressor(drums, { threshold: -15, ratio: 2.3, attack: 0.008, release: 0.085, makeup: 0.8 });
{
  // Smooth volume rise through GLOW (9–16) into LIGHT A (17)
  const lvl = lane([
    [T(stepOf(9)), 0.50], [T(stepOf(12, 15)), 0.66], [T(stepOf(13)), 0.74],
    [T(stepOf(16, 12)), 0.90], [T(stepOf(17)), 1.0],
  ]);
  for (let i = Math.round(T(stepOf(9)) * SR); i < Math.round(T(stepOf(17)) * SR); i++) {
    const g = lvl(i / SR); drums.L[i] *= g; drums.R[i] *= g;
  }
  const lp = lane(score.automation.drumLowpass.map(([p, v]) => [T(p), v]));
  const a = Math.round(T(stepOf(9)) * SR), b = Math.round(T(stepOf(17)) * SR);
  const seg = new Stereo(b - a);
  seg.L.set(drums.L.subarray(a, b)); seg.R.set(drums.R.subarray(a, b));
  automatedLowpass(seg, lp, 0.82, a);
  drums.L.set(seg.L, a); drums.R.set(seg.R, a);
}

// ---------------------------------------------------------------------------
log('shimmer hall & 3-step piano echo');
// Dedicated tempo-synced 3-step piano echo bus
const echoSend = lane(score.automation.pianoEchoSend.map(([p, v]) => [T(p), v]));
const echoIn = new Stereo(N);
for (let i = 0; i < N; i++) {
  const g = echoSend(i / SR);
  echoIn.L[i] = buses.piano.L[i] * g + buses.arp.L[i] * 0.22;
  echoIn.R[i] = buses.piano.R[i] * g + buses.arp.R[i] * 0.22;
}
const echo = A.stereoEcho(echoIn, { timeL: SPS * ECHO_STEPS, timeR: SPS * ECHO_STEPS + 0.012, feedback: 0.36, lp: 3100, hp: 280 });

// Lush sunlit shimmer hall reverb (makes LIGHT A & LIGHT B feel WIDE rather than loud!)
const hallIn = new Stereo(N);
buses.piano.mixInto(hallIn, 0.36);
buses.bell.mixInto(hallIn, 0.44);
buses.pad.mixInto(hallIn, 0.34);
buses.choir.mixInto(hallIn, 0.46);
buses.counter.mixInto(hallIn, 0.32);
buses.arp.mixInto(hallIn, 0.24);
buses.fx.mixInto(hallIn, 0.30);
buses.snare.mixInto(hallIn, 0.07);
const hall = A.shimmerReverb(hallIn, { rt60: 3.7, size: 1.32, damp: 6000, predelay: 0.026, hp: 220, width: 1.2, shimmerMix: 0.20 });
applyGain(hall, duckCurve(N, kicks, { depth: 0.28, release: 0.18 }));

// Subtle short natural drum room
const roomIn = new Stereo(N);
buses.snare.mixInto(roomIn, 0.28);
const room = fdnReverb(roomIn, { rt60: 0.95, size: 0.58, damp: 6800, predelay: 0.008, hp: 360 });

// ---------------------------------------------------------------------------
log('summing & bar 48.12 breath');
const music = new Stereo(N);
drums.mixInto(music);
for (const k of ['piano', 'bell', 'pad', 'choir', 'arp', 'counter', 'sub', 'fx']) buses[k].mixInto(music);
hall.mixInto(music, 0.78);
room.mixInto(music, 0.48);
echo.mixInto(music, 0.62);

// Bar 48 beat 4 (steps 12–15): complete one-beat silence — inhaling the light before LIGHT B!
A.silenceWindow(music, T(F.silence.from), T(F.silence.to) - 0.006, 0.016, 0.005);

// ---------------------------------------------------------------------------
log('mastering');
// Gentle mastering chain: warm low-mid clarity, airy nostalgic sheen, transparent glue
eqStereo(music, [['hp', 26, 0.7], ['peak', 280, 0.8, -1.1], ['highshelf', 9800, 0.7, 1.3]]);
compressor(music, { threshold: -15, ratio: 1.85, attack: 0.018, release: 0.22, knee: 9 });

// Smooth fade out of tail; keep digital silence in lead-in for exact onset anchor
const fadeA = Math.round((LEAD_IN + SONG + 2.0) * SR);
for (let i = fadeA; i < N; i++) {
  const g = Math.max(0, 1 - (i - fadeA) / (N - fadeA)) ** 2;
  music.L[i] *= g; music.R[i] *= g;
}
for (let i = 0; i < Math.round(LEAD_IN * SR); i++) { music.L[i] = 0; music.R[i] = 0; }

// Loudness calibration: LIGHT A settles around -13.6 dBFS RMS (~ -12.6 LUFS integrated,
// matching TRACK 01/02 naturally while keeping a spacious, dynamic emotional plateau)
const lightRms = rmsOf(music, Math.round(LIGHT_A[0] * SR), Math.round(LIGHT_A[1] * SR));
music.scale(dbToGain(-13.6) / lightRms);

// −2.0 dBFS ceiling keeps decoded MP3 peaks cleanly below 0 dBFS with zero clipping
const lim = limiter(music, { ceilingDb: -2.0, lookahead: 0.004, release: 0.085 });
log('limiter', JSON.stringify(lim));
log('peak', gainToDb(peakOf(music)).toFixed(2), 'dBFS');

const rmsBars = (a, b) => gainToDb(rmsOf(music, Math.round(T(stepOf(a)) * SR), Math.round(T(stepOf(b + 1)) * SR))).toFixed(1);
log('loudness', score.sections.map(s => `${s.name} ${rmsBars(s.from, s.to)}`).join(' | '));

writeTrackOutputs({
  root: ROOT, id: ID, music, leadIn: LEAD_IN, songSec: SONG, sections: score.sections, secPerStep: SPS,
  renderedWith: 'tools/render-afterlight.mjs', mp3: !args.has('--no-mp3'),
  stems: args.has('--stems') ? { ...buses, hall, echo } : null, log,
});
log('done');
