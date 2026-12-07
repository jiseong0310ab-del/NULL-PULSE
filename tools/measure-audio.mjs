#!/usr/bin/env node
// Audio measurements for the P0 gate's "측정" row (TRACK_PRODUCTION_STANDARD §2): loudness, peaks,
// clipping, per-section dynamics, spectral balance and the sync onset — measured on the DECODED
// MP3 the game ships, not on the renderer's float master.
//
//   node tools/measure-audio.mjs <track-id> [--json]      (needs ffmpeg for MP3 decoding)
//
// Loudness follows ITU-R BS.1770-4 / EBU R128: K-weighting (1.5 kHz +4 dB shelf, 38 Hz high-pass),
// 400 ms blocks with 75 % overlap, −70 LUFS absolute gate, −10 LU relative gate. True peak is
// estimated with 4× windowed-sinc oversampling. Library functions are pure and take Float32Arrays.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Biquad } from './dsp/filters.mjs';
import { detectOnset } from '../src/engine/sync-onset.js';

const SR = 44100;

function kWeighted(ch) {
  const shelf = new Biquad('highshelf', 1500, 1 / Math.SQRT2, 4), hp = new Biquad('hp', 38, 0.5);
  const out = new Float64Array(ch.length);
  for (let i = 0; i < ch.length; i++) out[i] = hp.tick(shelf.tick(ch[i]));
  return out;
}

/** Mean-square energy of 400 ms K-weighted blocks (75 % overlap) between samples [a, b). */
function blocks(kl, kr, a = 0, b = kl.length) {
  const size = Math.round(0.4 * SR), hop = Math.round(0.1 * SR), out = [];
  for (let s = a; s + size <= b; s += hop) {
    let e = 0;
    for (let i = s; i < s + size; i++) e += kl[i] * kl[i] + kr[i] * kr[i];
    out.push(e / size);
  }
  return out;
}
const lufsOf = z => -0.691 + 10 * Math.log10(Math.max(1e-12, z));

function gated(zs) {
  const abs = zs.filter(z => lufsOf(z) > -70);
  if (!abs.length) return -Infinity;
  const rel = lufsOf(abs.reduce((s, z) => s + z, 0) / abs.length) - 10;
  const kept = abs.filter(z => lufsOf(z) > rel);
  return lufsOf(kept.reduce((s, z) => s + z, 0) / kept.length);
}

/** Integrated loudness (LUFS) of a stereo signal; with ranges, also each range's gated loudness. */
export function loudness(L, R, ranges = []) {
  const kl = kWeighted(L), kr = kWeighted(R);
  return {
    integrated: gated(blocks(kl, kr)),
    ranges: ranges.map(([a, b]) => gated(blocks(kl, kr, Math.max(0, Math.round(a * SR)), Math.min(kl.length, Math.round(b * SR))))),
  };
}
export const integratedLufs = (L, R) => loudness(L, R).integrated;

/** 4× oversampled peak (dBTP) with a 32-tap windowed sinc per phase. */
export function truePeak(L, R) {
  const taps = 16, phases = [0.25, 0.5, 0.75];
  const kernel = phases.map(f => Array.from({ length: taps * 2 }, (_, k) => {
    const x = k - taps + 1 - f, w = 0.5 + 0.5 * Math.cos(Math.PI * x / taps);
    return (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * w;
  }));
  let peak = 0;
  for (const ch of [L, R]) for (let i = taps; i < ch.length - taps; i++) {
    const v = Math.abs(ch[i]);
    if (v > peak) peak = v;
    if (v < peak * 0.5) continue; // inter-sample overs only matter near the peak
    for (const k of kernel) {
      let s = 0;
      for (let j = 0; j < taps * 2; j++) s += ch[i - taps + 1 + j] * k[j];
      if (Math.abs(s) > peak) peak = Math.abs(s);
    }
  }
  return 20 * Math.log10(peak);
}

/** Share of energy below `lo` Hz / above `hi` Hz in [a, b) seconds (one-pole splits, dB re total). */
export function bandShares(L, R, a, b, { lo = 120, hi = 8000 } = {}) {
  const s0 = Math.round(a * SR), s1 = Math.min(L.length, Math.round(b * SR));
  const lpA = Math.exp(-2 * Math.PI * lo / SR), hpA = Math.exp(-2 * Math.PI * hi / SR);
  let zl = 0, zh = 0, eT = 0, eL = 0, eH = 0;
  for (let i = s0; i < s1; i++) {
    const m = (L[i] + R[i]) / 2;
    zl = m * (1 - lpA) + zl * lpA; zh = m * (1 - hpA) + zh * hpA;
    const high = m - zh;
    eT += m * m; eL += zl * zl; eH += high * high;
  }
  const db = x => 10 * Math.log10(Math.max(1e-12, x / Math.max(1e-12, eT)));
  return { lowDb: db(eL), highDb: db(eH) };
}

/** Mid/side correlation in [a, b): +1 mono, 0 uncorrelated, < 0 phase trouble. */
export function correlation(L, R, a = 0, b = L.length / SR) {
  const s0 = Math.round(a * SR), s1 = Math.min(L.length, Math.round(b * SR));
  let lr = 0, ll = 0, rr = 0;
  for (let i = s0; i < s1; i++) { lr += L[i] * R[i]; ll += L[i] * L[i]; rr += R[i] * R[i]; }
  return lr / Math.sqrt(Math.max(1e-12, ll * rr));
}

export function decodeMp3(file) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 });
  const all = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  const n = all.length / 2, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = all[2 * i]; R[i] = all[2 * i + 1]; }
  return { L, R, sec: n / SR };
}

/** Everything the P0 standard asks to measure, for a track's decoded MP3 and its audio-meta. */
export function measureTrack(meta, { L, R, sec }) {
  const lead = meta.leadInSec, sections = meta.sections.map(s => ({ name: s.name, a: lead + s.start, b: lead + s.end }));
  const loud = loudness(L, R, sections.map(s => [s.a, s.b]));
  let clipped = 0, peak = 0;
  for (const ch of [L, R]) for (let i = 0; i < ch.length; i++) { const v = Math.abs(ch[i]); if (v > peak) peak = v; if (v >= 0.999) clipped++; }
  return {
    file: meta.file, decodedSec: +sec.toFixed(3), metaFileSec: meta.fileSec, songSec: meta.songSec,
    integratedLufs: +loud.integrated.toFixed(2),
    samplePeakDb: +(20 * Math.log10(peak)).toFixed(2),
    truePeakDb: +truePeak(L, R).toFixed(2),
    clippedSamples: clipped,
    onsetSec: +detectOnset([L, R], SR).toFixed(4), metaOnsetSec: meta.syncOnsetSec,
    correlation: +correlation(L, R).toFixed(3),
    sections: sections.map((s, i) => ({ name: s.name, lufs: +loud.ranges[i].toFixed(1), ...Object.fromEntries(Object.entries(bandShares(L, R, s.a, s.b)).map(([k, v]) => [k, +v.toFixed(1)])), correlation: +correlation(L, R, s.a, s.b).toFixed(2) })),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const id = process.argv[2], json = process.argv.includes('--json');
  if (!id || !existsSync(new URL(`../src/tracks/${id}/audio-meta.js`, import.meta.url))) { console.error('usage: node tools/measure-audio.mjs <track-id> [--json]'); process.exit(2); }
  const { AUDIO_META: meta } = await import(`../src/tracks/${id}/audio-meta.js`);
  const r = measureTrack(meta, decodeMp3(fileURLToPath(new URL(`../${meta.file}`, import.meta.url))));
  if (json) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`${id}: ${r.integratedLufs} LUFS · sample peak ${r.samplePeakDb} dBFS · true peak ${r.truePeakDb} dBTP · clipped ${r.clippedSamples} · decoded ${r.decodedSec}s (meta file ${r.metaFileSec}s) · onset ${r.onsetSec}s (meta ${r.metaOnsetSec}) · corr ${r.correlation}`);
    for (const s of r.sections) console.log(`  ${s.name.padEnd(10)} ${String(s.lufs).padStart(6)} LUFS · <120 Hz ${s.lowDb} dB · >8 kHz ${s.highDb} dB · corr ${s.correlation}`);
  }
}
