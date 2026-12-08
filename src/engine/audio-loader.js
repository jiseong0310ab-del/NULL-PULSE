import { detectOnset } from './sync-onset.js';

// Fetch + decode a track and measure the decoder delay against the renderer's reference onset.
// Works with a *suspended* AudioContext, so decoding can happen before the user gesture;
// call ctx.resume() inside the gesture handler before playback (iOS Safari requirement).

export function createAudioContext() {
  const AC = window.AudioContext || window.webkitAudioContext;
  return new AC({ latencyHint: 'interactive' });
}

function decode(ctx, data) {
  return new Promise((resolve, reject) => {
    // old Safari only supports the callback form; modern browsers return a promise
    const p = ctx.decodeAudioData(data, resolve, reject);
    if (p && typeof p.then === 'function') p.then(resolve, reject);
  });
}

/**
 * @param {BaseAudioContext} ctx
 * @param {string} url
 * @param {{syncOnsetSec:number}} meta  generated audio-meta of the track
 * @param {{onProgress?:(r:number)=>void, signal?:AbortSignal}} [opt]
 * @returns {Promise<{buffer:AudioBuffer, decoderOffsetSec:number, measuredOnsetSec:number|null, suspicious:boolean}>}
 */
export async function loadTrackAudio(ctx, url, meta, { onProgress, signal } = {}) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`audio ${res.status} ${url}`);
  let data;
  const total = Number(res.headers.get('content-length')) || 0;
  if (res.body && total && onProgress) {
    const reader = res.body.getReader(), chunks = []; let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onProgress(got / total); }
    const u8 = new Uint8Array(got); let o = 0; for (const c of chunks) { u8.set(c, o); o += c.length; }
    data = u8.buffer;
  } else data = await res.arrayBuffer();
  onProgress?.(1);
  return decodeTrackAudio(ctx, data, meta);
}

/**
 * E8 EXTERNAL AUDIO: a recording that carries signed Content Credentials (C2PA) is shipped
 * byte-identical, so its loudness correction cannot be baked into the file. `meta.playbackGainDb`
 * (absent = 0 = untouched, every composed track) scales the decoded samples once, in place: the
 * stage, the library preview and the analyser all hear the corrected level, at no extra memory.
 * Returns the linear factor applied.
 */
export function applyPlaybackGain(buffer, gainDb) {
  if (!gainDb) return 1;
  const k = 10 ** (gainDb / 20);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] *= k;
  }
  return k;
}

/** Decode an already-fetched ArrayBuffer (lets the page prefetch before the user gesture). */
export async function decodeTrackAudio(ctx, data, meta) {
  const buffer = await decode(ctx, data);
  applyPlaybackGain(buffer, meta.playbackGainDb);
  const chans = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const measured = detectOnset(chans, buffer.sampleRate);
  let offset = measured == null ? 0 : measured - meta.syncOnsetSec;
  const suspicious = measured == null || Math.abs(offset) > 0.15;
  if (suspicious) offset = 0;
  return { buffer, decoderOffsetSec: offset, measuredOnsetSec: measured, suspicious };
}
