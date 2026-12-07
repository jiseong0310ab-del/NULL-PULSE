#!/usr/bin/env node
// TRACK 04 — ZERO DIVISION offline render: score → stereo master → WAV → MP3 + audio-meta.js
//
//   node tools/render-track.mjs zero-division [--no-mp3] [--stems]
//
// Deterministic (seeded) pure-JS synthesis with the voices in tools/dsp/zero-division.mjs. The
// tempo map has time-signature changes (E1), so every time is TEMPO-based: a score `pos` is an
// absolute 16th step and 1 step = 1/12 s throughout; bar starts come from TEMPO.posToSec.
//
// Mix plan (docs/tracks/04-zero-division.md §2): integrated −10.5 ± 1 LUFS, true peak ≤ −1.0 dBTP,
// NULL ≥ 8 LU below the drops, kick fundamental 55 Hz, piano centred in 2–4 kHz. The master gain is
// solved by measuring BS.1770 loudness after the limiter (tools/measure-audio.mjs), not guessed.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SR, Stereo, lane, gainToDb, dbToGain } from './dsp/core.mjs';
import { eqStereo, automatedLowpass } from './dsp/filters.mjs';
import * as Z from './dsp/zero-division.mjs';
import { fdnReverb, pingPong, duckCurve, applyGain, compressor, peakOf, rmsOf, crushAutomation } from './dsp/effects.mjs';
import { writeTrackOutputs } from './dsp/output.mjs';
import { integratedLufs, loudness } from './measure-audio.mjs';
import { buildScore, SEC_PER_STEP as SPS, stepOf, sectionAtPos, TEMPO, STEPS } from '../src/tracks/zero-division/score.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const ID = 'zero-division';
// The float master is solved 0.25 LU hot: the shipped 192 kbps MP3 measures ≈ 0.25 LU under it
// (the encoder's low-pass removes K-weighted top end), and the P0 target is the decoded file's −10.5.
const TARGET_LUFS = -10.25;

const LEAD_IN = 0.5;   // digital silence before bar 1 (sync anchor + codec priming)
const TAIL = 3.2;      // the last D's ring and the hall after bar 96
const score = buildScore();
const SONG = STEPS * SPS;                      // 368 beats = 122.667 s
const N = Math.ceil((LEAD_IN + SONG + TAIL) * SR);
const T = pos => LEAD_IN + pos * SPS;
const sec = s => s * SPS;

const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s]`, ...a);

const W = (fromBar, toBar) => [T(stepOf(fromBar)), T(stepOf(toBar + 1))];
const REF = { drop: W(33, 40), quotient: W(13, 16), init: W(1, 4), null: W(65, 72), zero: W(73, 80), division: W(49, 56) };

// RMS targets (dBFS) in each bus's reference window — the balance of the drop.
const MIX = {
  kick:    { target: -15.2, ref: REF.drop },
  snare:   { target: -19.6, ref: REF.drop },
  hats:    { target: -26.5, ref: REF.drop },
  sub:     { target: -20.5, ref: REF.drop },
  reese:   { target: -23.5, ref: REF.drop },
  lead:    { target: -20.0, ref: REF.drop },
  counter: { target: -26.5, ref: REF.zero },
  stab:    { target: -25.0, ref: REF.drop },
  pad:     { target: -26.0, ref: REF.zero },
  piano:   { target: -22.5, ref: REF.quotient },
  arp:     { target: -27.0, ref: REF.zero },
  bell:    { target: -22.0, ref: REF.init },
  fx:      { target: null },
};
const names = Object.keys(MIX);
const buses = Object.fromEntries(names.map(k => [k, new Stereo(N)]));

// ------------------------------------------------------------------------------------- VOICES
log('glitch piano', score.piano.length);
score.piano.forEach((n, i) => Z.glitchPiano(buses.piano, T(n.pos), sec(n.len), n.midi, n.vel, { seed: i + 1, crush: n.crush, hold: n.hold, gain: n.chord ? 0.22 : 0.32 }));

log('light bell', score.bell.length);
score.bell.forEach((n, i) => Z.lightBell(buses.bell, T(n.pos), sec(n.len), n.midi, n.vel, { seed: 97 + i, gain: n.ghost ? 0.12 : 0.16 }));
for (const f of score.fx.freeze) Z.granularFreeze(buses.bell, T(f.from), T(f.to), sec(16) / 8);

log('division lead', score.melody.length);
const leadCut = lane(score.automation.leadCutoff.map(([p, v]) => [T(p), v]));
score.melody.forEach((n, i) => Z.divisionLead(buses.lead, T(n.pos), sec(n.len) * 0.94, n.midi, n.vel, { duty: n.duty, octave: !!n.octave, cutoff: leadCut(T(n.pos)), seed: 41 + i }));

log('counter', score.counter.length);
score.counter.forEach((n, i) => Z.divisionLead(buses.counter, T(n.pos), sec(n.len) * 0.97, n.midi, n.vel, { duty: 0.36, cutoff: 1900, seed: 401 + i, gain: 0.11 }));

log('pwm pad', score.pad.length);
score.pad.forEach((c, i) => {
  const slow = ['init', 'null', 'outro'].includes(c.section);
  Z.pwmPad(buses.pad, T(c.pos), sec(c.len), c.notes, { attack: slow ? 1.1 : 0.35, release: slow ? 2.2 : 0.8, bright: c.section === 'zero' ? 3400 : 2400, seed: 61 + i });
});

log('stabs', score.stab.length);
score.stab.forEach((s, i) => Z.stab(buses.stab, T(s.pos), sec(s.len), s.notes, s.vel, { seed: 71 + i }));

log('bass', score.bass.length);
for (const [i, n] of score.bass.entries()) {
  Z.subBass(buses.sub, T(n.pos), sec(n.len) * (n.sub ? 1 : 0.85), n.midi, n.vel, { attack: n.sub ? 0.04 : 0.003 });
  if (!n.sub) Z.reeseBass(buses.reese, T(n.pos), sec(n.len) * 0.85, n.midi + (n.octave ? 12 : 0), n.vel, { seed: 53 + i });
}

log('glass arp', score.arp.length);
score.arp.forEach((n, i) => Z.glassArp(buses.arp, T(n.pos), n.midi, n.vel, { p: [0.45, -0.3, 0.2, -0.5][i % 4], seed: 83 + i }));

log('drums');
const D = score.drums;
const drop4 = pos => ['divide', 'zero'].includes(sectionAtPos(pos)?.id);
for (const h of D.kick) Z.hardcoreKick(buses.kick, T(h.pos), h.vel, { drive: h.soft ? 1.3 : 3.4, decay: h.soft ? 0.3 : drop4(h.pos) ? 0.16 : 0.2 });
D.snare.forEach((h, i) => Z.breakSnare(buses.snare, T(h.pos), h.vel, { ghost: !!h.ghost, roll: !!h.roll, soft: !!h.soft, seed: 11 + i }));
D.clap.forEach((h, i) => Z.clap(buses.snare, T(h.pos), h.vel, { seed: 17 + i }));
D.tom.forEach(h => Z.breakSnare(buses.snare, T(h.pos), h.vel, { roll: true, seed: 900 + h.tone }));
D.hat.forEach((h, i) => Z.metalHat(buses.hats, T(h.pos), h.vel, { seed: 23 + i, p: i % 2 ? 0.28 : 0.16 }));
D.open.forEach((h, i) => Z.metalHat(buses.hats, T(h.pos), h.vel, { open: true, seed: 2023 + i, p: -0.2 }));
D.ride.forEach((h, i) => Z.ride(buses.hats, T(h.pos), h.vel, { seed: 29 + i }));
D.crash.forEach((h, i) => Z.crash(buses.hats, T(h.pos), h.vel, { seed: 31 + i }));
D.glitch.forEach((h, i) => Z.glitchTick(buses.fx, T(h.pos), h.vel, { p: i % 2 ? 0.5 : -0.5 }));

log('fx');
const F = score.fx;
for (const r of F.risers) Z.riser(buses.fx, T(r.from), T(r.to), { amount: r.amount });
for (const r of F.reverse) Z.crash(buses.fx, T(r.to), 0.7, { reverse: true, len: sec(r.len), gain: 0.22 });
for (const m of F.impacts) Z.impact(buses.fx, T(m.pos), m.size);
F.noise.forEach((b, i) => Z.noiseBurst(buses.fx, T(b.pos), sec(b.len), 0.8, { seed: 127 + i }));
// the final D: piano + light, nothing else (LAST_NOTE)
Z.glitchPiano(buses.piano, T(score.lastNote.pos), sec(score.lastNote.len), score.lastNote.midi, score.lastNote.vel, { seed: 777, crush: 0, gain: 0.34 });

// ------------------------------------------------------------------------------------- BUS PROCESSING
log('eq & calibration');
eqStereo(buses.kick, [['hp', 30, 0.7], ['peak', 55, 1.2, 2.0], ['peak', 320, 1.0, -3.0], ['peak', 3500, 1.0, 1.5]]);
eqStereo(buses.snare, [['hp', 150, 0.7], ['peak', 220, 1.2, 1.5], ['peak', 5500, 0.9, 1.0], ['lp', 12500, 0.7]]);
eqStereo(buses.hats, [['hp', 520, 0.7], ['highshelf', 11000, 0.7, -2.5]]);
eqStereo(buses.sub, [['hp', 32, 0.7], ['lp', 150, 0.7]]);
eqStereo(buses.reese, [['hp', 140, 0.7], ['peak', 900, 1.0, 1.5], ['lp', 4200, 0.7]]);
eqStereo(buses.lead, [['hp', 230, 0.7], ['peak', 2600, 0.9, 1.4], ['highshelf', 9000, 0.7, -1.5]]);
eqStereo(buses.counter, [['hp', 180, 0.7], ['lp', 6000, 0.7]]);
eqStereo(buses.stab, [['hp', 260, 0.7], ['peak', 1800, 1.0, 1.0], ['lp', 9000, 0.7]]);
eqStereo(buses.pad, [['hp', 170, 0.7], ['peak', 380, 0.9, -2.0]]);
eqStereo(buses.piano, [['hp', 90, 0.7], ['peak', 300, 0.8, -2.0], ['peak', 3000, 0.9, 2.0], ['highshelf', 9500, 0.7, -1.0]]);
eqStereo(buses.arp, [['hp', 420, 0.7], ['highshelf', 8000, 0.7, -1.0]]);
eqStereo(buses.bell, [['hp', 380, 0.7]]);

const gains = {};
for (const [k, m] of Object.entries(MIX)) {
  if (m.target == null) { gains[k] = 1; continue; }
  const r = rmsOf(buses[k], Math.round(m.ref[0] * SR), Math.round(m.ref[1] * SR));
  gains[k] = dbToGain(m.target) / Math.max(1e-9, r);
  buses[k].scale(gains[k]);
}
log('calibration gains (dB):', Object.fromEntries(Object.entries(gains).map(([k, g]) => [k, +gainToDb(g).toFixed(1)])));
const padLevel = lane(score.automation.padLevel.map(([p, v]) => [T(p), v]));
for (let i = 0; i < N; i++) { const g = padLevel(i / SR); buses.pad.L[i] *= g; buses.pad.R[i] *= g; }

// Sidechain: hardcore pump on the bass and stabs, breathing on pads, a touch on the lead
const kicks = score.sidechain.map(T);
applyGain(buses.sub, duckCurve(N, kicks, { depth: 0.92, attack: 0.002, release: 0.055, hold: 0.02 }));
applyGain(buses.reese, duckCurve(N, kicks, { depth: 0.85, attack: 0.002, release: 0.06, hold: 0.015 }));
applyGain(buses.stab, duckCurve(N, kicks, { depth: 0.4, release: 0.07 }));
applyGain(buses.pad, duckCurve(N, kicks, { depth: 0.55, release: 0.12 }));
applyGain(buses.arp, duckCurve(N, kicks, { depth: 0.25, release: 0.08 }));
applyGain(buses.lead, duckCurve(N, kicks, { depth: 0.16, release: 0.07 }));
applyGain(buses.counter, duckCurve(N, kicks, { depth: 0.3, release: 0.1 }));

const drums = new Stereo(N);
for (const k of ['kick', 'snare', 'hats']) buses[k].mixInto(drums);
compressor(drums, { threshold: -14, ratio: 2.6, attack: 0.004, release: 0.07, makeup: 1.0 });
// Hardcore drum clipper: the kick's first few milliseconds are rounded off here (≈ 3 dB) so the
// master limiter does not have to pump the whole mix to catch them.
softClip(drums, -3);

// ------------------------------------------------------------------------------------- SPACE
log('space: hall, room, ping-pong');
const hallIn = new Stereo(N);
buses.piano.mixInto(hallIn, 0.42);
buses.bell.mixInto(hallIn, 0.6);
buses.lead.mixInto(hallIn, 0.2);
buses.counter.mixInto(hallIn, 0.36);
buses.pad.mixInto(hallIn, 0.3);
buses.arp.mixInto(hallIn, 0.3);
buses.stab.mixInto(hallIn, 0.12);
buses.fx.mixInto(hallIn, 0.3);
const hall = fdnReverb(hallIn, { rt60: 2.6, size: 1.15, damp: 5200, predelay: 0.024, hp: 260, width: 1.25 });
applyGain(hall, duckCurve(N, kicks, { depth: 0.45, release: 0.12 }));
const roomIn = new Stereo(N);
buses.snare.mixInto(roomIn, 0.3);
const room = fdnReverb(roomIn, { rt60: 0.7, size: 0.5, damp: 7000, predelay: 0.006, hp: 380 });
// a dotted-eighth (3 steps = 0.25 s) ping-pong on the lead and the piano — space divided in time
const echoIn = new Stereo(N);
buses.lead.mixInto(echoIn, 0.35);
buses.piano.mixInto(echoIn, 0.28);
const echo = pingPong(echoIn, { time: 3 * SPS, feedback: 0.34, lp: 3600, hp: 420 });
applyGain(echo, duckCurve(N, kicks, { depth: 0.5, release: 0.1 }));

// ------------------------------------------------------------------------------------- SUM + STRUCTURE FX
log('summing');
const music = new Stereo(N);
drums.mixInto(music);
for (const k of ['sub', 'reese', 'lead', 'counter', 'stab', 'pad', 'piano', 'arp', 'bell', 'fx']) buses[k].mixInto(music);
hall.mixInto(music, 0.72);
room.mixInto(music, 0.42);
echo.mixInto(music, 0.55);

// Section fader ride: the dynamic arc of the song (dB). The drops sit at 0; INIT and NULL are
// rooms you hear from a distance (NULL ≥ 8 LU under the drops), builds stay under the drop they feed.
const RIDE = [[1, -3.5], [5, -2.5], [8, -1.5], [9, -2.2], [16, -2.2], [17, -1.3], [24, -1.3], [25, -2.6], [29, -2.0], [32, -0.8],
  [33, 0], [48, 0], [49, -0.6], [64, -0.6], [65, -7.0], [71, -7.0], [72, -4.0], [73, 0], [84, 0], [85, 0.4], [92, 0.4], [93, -2.0]];
{
  const g = lane(RIDE.map(([bar, db]) => [T(stepOf(bar)), db]));
  for (let i = 0; i < N; i++) { const k = dbToGain(g(i / SR)); music.L[i] *= k; music.R[i] *= k; }
}

log('structure: master low-pass, crush, stutters, collapse');
const lpLane = lane(score.automation.masterLowpass.map(([p, v]) => [T(p), v]));
automatedLowpass(music, lpLane, 0.72);
const crushLane = lane(score.automation.crush.map(([p, v]) => [T(p), v]));
crushAutomation(music, crushLane, T(stepOf(49)), T(stepOf(65)));
for (const s of F.stutters) {
  if (s.target === 'bell') continue; // INIT's freeze/stutter lives on the bell bus (applied above)
  Z.recursiveStutter(music, T(s.from), T(s.to), s.depth);
}
Z.tapeCollapse(music, T(F.collapse.from), T(F.collapse.to), { click: 0.35 });

// ------------------------------------------------------------------------------------- MASTER
log('mastering');
eqStereo(music, [['hp', 27, 0.7], ['peak', 250, 0.8, -1.0], ['peak', 3200, 1.0, 0.6], ['highshelf', 10500, 0.7, -0.8]]);
compressor(music, { threshold: -13, ratio: 1.8, attack: 0.012, release: 0.15, knee: 8 });
// tail fade and digital silence in the lead-in (exact onset anchor)
const fadeA = Math.round((LEAD_IN + SONG + 1.2) * SR);
for (let i = fadeA; i < N; i++) { const g = Math.max(0, 1 - (i - fadeA) / (N - fadeA)) ** 2; music.L[i] *= g; music.R[i] *= g; }
for (let i = 0; i < Math.round(LEAD_IN * SR); i++) { music.L[i] = 0; music.R[i] = 0; }

// Solve the master gain for TARGET_LUFS after the clipper and limiter (passes on a copy). The
// clipper rounds the kick transients that stick out above the ceiling (hardcore mastering practice)
// so the limiter only catches what is left.
// CEILING is a TRUE-peak ceiling (4× oversampled detector, Z.truePeakLimiter). MP3 encoding adds
// 1.0–1.3 dB of overshoot on top at the loudest downbeats (measured: −2.4 dBTP master → −1.1 dBTP
// decoded; −2.7 → −1.4), so −2.7 keeps the shipped file under the −1.0 dB peak target with margin.
const CEILING = -2.7, CLIP = dbToGain(CEILING + 1.2);
let gain = dbToGain(TARGET_LUFS - integratedLufs(music.L, music.R));
for (let pass = 0; pass < 4; pass++) {
  const trial = music.clone(); trial.scale(gain);
  softClipAbs(trial, CLIP);
  Z.truePeakLimiter(trial, { ceilingDb: CEILING, lookahead: 0.004, release: 0.06 });
  const got = integratedLufs(trial.L, trial.R);
  log(`loudness pass ${pass}: ${got.toFixed(2)} LUFS`);
  if (Math.abs(got - TARGET_LUFS) < 0.1) break;
  gain *= dbToGain(TARGET_LUFS - got);
}
music.scale(gain);
if (args.has('--diag')) { // how hard does the clipper work? (dB above its ceiling, per section)
  for (const s of score.sections) {
    const a = Math.round(T(stepOf(s.from)) * SR), b = Math.round(T(stepOf(s.to + 1)) * SR);
    let max = 0, over = 0;
    for (let i = a; i < b; i++) { const v = Math.max(Math.abs(music.L[i]), Math.abs(music.R[i])); if (v > CLIP) { over++; max = Math.max(max, 20 * Math.log10(v / CLIP)); } }
    log(`  CLIP ${s.name.padEnd(10)} max +${max.toFixed(1)} dB over · ${(100 * over / (b - a)).toFixed(2)}% of samples`);
  }
}
softClipAbs(music, CLIP);
const pre = args.has('--diag') ? music.clone() : null;
const lim = Z.truePeakLimiter(music, { ceilingDb: CEILING, lookahead: 0.004, release: 0.06 });
if (pre) { // where does the limiter work? per section: max gain reduction and share of time > 1 dB
  for (const s of score.sections) {
    const a = Math.round(T(stepOf(s.from)) * SR), b = Math.round(T(stepOf(s.to + 1)) * SR);
    let max = 0, over = 0, n = 0;
    for (let i = a; i < b; i += 16) {
      const p = Math.max(Math.abs(pre.L[i]), Math.abs(pre.R[i])), q = Math.max(Math.abs(music.L[i]), Math.abs(music.R[i]));
      if (p < 1e-4) continue;
      const gr = 20 * Math.log10(p / Math.max(1e-9, q)); n++;
      if (gr > max) max = gr; if (gr > 1) over++;
    }
    log(`  GR ${s.name.padEnd(10)} max ${max.toFixed(1)} dB · >1 dB ${(100 * over / Math.max(1, n)).toFixed(1)}%`);
  }
}
log('limiter', JSON.stringify(lim), 'peak', gainToDb(peakOf(music)).toFixed(2), 'dBFS');

const SECTIONS = score.sections;
const ranges = SECTIONS.map(s => [T(stepOf(s.from)), T(stepOf(s.to + 1))]);
const loud = loudness(music.L, music.R, ranges);
log('integrated', loud.integrated.toFixed(2), 'LUFS ·', SECTIONS.map((s, i) => `${s.name} ${loud.ranges[i].toFixed(1)}`).join(' | '));

writeTrackOutputs({
  root: ROOT, id: ID, music, leadIn: LEAD_IN, songSec: SONG, sections: SECTIONS, secPerStep: SPS,
  barStartSec: bar => TEMPO.posToSec(bar),
  renderedWith: 'tools/render-zero-division.mjs', mp3: !args.has('--no-mp3'),
  stems: args.has('--stems') ? { ...buses, hall, echo } : null, log,
});
log('done');

/** Soft clipper relative to the bus peak: transparent below `thresholdDb`, tanh knee above. */
function softClip(bus, thresholdDb) {
  const t = peakOf(bus) * dbToGain(thresholdDb), k = 1 / t;
  for (const ch of [bus.L, bus.R]) for (let i = 0; i < ch.length; i++) {
    const x = ch[i], a = Math.abs(x);
    if (a > t * 0.6) { const knee = t * 0.6; ch[i] = Math.sign(x) * (knee + (t - knee) * Math.tanh((a - knee) / (t - knee))); }
  }
  return k;
}

/** Soft clipper with an absolute ceiling `c` (linear): linear below 0.7·c, tanh into c above. */
function softClipAbs(bus, c) {
  const knee = 0.7 * c, room = c - knee;
  for (const ch of [bus.L, bus.R]) for (let i = 0; i < ch.length; i++) {
    const x = ch[i], a = Math.abs(x);
    if (a > knee) ch[i] = Math.sign(x) * (knee + room * Math.tanh((a - knee) / room));
  }
}
