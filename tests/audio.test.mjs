// Checks the committed audio asset against its generated metadata, and (when build/ exists
// and ffmpeg is installed) the measurable properties of the render.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { AUDIO_META } from '../src/tracks/lost-signal/audio-meta.js';
import { detectOnset } from '../src/engine/sync-onset.js';
import { TRACK } from '../src/tracks/lost-signal/track.js';
import { AUDIO_HARD_CEILING_BYTES } from '../tools/track-gate.mjs';

const mp3 = new URL(`../${AUDIO_META.file}`, import.meta.url);
const hasFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();

test('audio asset exists and matches audio-meta.js', () => {
  assert.ok(existsSync(mp3), 'mp3 missing — run npm run render');
  const buf = readFileSync(mp3);
  assert.equal(buf.length, AUDIO_META.mp3Bytes);
  assert.equal(createHash('sha256').update(buf).digest('hex').slice(0, 16), AUDIO_META.mp3Sha256_16);
  assert.ok(statSync(mp3).size < AUDIO_HARD_CEILING_BYTES, 'keep the asset within mobile OOM ceiling');
});

test('timeline constants agree: 48 bars @130 = song length, lead-in anchors bar 1', () => {
  assert.ok(Math.abs(AUDIO_META.songSec - 48 * 4 * 60 / 130) < 1e-6);
  assert.ok(Math.abs(TRACK.endAt - AUDIO_META.songSec) < 1e-5);
  assert.ok(AUDIO_META.syncOnsetSec >= AUDIO_META.leadInSec && AUDIO_META.syncOnsetSec < AUDIO_META.leadInSec + 0.01,
    'the reference onset must be the bar-1 piano attack');
  const s = AUDIO_META.sections.find(x => x.id === 'drop');
  assert.ok(Math.abs(s.start - TRACK.tempo.posToSec(17, 0)) < 1e-6);
});

function decodeWithFfmpeg(extra = []) {
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', ...extra, '-i', mp3.pathname, '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'], { maxBuffer: 64 << 20 });
  const f = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), n = f.length / 2;
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = f[2 * i]; R[i] = f[2 * i + 1]; }
  return [L, R];
}

test('decoded MP3: onset detector recovers the bar-1 anchor; no clipping', { skip: !hasFfmpeg && 'ffmpeg not installed' }, () => {
  const [L, R] = decodeWithFfmpeg();
  const on = detectOnset([L, R], 44100);
  assert.ok(Math.abs(on - AUDIO_META.syncOnsetSec) < 0.002, `decoder offset ${(on - AUDIO_META.syncOnsetSec) * 1000} ms`);
  let peak = 0; for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  assert.ok(peak < 1, `decoded peak ${peak} clips`);
  assert.ok(Math.abs(L.length / 44100 - AUDIO_META.fileSec) < 0.06);
});

const wav = new URL('../build/lost-signal.wav', import.meta.url);
test('render dynamics: intro and breakdown clearly quieter than the drops', { skip: !existsSync(wav) && 'build/lost-signal.wav not rendered' }, () => {
  const b = readFileSync(wav), data = new Float32Array(b.buffer, b.byteOffset + 44, (b.length - 44) / 4);
  const rmsDb = (bar0, bar1) => {
    const s0 = Math.round((0.5 + TRACK.tempo.posToSec(bar0, 0)) * 44100), s1 = Math.round((0.5 + TRACK.tempo.posToSec(bar1 + 1, 0)) * 44100);
    let acc = 0; for (let i = s0 * 2; i < s1 * 2; i++) acc += data[i] ** 2;
    return 10 * Math.log10(acc / ((s1 - s0) * 2));
  };
  const intro = rmsDb(1, 4), drop = rmsDb(17, 28), brk = rmsDb(29, 32), fin = rmsDb(37, 44);
  assert.ok(drop - intro > 7, `intro ${intro.toFixed(1)} vs drop ${drop.toFixed(1)} dB`);
  assert.ok(fin - brk > 4, `breakdown ${brk.toFixed(1)} vs final ${fin.toFixed(1)} dB`);
  let peak = 0; for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  assert.ok(peak <= 10 ** (-1 / 20) + 1e-6, 'master ceiling −1 dBFS');
});

// ---------------------------------------------------------------- TRACK 02 — SYNAPTIC ERROR
import { AUDIO_META as SE_META } from '../src/tracks/synaptic-error/audio-meta.js';
import * as SE_SCORE from '../src/tracks/synaptic-error/score.js';

const seMp3 = new URL(`../${SE_META.file}`, import.meta.url);
test('SYNAPTIC ERROR: asset exists, matches its metadata, stays small', () => {
  assert.ok(existsSync(seMp3), 'mp3 missing — run node tools/render-track.mjs synaptic-error');
  const buf = readFileSync(seMp3);
  assert.equal(buf.length, SE_META.mp3Bytes);
  assert.equal(createHash('sha256').update(buf).digest('hex').slice(0, 16), SE_META.mp3Sha256_16);
  assert.ok(buf.length < AUDIO_HARD_CEILING_BYTES);
  assert.equal(SE_META.renderedWith, 'tools/render-synaptic-error.mjs');
});

test('SYNAPTIC ERROR: 68 bars @155 = song length; lead-in anchors bar 1; sections from the score', () => {
  assert.ok(Math.abs(SE_META.songSec - 68 * 4 * 60 / 155) < 1e-5);
  assert.ok(SE_META.syncOnsetSec >= SE_META.leadInSec && SE_META.syncOnsetSec < SE_META.leadInSec + 0.01);
  assert.deepEqual(SE_META.sections.map(s => [s.id, s.fromBar, s.toBar]), SE_SCORE.SECTIONS.map(s => [s.id, s.from, s.to]));
  const dropB = SE_META.sections.find(s => s.id === 'drop-b');
  assert.ok(Math.abs(dropB.start - 48 * 16 * SE_SCORE.SEC_PER_STEP) < 1e-9);
});

test('SYNAPTIC ERROR decoded MP3: onset recovers bar 1; no clipping', { skip: !hasFfmpeg && 'ffmpeg not installed' }, () => {
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', seMp3.pathname, '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'], { maxBuffer: 64 << 20 });
  const f = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), n = f.length / 2;
  const L = new Float32Array(n), R = new Float32Array(n);
  let peak = 0;
  for (let i = 0; i < n; i++) { L[i] = f[2 * i]; R[i] = f[2 * i + 1]; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  const on = detectOnset([L, R], 44100);
  assert.ok(Math.abs(on - SE_META.syncOnsetSec) < 0.002, `decoder offset ${(on - SE_META.syncOnsetSec) * 1000} ms`);
  assert.ok(peak < 1, `decoded peak ${peak}`);
  assert.ok(Math.abs(n / 44100 - SE_META.fileSec) < 0.06);
});

const seWav = new URL('../build/synaptic-error.wav', import.meta.url);
test('SYNAPTIC ERROR render dynamics: piano intro, BREAK and tape stop sit under the drops', { skip: !existsSync(seWav) && 'build/synaptic-error.wav not rendered' }, () => {
  const b = readFileSync(seWav), data = new Float32Array(b.buffer, b.byteOffset + 44, (b.length - 44) / 4);
  const sps = SE_SCORE.SEC_PER_STEP;
  const rmsDb = (bar0, bar1) => {
    const s0 = Math.round((0.5 + (bar0 - 1) * 16 * sps) * 44100), s1 = Math.round((0.5 + bar1 * 16 * sps) * 44100);
    let acc = 0; for (let i = s0 * 2; i < s1 * 2; i++) acc += data[i] ** 2;
    return 10 * Math.log10(acc / ((s1 - s0) * 2));
  };
  const intro = rmsDb(1, 4), dropA = rmsDb(17, 32), brk = rmsDb(42, 44), dropB = rmsDb(49, 64), stop = rmsDb(66, 66);
  assert.ok(dropA - intro > 6, `intro ${intro.toFixed(1)} vs drop A ${dropA.toFixed(1)}`);
  assert.ok(dropB - brk > 6, `break ${brk.toFixed(1)} vs drop B ${dropB.toFixed(1)}`);
  assert.ok(dropB >= dropA - 0.5, 'DROP B is at least as dense as DROP A');
  assert.ok(dropA - stop > 4, 'the tape stop drains the energy');
  let peak = 0; for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  assert.ok(peak <= 10 ** (-1 / 20) + 1e-6, 'master ceiling −1 dBFS');
});

// ---------------------------------------------------------------- TRACK 03 — AFTERLIGHT
import { AUDIO_META as AL_META } from '../src/tracks/afterlight/audio-meta.js';
import * as AL_SCORE from '../src/tracks/afterlight/score.js';

const alMp3 = new URL(`../${AL_META.file}`, import.meta.url);
test('AFTERLIGHT: asset exists, matches its metadata, stays small', () => {
  assert.ok(existsSync(alMp3), 'mp3 missing — run npm run render:afterlight');
  const buf = readFileSync(alMp3);
  assert.equal(buf.length, AL_META.mp3Bytes);
  assert.equal(createHash('sha256').update(buf).digest('hex').slice(0, 16), AL_META.mp3Sha256_16);
  assert.ok(buf.length < AUDIO_HARD_CEILING_BYTES);
  assert.equal(AL_META.renderedWith, 'tools/render-afterlight.mjs');
});

test('AFTERLIGHT: 64 bars @146 = song length; lead-in anchors bar 1; sections from the score', () => {
  assert.ok(Math.abs(AL_META.songSec - 64 * 4 * 60 / 146) < 1e-5);
  assert.ok(AL_META.syncOnsetSec >= AL_META.leadInSec && AL_META.syncOnsetSec < AL_META.leadInSec + 0.015);
  assert.deepEqual(AL_META.sections.map(s => [s.id, s.fromBar, s.toBar]), AL_SCORE.SECTIONS.map(s => [s.id, s.from, s.to]));
  const lightA = AL_META.sections.find(s => s.id === 'light-a');
  const lightB = AL_META.sections.find(s => s.id === 'light-b');
  assert.ok(Math.abs(lightA.start - 16 * 16 * AL_SCORE.SEC_PER_STEP) < 1e-9);
  assert.ok(Math.abs(lightB.start - 48 * 16 * AL_SCORE.SEC_PER_STEP) < 1e-9);
});

test('AFTERLIGHT decoded MP3: onset recovers bar 1; no clipping', { skip: !hasFfmpeg && 'ffmpeg not installed' }, () => {
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', alMp3.pathname, '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'], { maxBuffer: 64 << 20 });
  const f = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), n = f.length / 2;
  const L = new Float32Array(n), R = new Float32Array(n);
  let peak = 0;
  for (let i = 0; i < n; i++) { L[i] = f[2 * i]; R[i] = f[2 * i + 1]; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  const on = detectOnset([L, R], 44100);
  assert.ok(Math.abs(on - AL_META.syncOnsetSec) < 0.002, `decoder offset ${(on - AL_META.syncOnsetSec) * 1000} ms`);
  assert.ok(peak < 1, `decoded peak ${peak}`);
  assert.ok(Math.abs(n / 44100 - AL_META.fileSec) < 0.06);
});

const alWav = new URL('../build/afterlight.wav', import.meta.url);
test('AFTERLIGHT render dynamics: DAWN/AFTERIMAGE/FADE breathe beneath LIGHT A & LIGHT B; bar 48.12 breath is silent', { skip: !existsSync(alWav) && 'build/afterlight.wav not rendered' }, () => {
  const b = readFileSync(alWav), data = new Float32Array(b.buffer, b.byteOffset + 44, (b.length - 44) / 4);
  const sps = AL_SCORE.SEC_PER_STEP;
  const rmsSpan = (pos0, pos1) => {
    const s0 = Math.round((0.5 + pos0 * sps) * 44100), s1 = Math.round((0.5 + pos1 * sps) * 44100);
    let acc = 0; for (let i = s0 * 2; i < s1 * 2; i++) acc += data[i] ** 2;
    return 10 * Math.log10(acc / Math.max(1, (s1 - s0) * 2) + 1e-12);
  };
  const rmsDb = (bar0, bar1) => rmsSpan((bar0 - 1) * 16, bar1 * 16);
  const dawn = rmsDb(1, 8), lightA = rmsDb(17, 32), afterimage = rmsDb(33, 40), lightB = rmsDb(49, 60), fade = rmsDb(61, 64);
  const breath = rmsSpan(47 * 16 + 12.2, 47 * 16 + 15.8);
  assert.ok(lightA - dawn > 4.0, `dawn ${dawn.toFixed(1)} vs light A ${lightA.toFixed(1)}`);
  assert.ok(lightB - afterimage > 2.5, `afterimage ${afterimage.toFixed(1)} vs light B ${lightB.toFixed(1)}`);
  assert.ok(lightB >= lightA - 0.5, `light B ${lightB.toFixed(1)} >= light A ${lightA.toFixed(1)}`);
  assert.ok(lightB - fade > 4.0, `fade ${fade.toFixed(1)} vs light B ${lightB.toFixed(1)}`);
  assert.ok(breath < -60, `bar 48 beat 4 silence ${breath.toFixed(1)} dB`);
  let peak = 0; for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  assert.ok(peak <= 10 ** (-1.9 / 20) + 1e-6, 'master ceiling −2 dBFS');
});

