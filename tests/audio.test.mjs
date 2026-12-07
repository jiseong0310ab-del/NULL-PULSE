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

const mp3 = new URL(`../${AUDIO_META.file}`, import.meta.url);
const hasFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();

test('audio asset exists and matches audio-meta.js', () => {
  assert.ok(existsSync(mp3), 'mp3 missing — run npm run render');
  const buf = readFileSync(mp3);
  assert.equal(buf.length, AUDIO_META.mp3Bytes);
  assert.equal(createHash('sha256').update(buf).digest('hex').slice(0, 16), AUDIO_META.mp3Sha256_16);
  assert.ok(statSync(mp3).size < 3.5e6, 'keep the asset small for mobile');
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
