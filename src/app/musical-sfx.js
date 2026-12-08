// Musical input-reactive SFX engine for NULL//PULSE (Phase 02 / 03 / 05 foundation).
// Synthesizes track-tailored, key- and pitch-aware Web Audio feedback for PULSE, FLOW, TRACE,
// and HOLD actions without modifying original track audio or affecting judgment timing.
//
// Design rules:
// - Strictly non-scoring, zero latency penalty on judgment timestamps.
// - Per-track timbre palettes differentiate all 5 playable tracks while keeping success/miss legible.
// - Respects settings.sfx, polyphony caps, and cleans up all active voices/sustains on pause/stop.

const midiToHz = midi => 440 * 2 ** ((midi - 69) / 12);

/** Per-track sonic feedback profiles (Phase 05 remaster palettes). */
export const TRACK_SFX_PALETTES = Object.freeze({
  'lost-signal': {
    name: 'CRYSTALLINE SIGNAL',
    pulseWave: 'triangle',
    shimmerRatio: 2,
    clickFreq: 2600,
    clickGain: 0.032,
    flowWave: 'sine',
    traceWave: 'sine',
    filterHz: 5400,
    decayScale: 1.0,
    vocalCarve: false,
  },
  'synaptic-error': {
    name: 'NEURAL SNAP',
    pulseWave: 'sawtooth',
    shimmerRatio: 1.5,
    clickFreq: 3600,
    clickGain: 0.04,
    flowWave: 'triangle',
    traceWave: 'triangle',
    filterHz: 4200,
    decayScale: 0.82,
    vocalCarve: false,
  },
  afterlight: {
    name: 'GLASS RESONANCE',
    pulseWave: 'sine',
    shimmerRatio: 2.0,
    clickFreq: 3100,
    clickGain: 0.022,
    flowWave: 'sine',
    traceWave: 'sine',
    filterHz: 6200,
    decayScale: 1.28,
    vocalCarve: false,
  },
  'zero-division': {
    name: 'INDUSTRIAL RELAY',
    pulseWave: 'square',
    shimmerRatio: 1.5,
    clickFreq: 4100,
    clickGain: 0.042,
    flowWave: 'triangle',
    traceWave: 'triangle',
    filterHz: 3400,
    decayScale: 0.74,
    vocalCarve: false,
  },
  'false-memory': {
    name: 'ANALOG SHUTTER',
    pulseWave: 'sine',
    shimmerRatio: 2.0,
    clickFreq: 1850,
    clickGain: 0.024,
    flowWave: 'sine',
    traceWave: 'sine',
    // Warm low-pass + gentle presence dip so feedback never masks the dream-pop vocal
    filterHz: 2300,
    decayScale: 1.08,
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
export function playMusicalHit(audio, event, { trackId = 'lost-signal', root = 65 } = {}) {
  const ctx = audio?.ctx;
  if (!ctx || !audio.sfx || audio.settings?.sfx === 0 || audio.tones.size >= 14) return true;
  const pal = paletteFor(trackId);
  const now = ctx.currentTime;
  const rating = event.rating;
  const action = event.action;
  const role = event.role ?? (action === 'flow' ? 'flow' : action === 'trace' || action === 'trace-point' ? 'arp' : 'piano');
  const intensity = Math.max(0.55, Math.min(1.15, event.intensity ?? 1));

  // MISS / BAD: understated muted cue that never jars or masks vocals/melody
  if (rating === 'MISS' || rating === 'BAD') {
    const hz = midiToHz(root - (rating === 'MISS' ? 12 : 5));
    spawnVoice(audio, {
      when: now,
      type: 'triangle',
      freqStart: hz,
      freqEnd: hz * 0.78,
      dur: 0.055,
      gain: (rating === 'MISS' ? 0.018 : 0.026) * intensity,
      filterHz: 900,
    });
    return true;
  }

  // Choose musical frequency: prefer actual note MIDI (transposed into crisp sweet spot), else key-consonant interval
  let baseMidi = Number.isFinite(event.midi) ? event.midi : root + (rating === 'PERFECT' ? 12 : rating === 'GREAT' ? 7 : 3);
  if (pal.vocalCarve) {
    // Keep FALSE MEMORY tones softly tucked into warm low-mid or airy upper harmonic, away from vocal core
    while (baseMidi > 81) baseMidi -= 12;
    while (baseMidi < 60) baseMidi += 12;
  } else {
    while (baseMidi > 91) baseMidi -= 12;
    while (baseMidi < 57) baseMidi += 12;
  }
  const baseHz = midiToHz(baseMidi);
  const gradeGain = rating === 'PERFECT' ? 1 : rating === 'GREAT' ? 0.8 : 0.62;
  const dur = (action === 'trace' ? 0.14 : action === 'flow' ? 0.095 : 0.09) * pal.decayScale;

  // 1) Kick / Impact role: tight sub-body pulse + phase-lock transient
  if (role === 'kick' || role === 'impact') {
    spawnVoice(audio, {
      when: now,
      type: 'sine',
      freqStart: 138,
      freqEnd: 46,
      dur: 0.085,
      gain: 0.085 * gradeGain * intensity,
      attack: 0.003,
      filterHz: 420,
    });
    spawnVoice(audio, {
      when: now,
      type: pal.pulseWave,
      freqStart: baseHz,
      freqEnd: baseHz * 1.008,
      dur: 0.07 * pal.decayScale,
      gain: 0.042 * gradeGain * intensity,
      attack: 0.004,
      filterHz: pal.filterHz,
    });
    if (rating === 'PERFECT') {
      spawnClick(audio, now, pal.clickFreq, pal.clickGain * 1.15 * intensity);
    }
    return true;
  }

  // 2) FLOW: silky harmonic glide (distinct liquid sweep, never harsh in chains)
  if (action === 'flow') {
    spawnVoice(audio, {
      when: now,
      type: pal.flowWave,
      freqStart: baseHz * 0.94,
      freqEnd: baseHz * 1.12,
      dur,
      gain: 0.044 * gradeGain * intensity,
      attack: 0.011,
      filterHz: Math.min(pal.filterHz, 3400),
    });
    if (rating === 'PERFECT' && audio.tones.size < 12) {
      spawnVoice(audio, {
        when: now + 0.012,
        type: 'sine',
        freqStart: baseHz * 1.5,
        freqEnd: baseHz * 2.0,
        dur: dur * 0.85,
        gain: 0.022 * intensity,
        attack: 0.012,
        filterHz: pal.filterHz,
      });
    }
    return true;
  }

  // 3) TRACE head & checkpoints: luminous resonant progression
  if (action === 'trace' || action === 'trace-point') {
    const isHead = action === 'trace';
    spawnVoice(audio, {
      when: now,
      type: pal.traceWave,
      freqStart: baseHz,
      freqEnd: baseHz * (isHead ? 1.02 : 1.06),
      dur: isHead ? dur * 1.15 : 0.075 * pal.decayScale,
      gain: (isHead ? 0.052 : 0.042) * gradeGain * intensity,
      attack: isHead ? 0.005 : 0.008,
      filterHz: pal.filterHz,
    });
    if (rating === 'PERFECT' && audio.tones.size < 12) {
      spawnVoice(audio, {
        when: now,
        type: 'sine',
        freqStart: baseHz * pal.shimmerRatio,
        freqEnd: baseHz * pal.shimmerRatio * 1.01,
        dur: 0.11 * pal.decayScale,
        gain: (isHead ? 0.026 : 0.02) * intensity,
        attack: 0.005,
        filterHz: pal.filterHz,
      });
    }
    if (isHead) spawnClick(audio, now, pal.clickFreq * 0.9, pal.clickGain * 0.85 * intensity);
    return true;
  }

  // 4) Default PULSE (piano / lead / snare / arp): crisp tactile transient + pitch-locked chime
  const isSnare = role === 'snare';
  spawnVoice(audio, {
    when: now,
    type: pal.pulseWave,
    freqStart: baseHz,
    freqEnd: baseHz * (rating === 'PERFECT' ? 1.004 : 0.992),
    dur,
    gain: 0.048 * gradeGain * intensity,
    attack: 0.004,
    filterHz: pal.filterHz,
  });
  if (rating === 'PERFECT' && audio.tones.size < 12) {
    spawnVoice(audio, {
      when: now,
      type: 'sine',
      freqStart: baseHz * pal.shimmerRatio,
      freqEnd: baseHz * pal.shimmerRatio,
      dur: dur * 1.18,
      gain: 0.024 * intensity,
      attack: 0.004,
      filterHz: pal.filterHz,
    });
  }
  spawnClick(audio, now, isSnare ? pal.clickFreq * 1.25 : pal.clickFreq, pal.clickGain * (isSnare ? 1.2 : 1) * gradeGain * intensity);
  return true;
}

function spawnVoice(audio, { when, type, freqStart, freqEnd, dur, gain, attack = 0.006, filterHz = 5000 }) {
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
    dur: 0.022,
    gain,
    attack: 0.002,
    filterHz: freq * 1.8,
  });
}
