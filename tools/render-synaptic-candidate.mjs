#!/usr/bin/env node
// TRACK 02 — SYNAPTIC ERROR : Independent Neuro/Glitch D&B Remaster Candidate renderer (Batch 02 Task C).
//
// Safety & Reversibility:
//   - NEVER overwrites `assets/audio/synaptic-error.mp3` or `src/tracks/synaptic-error/audio-meta.js`!
//   - Writes comparison candidate to `assets/audio/candidates/synaptic-error-neuro-v2.mp3` (256 kbps)
//     and metadata to `src/tracks/synaptic-error/audio-candidate-meta.js`.
//   - Preserves the exact 155 BPM / 68-bar / C#m→Dm grid so existing charts stay 1:1 beat-locked
//     for direct user A/B listening and play comparison (`ORIGINAL` vs `NEURO V2 · PILOT`).
//
// Key Musical Differentiation vs Original (eliminating TR01 reuse impression):
//   - Zero `tools/dsp/instruments.mjs` acoustic piano or warm EDM supersaw.
//   - Bars 1–8 INTRO skips the solo piano opening entirely — opens immediately with filtered
//     chopped breakbeats, neural static pulse, FM acid-tech arpeggios, and micro-vocal formant chops.
//   - Uses `fmCyberLead`, `neuroBass` (moving notch/bandpass Reese), `formantChop` vocal stabs,
//     `acidPluck`, `rhodesTine` (SWITCH/BREAK/CODA only), and tight dry metallic D&B space.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SR, Stereo, lane, gainToDb, dbToGain } from './dsp/core.mjs';
import { eqStereo, automatedLowpass } from './dsp/filters.mjs';
import * as I from './dsp/instruments.mjs';
import * as DNB from './dsp/dnb.mjs';
import * as NEURO from './dsp/synaptic-remaster.mjs';
import { fdnReverb, pingPong, duckCurve, applyGain, compressor, limiter, stutter, peakOf, rmsOf } from './dsp/effects.mjs';
import { encodeWav } from './dsp/output.mjs';
import { detectOnset } from '../src/engine/sync-onset.js';
import { buildScore, SEC_PER_STEP as SPS, stepOf, CHORD_SET, chordAt } from '../src/tracks/synaptic-error/score.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEAD_IN = 0.5;
const TAIL = 3.8;
const score = buildScore();
const SONG = score.meta.bars * 16 * SPS;
const N = Math.ceil((LEAD_IN + SONG + TAIL) * SR);
const T = pos => LEAD_IN + pos * SPS;
const barOf = pos => Math.floor(pos / 16) + 1;
const CODA = stepOf(67);
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s]`, ...a);

const DROP = [T(stepOf(17)), T(stepOf(25))];
const BREAK = [T(stepOf(41)), T(stepOf(45))];
const DROP_A2 = [T(stepOf(25)), T(stepOf(33))];

const MIX = {
  kick:   { target: -14.8, ref: DROP },
  snare:  { target: -16.8, ref: DROP },
  hats:   { target: -23.5, ref: DROP },
  sub:    { target: -19.8, ref: DROP },
  reese:  { target: -19.8, ref: DROP },
  lead:   { target: -20.5, ref: DROP },
  keys:   { target: -24.5, ref: BREAK },
  chops:  { target: -23.5, ref: DROP },
  pad:    { target: -28.5, ref: DROP },
  arp:    { target: -24.5, ref: DROP_A2 },
  fx:     { target: null },
};

const names = ['keys', 'lead', 'chops', 'pad', 'arp', 'sub', 'reese', 'kick', 'snare', 'hats', 'fx'];
const buses = Object.fromEntries(names.map(k => [k, new Stereo(N)]));
const coda = { keys: new Stereo(N), pad: new Stereo(N), fx: new Stereo(N) };
const into = (k, pos) => (pos >= CODA && coda[k]) ? coda[k] : buses[k];

// ---------------------------------------------------------------------------
// 1. KEYS (Glassy Rhodes tine ONLY in SWITCH 33–40, BREAK 41–48, and CODA 67–68 — NO solo piano intro!)
log('keys (rhodesTine — switch/break/coda)');
for (const n of score.piano) {
  const b = barOf(n.pos);
  if (b >= 33 && b <= 48) {
    NEURO.rhodesTine(buses.keys, T(n.pos), n.len * SPS, n.midi, n.vel, { gain: 0.24, tremRate: b <= 40 ? 6.4 : 4.2 });
  } else if (b >= 67) {
    NEURO.rhodesTine(coda.keys, T(n.pos), n.len * SPS, n.midi, n.vel, { gain: 0.26, tremRate: 3.5 });
  }
}

// 2. INTRO (Bars 1–8) Independent High-Tech Pulse: Acid-FM Motif Fragments + Filtered Break + Formant Pulses
log('intro pulse & acid arpeggio');
for (const n of score.piano) {
  const b = barOf(n.pos);
  if (b <= 8) {
    // Crisp high-tech FM pluck echoing the compressed motif over pulsing filtered break (zero acoustic piano!)
    const panPos = ((n.pos % 8) / 7 - 0.5) * 0.7;
    NEURO.acidPluck(buses.arp, T(n.pos), n.midi, n.vel * 0.9, { base: 1400 + b * 240, p: panPos, gain: 0.16 });
    if (b >= 3 && n.pos % 8 === 0) {
      NEURO.formantChop(buses.chops, T(n.pos), SPS * 2.5, n.midi - 12, n.vel * 0.72, { vowel: b % 4, panPos: -panPos, gain: 0.13 });
    }
  } else if (b >= 9 && b <= 16) {
    // Build: razor FM synth lead enters early instead of piano
    NEURO.fmCyberLead(buses.lead, T(n.pos), n.len * SPS * 0.85, n.midi, n.vel * 0.85, {
      ratio: 2.0, index: 2.2 + (b - 8) * 0.18, fold: 1.5, cutoff: 2600 + (b - 8) * 320, gain: 0.13,
    });
  }
}
// Early rhythmic breakbeat pulse during Bars 1–4 (filtered way down, waking up immediately on bar 1!)
for (let b = 1; b <= 4; b++) {
  for (const s of [0, 6, 10]) DNB.breakKick(buses.kick, T(stepOf(b, s)), b <= 2 ? 0.45 : 0.6);
  for (const s of [4, 12]) DNB.breakSnare(buses.snare, T(stepOf(b, s)), 0.42, { ghost: true });
  for (let s = 0; s < 16; s += 2) NEURO.neuroHat(buses.hats, T(stepOf(b, s)), s % 4 === 0 ? 0.48 : 0.3, { p: s % 4 ? 0.25 : -0.25 });
}

// 3. LEAD (Razor FM Cyber Lead in Drops & Counter-Lead in Drop B)
log('fmCyberLead', score.lead.length);
for (const n of score.lead) {
  const b = barOf(n.pos), counter = n.voice === 'counter';
  NEURO.fmCyberLead(buses.lead, T(n.pos), n.len * SPS * 0.9, n.midi, n.vel, {
    ratio: counter ? 3.0 : 2.0,
    index: counter ? 1.8 : b >= 49 ? 3.4 : b >= 33 && b <= 40 ? 2.1 : 2.8,
    fold: counter ? 1.35 : b >= 49 ? 1.95 : 1.7,
    cutoff: counter ? 3200 : b >= 49 ? 6600 : b >= 33 && b <= 40 ? 3400 : 5400,
    gain: counter ? 0.11 : 0.17,
    seed: counter ? 17 : 11,
  });
}

// 4. FORMANT CHOPS (Syncopated non-lexical vocal-tract accents in Drops & Switch)
log('formantChops');
let chopIdx = 0;
for (let b = 17; b <= 64; b++) {
  if (b >= 41 && b <= 48) continue;
  const ch = CHORD_SET[chordAt(stepOf(b, 0)).name];
  if (!ch) continue;
  const steps = (b >= 33 && b <= 40) ? [0, 6] : (b >= 49 ? [3, 6, 11, 14] : [3, 11, 14]);
  for (const s of steps) {
    const pos = stepOf(b, s);
    const note = ch.arp[(chopIdx * 3 + s) % ch.arp.length];
    NEURO.formantChop(buses.chops, T(pos), SPS * (b >= 33 && b <= 40 ? 3.0 : 1.6), note, b >= 49 ? 0.88 : 0.78, {
      vowel: chopIdx % 4,
      panPos: chopIdx % 2 ? 0.42 : -0.42,
      gain: 0.15,
    });
    chopIdx++;
  }
}

// 5. HOLLOW CYBER PAD
log('glassHollowPad', score.pad.length);
for (const c of score.pad) {
  const b = barOf(c.pos);
  NEURO.glassHollowPad(into('pad', c.pos), T(c.pos), c.len * SPS, c.notes, {
    attack: b <= 8 || (b >= 41 && b <= 48) || b >= 67 ? 0.75 : 0.25,
  });
}

// 6. ACID-TECH ARP
log('acidPluck arp', score.arp.length);
const arpCut = lane(score.automation.arpCutoff.map(([p, v]) => [T(p), v]));
score.arp.forEach((n, i) => NEURO.acidPluck(buses.arp, T(n.pos), n.midi, n.vel, {
  base: arpCut(T(n.pos)) * (n.accent ? 1.35 : 0.95),
  p: i % 2 ? 0.36 : -0.36,
}));

// 7. NEURO REESE + CLEAN SUB
log('neuroBass', score.bass.length);
const RC = score.automation.reeseCutoff;
const posAt = t => (t - LEAD_IN) / SPS;
const reeseCut = t => {
  const p = posAt(t), b = barOf(p), inBar = p - (b - 1) * 16;
  if (b <= 16) return 300 + 1600 * Math.max(0, Math.min(1, (p - stepOf(5)) / (stepOf(16, 12) - stepOf(5))));
  if (b >= 33 && b <= 40) {
    const [lo, hi] = RC.switch, h = inBar % 8;
    const since = h >= 6 ? h - 6 : h >= 3 ? h - 3 : h;
    return lo + (hi - lo) * 1.25 * Math.exp(-since / 1.0);
  }
  const [lo, hi] = RC.drop, u = ((p - stepOf(17)) / 16) % 1;
  return lo * 1.1 + (hi - lo) * 1.3 * (0.5 - 0.5 * Math.cos(2 * Math.PI * u)) * (b >= 49 ? 1.2 : 1);
};
const notchSweep = t => {
  const p = posAt(t);
  return 420 + 1300 * (0.5 + 0.5 * Math.sin(2 * Math.PI * (p / 12)));
};
for (const n of score.bass) {
  I.sub(buses.sub, T(n.pos), n.len * SPS, n.midi, n.vel);
  if (n.reese || barOf(n.pos) >= 9) {
    NEURO.neuroBass(buses.reese, T(n.pos), n.len * SPS, n.midi, n.vel, {
      cutoffAt: reeseCut, notchAt: notchSweep, drive: barOf(n.pos) >= 33 && barOf(n.pos) <= 40 ? 3.2 : 2.7,
    });
  }
}

// 8. HYPER-TIGHT D&B DRUMS
log('drums');
const D = score.drums;
for (const h of D.kick) DNB.breakKick(buses.kick, T(h.pos), h.vel, { gain: 0.96 });
for (const h of D.snare) DNB.breakSnare(buses.snare, T(h.pos), h.vel, { ghost: !!h.ghost, roll: !!h.roll, gain: 0.62 });
for (const h of D.clap) I.clap(buses.snare, T(h.pos), h.vel, { gain: 0.22 });
for (const h of D.rim) I.rim(buses.snare, T(h.pos), h.vel);
for (const h of D.tom) I.tom(buses.snare, T(h.pos), h.vel, h.tone);
for (const h of D.hat) NEURO.neuroHat(buses.hats, T(h.pos), h.vel, { p: (h.pos % 4 - 1.5) * 0.16 });
for (const h of D.open) NEURO.neuroHat(buses.hats, T(h.pos), h.vel, { open: true, p: -0.22 });
for (const h of D.ride) DNB.ride(buses.hats, T(h.pos), h.vel, { gain: 0.13 });
for (const h of D.crash) I.crash(buses.hats, T(h.pos), h.vel, { gain: 0.42 });
D.click.forEach((h, i) => I.signalClick(buses.fx, T(h.pos), h.vel * 1.1, i % 2 ? 0.5 : -0.5));

// 9. FX
log('fx');
const F = score.fx;
for (const r of F.risers) I.riser(buses.fx, T(r.from), T(r.to), { amount: r.amount ?? 1, saw: r.kind.includes('saw'), gain: 0.15 });
for (const r of F.reverse) I.crash(buses.fx, T(r.to) - r.len * SPS, r.soft ? 0.35 : 0.8, { reverse: true, len: r.len * SPS, gain: 0.28 });
for (const m of F.impacts) I.impact(buses.fx, T(m.pos), m.size, { gain: 0.52 });
const staticLane = lane(F.static.map(([p, v]) => [T(p), v]));
I.staticBed(buses.fx, staticLane, 0, T(stepOf(67)));
F.blips.forEach((b, i) => I.blip(buses.fx, T(b.pos), b.midi, b.vel, i % 2 ? 0.68 : -0.68, { gain: 0.95 }));
for (const p of F.glitchHits) I.glitchBurst(buses.fx, T(p), 0.85, { len: SPS * 0.85 });
I.glitchBurst(coda.fx, T(F.finalClick), 0.5, { len: 0.03, gain: 0.22 });

// ---------------------------------------------------------------------------
// BUS PROCESSING — Tighter, Drier, More Surgical Neuro-Tech EQ & Space
log('bus processing');
const padCut = lane(score.automation.padCutoff.map(([p, v]) => [T(p), v]));
const padLvl = lane(score.automation.padLevel.map(([p, v]) => [T(p), v]));
for (const [keys, pad] of [[buses.keys, buses.pad], [coda.keys, coda.pad]]) {
  eqStereo(keys, [['hp', 120, 0.7], ['peak', 2800, 1.0, 2.0]]);
  automatedLowpass(pad, padCut, 0.9);
  eqStereo(pad, [['hp', 190, 0.7]]);
  for (let i = 0; i < N; i++) { const g = padLvl(i / SR); pad.L[i] *= g; pad.R[i] *= g; }
}
eqStereo(buses.arp, [['hp', 340, 0.7], ['peak', 4200, 1.1, 1.5]]);
eqStereo(buses.lead, [['hp', 220, 0.7], ['peak', 3800, 1.1, 1.6]]);
eqStereo(buses.chops, [['hp', 360, 0.7], ['lp', 5800, 0.8]]);
eqStereo(buses.hats, [['hp', 550, 0.7]]);
eqStereo(buses.reese, [['hp', 95, 0.8], ['peak', 260, 1.1, -2.5], ['peak', 1150, 1.2, 2.2]]);
eqStereo(buses.sub, [['hp', 28, 0.7], ['lp', 145, 0.7]]);
eqStereo(buses.snare, [['hp', 135, 0.7], ['peak', 235, 1.3, 2.0], ['peak', 5400, 1.0, 1.2]]);

const gains = {};
for (const [k, m] of Object.entries(MIX)) {
  if (m.target == null) { gains[k] = 1; continue; }
  const r = rmsOf(buses[k], Math.round(m.ref[0] * SR), Math.round(m.ref[1] * SR));
  gains[k] = dbToGain(m.target) / Math.max(1e-9, r);
  buses[k].scale(gains[k]);
}
coda.keys.scale(gains.keys); coda.pad.scale(gains.pad);
log('calibration gains (dB):', Object.fromEntries(Object.entries(gains).map(([k, g]) => [k, +gainToDb(g).toFixed(1)])));

const kicks = score.sidechain.map(T);
applyGain(buses.sub, duckCurve(N, kicks, { depth: 0.8, release: 0.08 }));
applyGain(buses.reese, duckCurve(N, kicks, { depth: 0.72, release: 0.09 }));
applyGain(buses.pad, duckCurve(N, kicks, { depth: 0.62, release: 0.11 }));
applyGain(buses.chops, duckCurve(N, kicks, { depth: 0.48, release: 0.08 }));
applyGain(buses.arp, duckCurve(N, kicks, { depth: 0.36, release: 0.08 }));
applyGain(buses.lead, duckCurve(N, kicks, { depth: 0.28, release: 0.08 }));

const drums = new Stereo(N);
for (const k of ['kick', 'snare', 'hats']) buses[k].mixInto(drums);
compressor(drums, { threshold: -12, ratio: 3.4, attack: 0.004, release: 0.055, makeup: 1.1 });
{
  // Intro bars 1–8 filtered break wakes up steadily into full clarity at Drop A
  const lvl = lane([[T(stepOf(1)), 0.36], [T(stepOf(5)), 0.5], [T(stepOf(9)), 0.65], [T(stepOf(15)), 0.84], [T(stepOf(17)), 1]]);
  for (let i = Math.round(T(stepOf(1)) * SR); i < Math.round(T(stepOf(17)) * SR); i++) { const g = lvl(i / SR); drums.L[i] *= g; drums.R[i] *= g; }
  const lp = lane([[T(stepOf(1)), 520], [T(stepOf(5)), 1100], [T(stepOf(9)), 3600]]);
  const a = Math.round(T(stepOf(1)) * SR), b = Math.round(T(stepOf(9)) * SR);
  const seg = new Stereo(b - a); seg.L.set(drums.L.subarray(a, b)); seg.R.set(drums.R.subarray(a, b));
  automatedLowpass(seg, lp, 1.1, a);
  drums.L.set(seg.L, a); drums.R.set(seg.R, a);
}

log('tight neuro room / glitch delay');
// Tight surgical cyber-room (1.35s vs TR01's 3.0s concert hall) + crisp dotted-16th ping-pong
const roomIn = new Stereo(N);
buses.keys.mixInto(roomIn, 0.24); buses.pad.mixInto(roomIn, 0.24); buses.lead.mixInto(roomIn, 0.14);
buses.chops.mixInto(roomIn, 0.22); buses.fx.mixInto(roomIn, 0.24); buses.snare.mixInto(roomIn, 0.08);
const cyberRoom = fdnReverb(roomIn, { rt60: 1.35, size: 0.72, damp: 6800, predelay: 0.012, hp: 280 });
applyGain(cyberRoom, duckCurve(N, kicks, { depth: 0.42, release: 0.11 }));

const delayIn = new Stereo(N);
buses.arp.mixInto(delayIn, 0.24); buses.chops.mixInto(delayIn, 0.32); buses.lead.mixInto(delayIn, 0.12);
const delay = pingPong(delayIn, { time: SPS * 3, feedback: 0.36, lp: 4600, hp: 360 });

log('summing');
const music = new Stereo(N);
drums.mixInto(music);
for (const k of ['keys', 'lead', 'chops', 'pad', 'arp', 'sub', 'reese', 'fx']) buses[k].mixInto(music);
cyberRoom.mixInto(music, 0.62); delay.mixInto(music, 0.58);

for (const s of F.stutters) stutter(music, T(s.from), T(s.to), s.slices.map(x => x * SPS), { crush: s.crush, pitchDrop: s.pitchDrop });
DNB.tapeStop(music, T(F.tapeStop.from), T(F.tapeStop.to), T(F.tapeStop.silentUntil));
{
  const codaMix = new Stereo(N);
  coda.keys.mixInto(codaMix); coda.pad.mixInto(codaMix); coda.fx.mixInto(codaMix);
  const codaRoomIn = new Stereo(N); coda.keys.mixInto(codaRoomIn, 0.34); coda.pad.mixInto(codaRoomIn, 0.28);
  const codaRoom = fdnReverb(codaRoomIn, { rt60: 2.6, size: 1.0, damp: 5400, predelay: 0.018, hp: 240 });
  codaRoom.mixInto(codaMix, 0.74);
  DNB.mixWindow(codaMix, music, T(CODA) - 0.01, N / SR);
}

log('master');
eqStereo(music, [['hp', 28, 0.7], ['peak', 310, 0.9, -1.4], ['highshelf', 9200, 0.7, 1.3]]);
compressor(music, { threshold: -13.5, ratio: 2.2, attack: 0.012, release: 0.14, knee: 7 });
const fadeA = Math.round((LEAD_IN + SONG + 1.4) * SR);
for (let i = fadeA; i < N; i++) { const g = Math.max(0, 1 - (i - fadeA) / (N - fadeA)) ** 2; music.L[i] *= g; music.R[i] *= g; }
for (let i = 0; i < Math.round(LEAD_IN * SR); i++) { music.L[i] = 0; music.R[i] = 0; }
const dropRms = rmsOf(music, Math.round(DROP[0] * SR), Math.round(DROP[1] * SR));
music.scale(dbToGain(-12.9) / dropRms);
const lim = limiter(music, { ceilingDb: -1.8, lookahead: 0.004, release: 0.065 });
log('limiter', JSON.stringify(lim), 'peak', gainToDb(peakOf(music)).toFixed(2), 'dBFS');

const rmsBars = (a, b) => gainToDb(rmsOf(music, Math.round(T(stepOf(a)) * SR), Math.round(T(stepOf(b + 1)) * SR))).toFixed(1);
log('loudness', score.sections.map(s => `${s.name} ${rmsBars(s.from, s.to)}`).join(' | '));

mkdirSync(join(ROOT, 'build'), { recursive: true });
mkdirSync(join(ROOT, 'assets/audio/candidates'), { recursive: true });
const wavPath = join(ROOT, 'build/synaptic-error-neuro-v2.wav');
const mp3Rel = 'assets/audio/candidates/synaptic-error-neuro-v2.mp3';
writeFileSync(wavPath, encodeWav(music));
// High-quality 256 kbps MP3 per owner quality-first directive (never overwrites original)
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wavPath, '-c:a', 'libmp3lame', '-b:a', '256k', '-ar', '44100', join(ROOT, mp3Rel)]);
const mp3Buf = readFileSync(join(ROOT, mp3Rel));
const mp3Hash = createHash('sha256').update(mp3Buf).digest('hex').slice(0, 16);
const pcmHash = createHash('sha256').update(Buffer.from(music.L.buffer)).update(Buffer.from(music.R.buffer)).digest('hex').slice(0, 16);
const onset = detectOnset([music.L, music.R], SR);

const meta = {
  id: 'synaptic-error',
  variant: 'neuro-v2',
  label: 'NEURO D&B · PILOT',
  file: mp3Rel,
  format: 'mp3',
  bitrateKbps: 256,
  sampleRate: SR,
  channels: 2,
  leadInSec: LEAD_IN,
  songSec: +SONG.toFixed(6),
  fileSec: +(music.n / SR).toFixed(6),
  syncOnsetSec: +onset.toFixed(6),
  pcmSha256_16: pcmHash,
  mp3Sha256_16: mp3Hash,
  mp3Bytes: mp3Buf.length,
  renderedWith: 'tools/render-synaptic-candidate.mjs',
};
writeFileSync(
  join(ROOT, 'src/tracks/synaptic-error/audio-candidate-meta.js'),
  `// GENERATED by tools/render-synaptic-candidate.mjs — non-destructive A/B comparison candidate.\n` +
  `// Original assets/audio/synaptic-error.mp3 and audio-meta.js are preserved untouched.\n` +
  `export const CANDIDATE_AUDIO_META = ${JSON.stringify(meta, null, 2)};\n`,
);
log('wrote', mp3Rel, (mp3Buf.length / 1e6).toFixed(2), 'MB', 'onset', onset.toFixed(4));
