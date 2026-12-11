// Lab audio: one AudioContext, an audible-time clock, a synthesized 120 BPM backing loop, clicks
// for calibration, and the hit-sound bus for playMusicalHit. Original synthesis, no assets.
import { getTransientBank, stopAll } from '../../src/app/musical-sfx.js';
import { BEAT, BAR } from './charts.js';

const hz = m => 440 * 2 ** ((m - 69) / 12);
// A minor loop: Am – F – C – G (one bar each).
const ROOTS = [45, 41, 48, 43];

export async function createLabAudio() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) throw new Error('Web Audio unavailable');
  const ctx = new AC({ latencyHint: 'interactive' });
  await ctx.resume();
  const master = ctx.createDynamicsCompressor(); master.threshold.value = -10; master.connect(ctx.destination);
  const music = ctx.createGain(); music.gain.value = 0.42; music.connect(master);
  const sfx = ctx.createGain(); sfx.gain.value = 0.55; sfx.connect(master);
  const hits = { ctx, sfx, tones: new Set(), sustains: new Map(), settings: { sfx: 75 } };
  getTransientBank(ctx);
  const sources = [];
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.25), ctx.sampleRate);
  { let seed = 1234; const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 1073741823.5 - 1) * Math.exp(-i / (ctx.sampleRate * 0.05)); } }

  function voice(t, d, f, end, g, type = 'sine', attack = 0.004) {
    const o = ctx.createOscillator(), a = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(15, end), t + d);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(Math.max(0.0002, g), t + Math.min(attack, d * 0.4));
    a.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(a); a.connect(music); o.start(t); o.stop(t + d + 0.02);
    o.onended = () => { o.disconnect(); a.disconnect(); }; sources.push(o);
  }
  function hiss(t, g, f, q = 0.9) {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain();
    s.buffer = noise; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; a.gain.value = g;
    s.connect(fl); fl.connect(a); a.connect(music); s.start(t);
    s.onended = () => { s.disconnect(); fl.disconnect(); a.disconnect(); }; sources.push(s);
  }
  const click = (t, accent) => { voice(t, 0.05, accent ? 1760 : 1320, accent ? 1700 : 1280, accent ? 0.3 : 0.2, 'square', 0.001); };

  return {
    ctx, hits,
    /** AudioContext time that is reaching the speaker now (output timestamp when trustworthy). */
    audibleNow() {
      const latency = ctx.outputLatency || ctx.baseLatency || 0;
      const ts = ctx.getOutputTimestamp?.();
      if (ts?.contextTime > 0 && ts.performanceTime > 0) {
        const age = (performance.now() - ts.performanceTime) / 1000, est = ts.contextTime + age;
        if (age >= -0.02 && age <= 0.15 && est <= ctx.currentTime + 0.025 && est >= ctx.currentTime - Math.max(0.5, latency + 0.1)) return Math.min(est, ctx.currentTime);
      }
      return Math.max(0, ctx.currentTime - latency);
    },
    /** Backing loop from song 0 (context time `start`) for `ms`; two count-in bars of clicks. */
    backing(start, ms, { countIn = 2 } = {}) {
      const bars = Math.ceil(ms / BAR);
      for (let bar = 0; bar < bars; bar++) {
        const t0 = start + (bar * BAR) / 1000;
        if (bar < countIn) { for (let b = 0; b < 4; b++) click(t0 + (b * BEAT) / 1000, b === 0); continue; }
        const root = ROOTS[(bar - countIn) % 4];
        for (let b = 0; b < 4; b++) {
          const t = t0 + (b * BEAT) / 1000;
          if (b % 2 === 0) { voice(t, 0.16, 130, 44, 0.62, 'sine', 0.002); hiss(t, 0.05, 1400); }
          else hiss(t, 0.22, 1900, 0.6);
          hiss(t + BEAT / 2000, 0.08, 7200, 1.2);
          voice(t, BEAT / 1000 * 0.9, hz(root), hz(root), 0.2, 'triangle', 0.01);
        }
        [0, 3, 7].forEach(iv => voice(t0, BAR / 1000 * 0.95, hz(root + 24 + iv), hz(root + 24 + iv), 0.025, 'sine', 0.2));
      }
    },
    /** Calibration clicks at song times (ms) relative to context time `start`. */
    clicks(start, times) { times.forEach((tm, i) => click(start + tm / 1000, i % 4 === 0)); },
    stopMusic() { for (const s of sources.splice(0)) { try { s.stop(); } catch {} } stopAll(hits); },
    async close() { this.stopMusic(); try { await ctx.close(); } catch {} },
  };
}
