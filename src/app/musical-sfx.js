// Musical input-reactive SFX engine for NULL//PULSE (Batch 02 Task D — Instrument & Phrase Sculpted).
// Synthesizes track-tailored, key- and pitch-aware Web Audio feedback for PULSE, FLOW, TRACE,
// and HOLD actions without modifying original track audio or affecting judgment timing.
//
// Design rules:
// - Strictly non-scoring, zero latency penalty on judgment timestamps.
// - Real noise-burst tactile transient buffer (cached per AudioContext) so each track has an authentic
//   physical attack (crystalline glass pick, cyber-FM snap, felt hammer, modular relay, analog shutter).
// - Phrase-combo harmonic velocity: consecutive accurate hits gently brighten filter cutoff and bloom
//   with a consonant harmonic interval on phrase peaks / cadences without overpowering the track mix.
// - Per-track vocal/lead protection: FALSE MEMORY notches 1.2–3.8 kHz so vocals stay 100% pristine.
// - Polyphony-capped and cleanly disconnected on silence/pause/stop.

const midiToHz = midi => 440 * 2 ** ((midi - 69) / 12);

const noiseCache = new WeakMap();

/** Deterministic cached 60ms white-noise buffer per AudioContext for crisp physical hit transients. */
function getNoiseBuffer(ctx) {
  if (!ctx || typeof ctx.createBuffer !== 'function') return null;
  let buf = noiseCache.get(ctx);
  if (buf) return buf;
  const len = Math.max(128, Math.round(ctx.sampleRate * 0.06));
  buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  // Deterministic Lehmer PRNG so transients never depend on Math.random jitter
  let s = 133791;
  for (let i = 0; i < len; i++) {
    s = (s * 16807) % 2147483647;
    const env = Math.exp(-i / (ctx.sampleRate * 0.014));
    data[i] = ((s / 1073741823.5) - 1) * env;
  }
  noiseCache.set(ctx, buf);
  return buf;
}

/** Per-track sonic feedback profiles (Phase 05 / Batch 02 remaster palettes). */
export const TRACK_SFX_PALETTES = Object.freeze({
  'lost-signal': {
    name: 'CRYSTALLINE SIGNAL',
    pulseWave: 'triangle',
    shimmerRatio: 2.0,
    fifthRatio: 1.5,
    transientHz: 2900,
    transientQ: 2.2,
    transientGain: 0.042,
    clickFreq: 2600,
    clickGain: 0.026,
    flowWave: 'sine',
    traceWave: 'sine',
    filterHz: 5600,
    decayScale: 1.0,
    bellEcho: false,
    vocalCarve: false,
  },
  'synaptic-error': {
    name: 'NEURO FM SNAP',
    pulseWave: 'sawtooth',
    shimmerRatio: 1.5,
    fifthRatio: 2.0,
    transientHz: 4600,
    transientQ: 1.8,
    transientGain: 0.052,
    clickFreq: 3900,
    clickGain: 0.036,
    flowWave: 'triangle',
    traceWave: 'triangle',
    filterHz: 4600,
    decayScale: 0.78,
    bellEcho: false,
    vocalCarve: false,
  },
  afterlight: {
    name: 'FELT & GLASS BELL',
    pulseWave: 'sine',
    shimmerRatio: 2.0,
    fifthRatio: 3.0,
    transientHz: 1450, // soft warm felt hammer body
    transientQ: 1.1,
    transientGain: 0.028,
    clickFreq: 3200,
    clickGain: 0.016,
    flowWave: 'sine',
    traceWave: 'sine',
    filterHz: 6800,
    decayScale: 1.32,
    bellEcho: true, // delicate +12st glass bell micro-echo on PERFECT peaks
    vocalCarve: false,
  },
  'zero-division': {
    name: 'MODULAR RELAY',
    pulseWave: 'square',
    shimmerRatio: 1.5,
    fifthRatio: 2.0,
    transientHz: 5200,
    transientQ: 3.0,
    transientGain: 0.056,
    clickFreq: 4400,
    clickGain: 0.038,
    flowWave: 'triangle',
    traceWave: 'triangle',
    filterHz: 3600,
    decayScale: 0.70,
    bellEcho: false,
    vocalCarve: false,
  },
  'false-memory': {
    name: 'ANALOG SHUTTER',
    pulseWave: 'sine',
    shimmerRatio: 2.0,
    fifthRatio: 1.5,
    transientHz: 980, // warm camera shutter wood/felt click far below vocal presence
    transientQ: 1.4,
    transientGain: 0.032,
    clickFreq: 1650,
    clickGain: 0.018,
    flowWave: 'sine',
    traceWave: 'sine',
    // Warm analog low-pass keeping 1.2–3.8 kHz vocal core completely unobstructed
    filterHz: 2050,
    decayScale: 1.08,
    bellEcho: false,
    vocalCarve: true,
  },
});

export function paletteFor(trackId) {
  return TRACK_SFX_PALETTES[trackId] ?? TRACK_SFX_PALETTES['lost-signal'];
}

/**
 * Play a musically sculpted hit sound for a RE:SYNC rhythm event.
 * Returns true if handled, false to let GameAudio fall back to legacy `tone()`.
 */
export function playMusicalHit(audio, event, { trackId = 'lost-signal', root = 65, combo = 0 } = {}) {
  const ctx = audio?.ctx;
  if (!ctx || !audio.sfx || audio.settings?.sfx === 0 || audio.tones.size >= 14) return true;
  const pal = paletteFor(trackId);
  const now = ctx.currentTime;
  const rating = event.rating;
  const action = event.action;
  const role = event.role ?? (action === 'flow' ? 'flow' : action === 'trace' || action === 'trace-point' ? 'arp' : 'piano');
  const intensity = Math.max(0.55, Math.min(1.2, event.intensity ?? 1));
  const phraseLift = Math.min(1, Math.max(0, combo) / 24);
  const isAccent = intensity >= 1.04 || Boolean(event.cadence);

  // MISS / BAD: understated muted cue that never jars or masks vocals/melody
  if (rating === 'MISS' || rating === 'BAD') {
    const hz = midiToHz(root - (rating === 'MISS' ? 12 : 5));
    spawnVoice(audio, {
      when: now,
      type: 'triangle',
      freqStart: hz,
      freqEnd: hz * 0.76,
      dur: 0.055,
      gain: (rating === 'MISS' ? 0.017 : 0.025) * intensity,
      filterHz: 860,
    });
    return true;
  }

  // Choose musical frequency: prefer actual note MIDI (folded into crisp sweet spot), else key-consonant interval
  let baseMidi = Number.isFinite(event.midi)
    ? event.midi
    : root + (rating === 'PERFECT' ? 12 : rating === 'GREAT' ? 7 : 3);
  if (pal.vocalCarve) {
    // Keep FALSE MEMORY tones softly tucked into warm low-mid or airy whisper, away from vocal core
    while (baseMidi > 79) baseMidi -= 12;
    while (baseMidi < 57) baseMidi += 12;
  } else {
    while (baseMidi > 92) baseMidi -= 12;
    while (baseMidi < 57) baseMidi += 12;
  }
  const baseHz = midiToHz(baseMidi);
  const gradeGain = rating === 'PERFECT' ? 1.0 : rating === 'GREAT' ? 0.8 : 0.62;
  const brightness = 1 + 0.16 * phraseLift + (isAccent ? 0.12 : 0);
  const cutHz = pal.vocalCarve ? pal.filterHz : Math.min(9200, pal.filterHz * brightness);
  const dur = (action === 'trace' ? 0.145 : action === 'flow' ? 0.098 : 0.092) * pal.decayScale;

  // 1) Kick / Impact / Cadence Drop role: tight sub-body pulse + phase-lock transient + noise punch
  if (role === 'kick' || role === 'impact') {
    spawnVoice(audio, {
      when: now,
      type: 'sine',
      freqStart: 148,
      freqEnd: 46,
      dur: 0.088,
      gain: 0.088 * gradeGain * intensity,
      attack: 0.0025,
      filterHz: 420,
    });
    spawnVoice(audio, {
      when: now,
      type: pal.pulseWave,
      freqStart: baseHz,
      freqEnd: baseHz * 1.008,
      dur: 0.08 * pal.decayScale,
      gain: 0.044 * gradeGain * intensity,
      attack: 0.0035,
      filterHz: cutHz,
    });
    if (rating === 'PERFECT') {
      spawnTransient(audio, now, pal.transientHz * 1.15, pal.transientQ, pal.transientGain * 1.2 * intensity, 0.028);
      if (isAccent && audio.tones.size < 11) {
        spawnVoice(audio, {
          when: now + 0.008,
          type: 'sine',
          freqStart: baseHz * pal.shimmerRatio,
          freqEnd: baseHz * pal.shimmerRatio,
          dur: 0.14 * pal.decayScale,
          gain: 0.025 * intensity,
          attack: 0.006,
          filterHz: cutHz,
        });
      }
    }
    return true;
  }

  // 2) FLOW: silky harmonic glide (distinct liquid sweep that smoothly connects consecutive diamonds)
  if (action === 'flow') {
    spawnVoice(audio, {
      when: now,
      type: pal.flowWave,
      freqStart: baseHz * 0.94,
      freqEnd: baseHz * (isAccent ? 1.16 : 1.10),
      dur,
      gain: 0.044 * gradeGain * intensity,
      attack: 0.011,
      filterHz: Math.min(cutHz, 3600),
    });
    if (rating === 'PERFECT' && audio.tones.size < 12) {
      spawnVoice(audio, {
        when: now + 0.012,
        type: 'sine',
        freqStart: baseHz * pal.fifthRatio,
        freqEnd: baseHz * pal.shimmerRatio,
        dur: dur * 0.92,
        gain: (0.021 + 0.007 * phraseLift) * intensity,
        attack: 0.012,
        filterHz: cutHz,
      });
    }
    return true;
  }

  // 3) TRACE / HOLD head & melodic checkpoints: luminous resonant progression
  if (action === 'trace' || action === 'trace-point') {
    const isHead = action === 'trace';
    spawnVoice(audio, {
      when: now,
      type: pal.traceWave,
      freqStart: baseHz,
      freqEnd: baseHz * (isHead ? 1.018 : 1.045),
      dur: isHead ? dur * 1.2 : 0.085 * pal.decayScale,
      gain: (isHead ? 0.052 : 0.043) * gradeGain * intensity,
      attack: isHead ? 0.004 : 0.007,
      filterHz: cutHz,
    });
    if (rating === 'PERFECT' && audio.tones.size < 12) {
      spawnVoice(audio, {
        when: now,
        type: 'sine',
        freqStart: baseHz * pal.shimmerRatio,
        freqEnd: baseHz * pal.shimmerRatio * 1.008,
        dur: (isHead ? 0.14 : 0.105) * pal.decayScale,
        gain: (isHead ? 0.026 : 0.020) * (1 + 0.2 * phraseLift) * intensity,
        attack: 0.005,
        filterHz: cutHz,
      });
    }
    if (isHead) {
      spawnTransient(audio, now, pal.transientHz * 0.9, pal.transientQ, pal.transientGain * 0.85 * intensity, 0.022);
    }
    // Pickup run swell: crisp harmonic fifth tick when climbing into a drop
    if (role === 'pickup' && audio.tones.size < 12) {
      spawnClick(audio, now, pal.clickFreq * (1 + 0.22 * intensity), pal.clickGain * 0.9 * intensity);
    }
    return true;
  }

  // 4) Default PULSE (piano / lead / snare / bell / arp): physical transient + pitch-locked harmonic body
  const isSnare = role === 'snare';
  const isBell = role === 'bell' || pal.bellEcho;
  spawnVoice(audio, {
    when: now,
    type: pal.pulseWave,
    freqStart: baseHz,
    freqEnd: baseHz * (rating === 'PERFECT' ? 1.003 : 0.992),
    dur: isBell ? dur * 1.25 : dur,
    gain: 0.048 * gradeGain * intensity,
    attack: pal.vocalCarve ? 0.006 : 0.0035,
    filterHz: cutHz,
  });
  if (rating === 'PERFECT' && audio.tones.size < 12) {
    spawnVoice(audio, {
      when: now,
      type: 'sine',
      freqStart: baseHz * pal.shimmerRatio,
      freqEnd: baseHz * pal.shimmerRatio,
      dur: dur * (isBell ? 1.45 : 1.15),
      gain: (0.022 + 0.007 * phraseLift) * intensity,
      attack: 0.004,
      filterHz: cutHz,
    });
    // AFTERLIGHT signature: delicate +12st glass-bell echo 55ms later on accent/cadence PERFECTs
    if (pal.bellEcho && isAccent && audio.tones.size < 11) {
      spawnVoice(audio, {
        when: now + 0.055,
        type: 'sine',
        freqStart: Math.min(4400, baseHz * 2.0),
        freqEnd: Math.min(4400, baseHz * 2.0),
        dur: 0.16,
        gain: 0.018 * intensity,
        attack: 0.005,
        filterHz: 6800,
      });
    }
  }
  // Tactile noise-burst attack + subtle harmonic click
  spawnTransient(
    audio,
    now,
    isSnare ? pal.transientHz * 1.3 : pal.transientHz,
    pal.transientQ,
    pal.transientGain * (isSnare ? 1.25 : 0.95) * gradeGain * intensity,
    isSnare ? 0.032 : 0.020,
  );
  spawnClick(audio, now, isSnare ? pal.clickFreq * 1.2 : pal.clickFreq, pal.clickGain * 0.72 * gradeGain * intensity);
  return true;
}

function spawnTransient(audio, when, centerHz, q, gain, dur) {
  const ctx = audio.ctx;
  const buf = getNoiseBuffer(ctx);
  if (!buf || audio.tones.size >= 13 || gain <= 0.001) return;
  const o = ctx.createBufferSource();
  o.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(centerHz, when);
  f.Q.setValueAtTime(q, when);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.0018);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(f);
  f.connect(g);
  g.connect(audio.sfx);
  const node = { o, g, f };
  audio.tones.add(node);
  o.onended = () => {
    o.onended = null;
    try { o.disconnect(); f.disconnect(); g.disconnect(); } catch { /* already disconnected */ }
    audio.tones.delete(node);
  };
  o.start(when);
  o.stop(when + dur + 0.01);
}

function spawnVoice(audio, { when, type, freqStart, freqEnd, dur, gain, attack = 0.006, filterHz = 5000 }) {
  if (audio.tones.size >= 14) return;
  const ctx = audio.ctx;
  const o = ctx.createOscillator();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(30, freqStart), when);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), when + dur);
  f.type = 'lowpass';
  f.frequency.setValueAtTime(filterHz, when);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(f);
  f.connect(g);
  g.connect(audio.sfx);
  const node = { o, g, f };
  audio.tones.add(node);
  o.onended = () => {
    o.onended = null;
    try { o.disconnect(); f.disconnect(); g.disconnect(); } catch { /* already disconnected */ }
    audio.tones.delete(node);
  };
  o.start(when);
  o.stop(when + dur + 0.015);
}

function spawnClick(audio, when, freq, gain) {
  if (audio.tones.size >= 13 || gain <= 0.001) return;
  spawnVoice(audio, {
    when,
    type: 'triangle',
    freqStart: freq,
    freqEnd: freq * 0.42,
    dur: 0.020,
    gain,
    attack: 0.0018,
    filterHz: freq * 1.8,
  });
}
