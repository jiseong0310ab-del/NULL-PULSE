#!/usr/bin/env node
// Lossless MP3 gain — the only change this project makes to an external recording.
//
//   node tools/audio-intel/mp3-gain.mjs <in.mp3> <out.mp3> --steps -1      (−1.5 dB)
//   node tools/audio-intel/mp3-gain.mjs <in.mp3> --scan                   (report global_gain range only)
//
// Every Layer III granule stores a `global_gain` (8 bits) that scales its dequantised spectrum
// by 2^((global_gain − 210) / 4). Adding n to every granule scales the decoded signal by exactly
// 2^(n/4) (n × 1.5 dB) — no decode, no re-encode, no generation loss, byte count unchanged; the
// same principle as mp3gain. Frame headers, main data, ID3 tags and Xing/LAME frames are copied
// as they are. CRC-protected frames get their CRC-16 recomputed.
//
// The library functions are pure (Uint8Array in, Uint8Array out) so tests can use them.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BITRATES = {
  1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],   // MPEG-1 Layer III
  2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],        // MPEG-2 / 2.5 Layer III
};
const RATES = { 1: [44100, 48000, 32000], 2: [22050, 24000, 16000], 25: [11025, 12000, 8000] };

/** Parse a Layer III frame header at `i`, or null. */
export function frameAt(b, i) {
  if (i + 4 > b.length || b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) return null;
  const ver = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3;
  if (ver === 1 || layer !== 1) return null; // reserved version, or not Layer III
  const mpeg = ver === 3 ? 1 : ver === 2 ? 2 : 25;
  const brI = b[i + 2] >> 4, srI = (b[i + 2] >> 2) & 3;
  if (brI === 0 || brI === 15 || srI === 3) return null;
  const bitrate = BITRATES[mpeg === 1 ? 1 : 2][brI] * 1000, rate = RATES[mpeg][srI];
  const padding = (b[i + 2] >> 1) & 1, crc = !(b[i + 1] & 1), mode = b[i + 3] >> 6;
  const channels = mode === 3 ? 1 : 2;
  const length = Math.floor(((mpeg === 1 ? 144 : 72) * bitrate) / rate) + padding;
  const sideLen = mpeg === 1 ? (channels === 1 ? 17 : 32) : (channels === 1 ? 9 : 17);
  return { mpeg, bitrate, rate, channels, crc, length, side: i + 4 + (crc ? 2 : 0), sideLen };
}

function id3v2Size(b) {
  if (b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return 0;
  const size = (b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9];
  return 10 + size + (b[5] & 0x10 ? 10 : 0);
}

/** Bit offsets (from the side-info start) of every global_gain field of a frame. */
export function gainOffsets(f) {
  const out = [];
  if (f.mpeg === 1) {
    let o = 9 + (f.channels === 1 ? 5 : 3) + 4 * f.channels;
    for (let gr = 0; gr < 2; gr++) for (let ch = 0; ch < f.channels; ch++) { out.push(o + 21); o += 59; }
  } else {
    let o = 8 + (f.channels === 1 ? 1 : 2);
    for (let ch = 0; ch < f.channels; ch++) { out.push(o + 21); o += 63; }
  }
  return out;
}

function getBits(b, byte0, bit, n) {
  let v = 0;
  for (let k = 0; k < n; k++) { const p = bit + k; v = (v << 1) | ((b[byte0 + (p >> 3)] >> (7 - (p & 7))) & 1); }
  return v;
}
function setBits(b, byte0, bit, n, v) {
  for (let k = 0; k < n; k++) {
    const p = bit + k, idx = byte0 + (p >> 3), m = 1 << (7 - (p & 7));
    if ((v >> (n - 1 - k)) & 1) b[idx] |= m; else b[idx] &= ~m;
  }
}
function crc16(bytes) {
  let crc = 0xffff;
  for (const x of bytes) for (let k = 7; k >= 0; k--) {
    const bit = ((crc >> 15) ^ (x >> k)) & 1;
    crc = ((crc << 1) & 0xffff) ^ (bit ? 0x8005 : 0);
  }
  return crc;
}

/** Walk the frames. Calls visit(frame, offset). Returns {frames, firstFrame, end}. */
export function walk(b, visit) {
  let i = id3v2Size(b), frames = 0, firstFrame = -1;
  while (i + 4 <= b.length) {
    const f = frameAt(b, i);
    if (!f || i + f.length > b.length) {
      if (frames === 0) { i++; continue; } // junk before the first frame
      break;                                // trailing tag (ID3v1 / APE) or truncated last frame
    }
    if (firstFrame < 0) firstFrame = i;
    visit?.(f, i); frames++; i += f.length;
  }
  return { frames, firstFrame, end: i };
}

// A granule with part2_3_length 0 carries no spectral data: it decodes to silence whatever its
// global_gain says (encoders often write 0 there), so it is left untouched and not counted.
const empty = (b, f, o) => getBits(b, f.side, o - 21, 12) === 0;

/** Range of global_gain over the granules that carry audio. */
export function scanGain(b) {
  let min = 255, max = 0, granules = 0, emptyGranules = 0;
  walk(b, f => {
    for (const o of gainOffsets(f)) {
      if (empty(b, f, o)) { emptyGranules++; continue; }
      const g = getBits(b, f.side, o, 8);
      min = Math.min(min, g); max = Math.max(max, g); granules++;
    }
  });
  return { min, max, granules, emptyGranules };
}

/** Copy of the file with every global_gain moved by `steps` (×1.5 dB). Throws if a value would clip at 0/255. */
export function applyGain(input, steps) {
  const b = Uint8Array.from(input);
  if (!Number.isInteger(steps)) throw new Error('steps must be an integer (1 step = 1.5 dB)');
  const s = scanGain(b);
  if (s.min + steps < 0 || s.max + steps > 255) throw new Error(`global_gain ${s.min}–${s.max} cannot move by ${steps} without clamping`);
  const { frames } = walk(b, f => {
    for (const o of gainOffsets(f)) if (!empty(b, f, o)) setBits(b, f.side, o, 8, getBits(b, f.side, o, 8) + steps);
    if (f.crc) {
      const c = crc16([b[f.side - 4 - 2 + 2], b[f.side - 4 - 2 + 3], ...b.subarray(f.side, f.side + f.sideLen)]);
      b[f.side - 2] = c >> 8; b[f.side - 1] = c & 0xff;
    }
  });
  return { bytes: b, frames, gainDb: steps * 1.5, scanBefore: s };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [inPath, outPath] = process.argv.slice(2).filter(a => !a.startsWith('--') && !/^-?\d+$/.test(a));
  const steps = Number(process.argv[process.argv.indexOf('--steps') + 1]);
  const input = readFileSync(inPath);
  if (process.argv.includes('--scan')) { console.log(JSON.stringify({ ...scanGain(input), ...walk(input) })); process.exit(0); }
  const { bytes, frames, gainDb, scanBefore } = applyGain(input, steps);
  writeFileSync(outPath, bytes);
  console.log(`${frames} frames · global_gain ${scanBefore.min}–${scanBefore.max} → ${scanBefore.min + steps}–${scanBefore.max + steps} · ${gainDb} dB · ${bytes.length} bytes`);
}
