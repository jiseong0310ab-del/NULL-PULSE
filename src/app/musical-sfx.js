// Musical input-reactive SFX engine for NULL//PULSE (RF-02~04 — Instrument, Material & Phrase Sculpted).
// Synthesizes track-tailored, key- and mode-aware Web Audio feedback for PULSE, FLOW, TRACE,
// HOLD, and PHASE actions without modifying original track audio or affecting judgment timing.
//
// Design rules:
// - Strictly non-scoring, zero latency penalty on judgment timestamps.
// - Five deterministic material transient buffers cached per AudioContext:
//   crystalline (pulse/pick), silk (flow), bowed (trace/hold), subBloom (phase/kick), shimmer (cadence/accent).
// - Gentle stereo panning mapped from normalized note coordinate x (clamped safely to [-0.72, 0.72]).
// - Continuous sustain lifecycle (`sustains` Map + `releaseSustain`, `resetSustains`, `stopAll`)
//   for click-free fadeouts on hold completion, break, pause, blur, or destroy.
// - Spectral vocal carve (~1.2–3.2 kHz peaking attenuation) for vocal tracks such as TR05 `false-memory`,
//   keeping lead vocals unmasked while preserving percussive attack clarity.
// - Bounded polyphony (`MAX_ACTIVE_VOICES = 14`) enforced via priority-aware voice stealing.

export const MAX_ACTIVE_VOICES = 14;
export const MAX_STEREO_PAN = 0.72;
export const TRANSIENT_MATERIALS = Object.freeze(['crystalline', 'silk', 'bowed', 'subBloom', 'shimmer']);

export const midiToHz = midi => 440 * 2 ** ((midi - 69) / 12);

const MODE_SCALES = Object.freeze({
  minor: Object.freeze([0, 2, 3, 5, 7, 8, 10, 12]),
  aeolian: Object.freeze([0, 2, 3, 5, 7, 8, 10, 12]),
  major: Object.freeze([0, 2, 4, 5, 7, 9, 11, 12]),
  ionian: Object.freeze([0, 2, 4, 5, 7, 9, 11, 12]),
  dorian: Object.freeze([0, 2, 3, 5, 7, 9, 10, 12]),
  lydian: Object.freeze([0, 2, 4, 6, 7, 9, 11, 12]),
  phrygian: Object.freeze([0, 1, 3, 5, 7, 8, 10, 12]),
});

const CLASSIC_ACTION_TO_V2 = Object.freeze({
  node: 'pulse',
  chain: 'flow',
  hold: 'trace',
  phase: 'phase',
  release: 'trace-point',
});

const SUPPORTED_ACTIONS = new Set(['pulse', 'flow', 'trace', 'trace-point', 'phase']);

const transientBankCache = new WeakMap();

/** Active continuous sustains keyed by note id / sustain id. */
export const sustains = new Map();

/** Track active audio contexts/instances for global stopAll() teardown. */
const trackedAudios = new Set();

/** Deterministic anti-fatigue tracker for consecutive identical-pitch strikes per audio instance. */
const repeatTracker = new WeakMap();

function nextRepeatVariation(audio, midi, when) {
  const prev = repeatTracker.get(audio);
  const sameNote = Boolean(prev && prev.midi === midi && Math.abs(when - prev.when) <= 0.38);
  const count = sameNote ? prev.count + 1 : 0;
  repeatTracker.set(audio, { midi, when, count });
  if (count === 0) return { filterMul: 1, transientMul: 1 };
  // Alternate gentle brightness/transient color without ever shifting pitch.
  const phase = count % 4;
  const filterMul = phase === 1 ? 0.92 : phase === 2 ? 1.06 : phase === 3 ? 0.95 : 1.03;
  const transientMul = phase % 2 === 1 ? 0.93 : 1.05;
  return { filterMul, transientMul };
}

function nextRand(state) {
  return (state * 16807) % 2147483647;
}

/**
 * Synthesize and cache 5 distinct deterministic material transient buffers per AudioContext.
 * @param {BaseAudioContext} ctx
 * @returns {Record<'crystalline'|'silk'|'bowed'|'subBloom'|'shimmer', AudioBuffer> | null}
 */
export function getTransientBank(ctx) {
  if (!ctx || typeof ctx.createBuffer !== 'function') return null;
  const cached = transientBankCache.get(ctx);
  if (cached) return cached;

  const sr = Number.isFinite(ctx.sampleRate) && ctx.sampleRate > 0 ? ctx.sampleRate : 44100;
  const makeBuffer = (sec, synth) => {
    const len = Math.max(128, Math.round(sr * sec));
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    synth(data, len, sr);
    for (let i = 0; i < len; i++) {
      const v = data[i];
      data[i] = Number.isFinite(v) ? Math.max(-0.98, Math.min(0.98, v)) : 0;
    }
    return buf;
  };

  // 1. Crystalline: crisp glass pick impulse + inharmonic crystal partials + fast exponential burst
  const crystalline = makeBuffer(0.058, (data, len) => {
    let s = 133791;
    for (let i = 0; i < len; i++) {
      s = nextRand(s);
      const t = i / sr;
      const white = (s / 1073741823.5) - 1;
      const env = Math.exp(-t / 0.010);
      const modal =
        0.48 * Math.sin(2 * Math.PI * 1920 * t) +
        0.32 * Math.sin(2 * Math.PI * 5299 * t) +
        0.20 * Math.sin(2 * Math.PI * 8110 * t);
      data[i] = (0.52 * white + 0.48 * modal) * env;
    }
  });

  // 2. Silk: smoothed lowpass satin air + gentle cosine onset (zero harsh click)
  const silk = makeBuffer(0.072, (data, len) => {
    let s = 294817;
    let lp = 0;
    const atk = Math.max(1, Math.round(sr * 0.008));
    for (let i = 0; i < len; i++) {
      s = nextRand(s);
      const t = i / sr;
      const white = (s / 1073741823.5) - 1;
      lp = 0.74 * lp + 0.26 * white;
      const fadeIn = i < atk ? 0.5 - 0.5 * Math.cos((Math.PI * i) / atk) : 1;
      const env = fadeIn * Math.exp(-t / 0.024);
      const breath = 0.35 * Math.sin(2 * Math.PI * (580 + 340 * Math.min(1, t / 0.05)) * t);
      data[i] = (0.72 * lp + breath) * env;
    }
  });

  // 3. Bowed: rosin glass friction with gentle 11ms ramp & rich harmonic continuity
  const bowed = makeBuffer(0.086, (data, len) => {
    let s = 519283;
    let lp = 0;
    const atk = Math.max(1, Math.round(sr * 0.011));
    for (let i = 0; i < len; i++) {
      s = nextRand(s);
      const t = i / sr;
      const white = (s / 1073741823.5) - 1;
      lp = 0.58 * lp + 0.42 * white;
      const rise = i < atk ? i / atk : 1;
      const mod = 0.85 + 0.15 * Math.sin(2 * Math.PI * 38 * t);
      const harmonic =
        0.44 * Math.sin(2 * Math.PI * 440 * t) +
        0.26 * Math.sin(2 * Math.PI * 880 * t) +
        0.16 * Math.sin(2 * Math.PI * 1320 * t);
      const env = rise * Math.exp(-Math.max(0, t - 0.011) / 0.032) * mod;
      data[i] = (0.42 * lp + 0.58 * harmonic) * env;
    }
  });

  // 4. Sub-bloom: punchy downward sub sweep + warm low-mid body thump
  const subBloom = makeBuffer(0.076, (data, len) => {
    let s = 771049;
    let phase = 0;
    let lp = 0;
    const atk = Math.max(1, Math.round(sr * 0.0025));
    for (let i = 0; i < len; i++) {
      s = nextRand(s);
      const t = i / sr;
      const freq = 44 + 112 * Math.exp(-t / 0.016);
      phase += (2 * Math.PI * freq) / sr;
      const white = (s / 1073741823.5) - 1;
      lp = 0.84 * lp + 0.16 * white;
      const fadeIn = i < atk ? i / atk : 1;
      const subEnv = fadeIn * Math.exp(-t / 0.026);
      const sub = 0.78 * Math.sin(phase) + 0.22 * Math.sin(phase * 2);
      const thump = 0.35 * lp * Math.exp(-t / 0.012);
      data[i] = sub * subEnv + thump;
    }
  });

  // 5. Shimmer: harmonic prism overtones + delicate high-air bloom
  const shimmer = makeBuffer(0.092, (data, len) => {
    let s = 918273;
    let prev = 0;
    const atk = Math.max(1, Math.round(sr * 0.012));
    for (let i = 0; i < len; i++) {
      s = nextRand(s);
      const t = i / sr;
      const white = (s / 1073741823.5) - 1;
      const hp = white - 0.78 * prev;
      prev = white;
      const fadeIn = i < atk ? 0.5 - 0.5 * Math.cos((Math.PI * i) / atk) : 1;
      const env = fadeIn * Math.exp(-Math.max(0, t - 0.006) / 0.034);
      const partials =
        0.34 * Math.sin(2 * Math.PI * 1318.5 * t) +
        0.30 * Math.sin(2 * Math.PI * 2637 * t) +
        0.22 * Math.sin(2 * Math.PI * 3955.5 * t) +
        0.16 * Math.sin(2 * Math.PI * 5292 * t);
      data[i] = (0.30 * hp + 0.70 * partials) * env;
    }
  });

  const bank = Object.freeze({ crystalline, silk, bowed, subBloom, shimmer });
  transientBankCache.set(ctx, bank);
  return bank;
}

/** Look up a single cached material transient buffer for an AudioContext. */
export function getTransientBuffer(ctx, material = 'crystalline') {
  const bank = getTransientBank(ctx);
  if (!bank) return null;
  return bank[material] ?? bank.crystalline;
}

/**
 * Select the physical material transient buffer from note kind/role/action/intensity/cadence.
 * @returns {'crystalline'|'silk'|'bowed'|'subBloom'|'shimmer'}
 */
export function selectTransientMaterial({
  action = 'pulse',
  kind = 'rhythm',
  role = null,
  intensity = 1,
  cadence = false,
  sustain = false,
} = {}) {
  const act = CLASSIC_ACTION_TO_V2[action] ?? action ?? kind;
  if (act === 'phase' || kind === 'phase' || role === 'kick' || role === 'impact') {
    return 'subBloom';
  }
  if (
    Boolean(cadence) ||
    (Number.isFinite(intensity) && intensity >= 1.08) ||
    role === 'bell' ||
    role === 'pickup' ||
    role === 'shimmer' ||
    role === 'accent'
  ) {
    return 'shimmer';
  }
  if (act === 'flow' || kind === 'chain' || role === 'flow' || role === 'bass') {
    return 'silk';
  }
  if (
    act === 'trace' ||
    act === 'trace-point' ||
    act === 'hold' ||
    kind === 'hold' ||
    role === 'arp' ||
    role === 'pad' ||
    Boolean(sustain)
  ) {
    return 'bowed';
  }
  return 'crystalline';
}

/** Map normalized arena coordinate x ([0, 1], center 0.5) to gentle stereo pan [-maxPan, maxPan]. */
export function computeStereoPan(x, maxPan = MAX_STEREO_PAN) {
  if (!Number.isFinite(x)) return 0;
  const clampedX = Math.max(0, Math.min(1, x));
  const raw = (clampedX - 0.5) * 2 * maxPan;
  const pan = Math.max(-maxPan, Math.min(maxPan, raw));
  return Object.is(pan, -0) ? 0 : pan;
}

/** Per-track sonic feedback profiles (Phase 05 / Batch 02 / RF-02~04 palettes). */
export const TRACK_SFX_PALETTES = Object.freeze({
  'lost-signal': {
    name: 'CRYSTALLINE SIGNAL',
    mode: 'minor',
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
    mode: 'minor',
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
    mode: 'major',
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
    mode: 'dorian',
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
    mode: 'minor',
    pulseWave: 'sine',
    shimmerRatio: 2.0,
    fifthRatio: 1.5,
    transientHz: 980, // warm camera shutter wood/felt click far below vocal presence
    transientQ: 1.4,
    transientGain: 0.032,
    clickFreq: 3900, // crisp upper-air edge above the 1.2–3.2 kHz vocal band
    clickGain: 0.016,
    flowWave: 'sine',
    traceWave: 'sine',
    // Warm analog roll-off paired with a 2000 Hz peaking carve (-9 dB across 1.2–3.2 kHz)
    filterHz: 3400,
    decayScale: 1.08,
    bellEcho: false,
    vocalCarve: true,
    vocalCarveHz: 2000,
    vocalCarveQ: 1.0,
    vocalCarveDb: -9,
  },
  'gravity-well': {
    name: 'SODIUM GRAVITY',
    mode: 'minor',
    pulseWave: 'triangle',
    shimmerRatio: 1.5, // hollow fifth metallic harmonic rather than bright octave sparkle
    fifthRatio: 2.0,
    transientHz: 1850, // weighted industrial iron-felt strike
    transientQ: 2.4,
    transientGain: 0.044,
    clickFreq: 2150,
    clickGain: 0.024,
    flowWave: 'sine',
    traceWave: 'triangle',
    filterHz: 4100, // dark sodium warmth without muddying mono sub
    decayScale: 1.18,
    bellEcho: false,
    vocalCarve: false,
  },
});

export function paletteFor(trackId) {
  return TRACK_SFX_PALETTES[trackId] ?? TRACK_SFX_PALETTES['lost-signal'];
}

export function shouldCarveVocals(trackId, pal = paletteFor(trackId), event = {}, options = {}) {
  return Boolean(trackId === 'false-memory' || pal?.vocalCarve || options?.vocalCarve || event?.vocalCarve);
}

/**
 * Resolve exact note MIDI pitch respecting chart MIDI values as well as track key & musical mode.
 */
export function resolveNoteMidi(event = {}, options = {}, pal = paletteFor(options.trackId ?? event.trackId)) {
  const root = Number.isFinite(options.root) ? options.root : (Number.isFinite(event.root) ? event.root : 65);
  const trackId = options.trackId ?? event.trackId ?? 'lost-signal';
  const vocalCarve = shouldCarveVocals(trackId, pal, event, options);
  const modeKey = String(options.mode ?? event.mode ?? pal?.mode ?? 'minor').toLowerCase();
  const scale = MODE_SCALES[modeKey] ?? MODE_SCALES.minor;
  const rating = event.rating ?? (event.kind === 'good' ? 'GOOD' : 'PERFECT');

  if (rating === 'MISS') return root - 12;
  if (rating === 'BAD') return root - (modeKey === 'phrygian' ? 1 : 5);

  let baseMidi;
  if (Number.isFinite(event.midi)) {
    baseMidi = event.midi;
  } else if (Number.isFinite(event.degree)) {
    const deg = Math.trunc(event.degree);
    const len = scale.length - 1;
    const oct = Math.floor(deg / len);
    const idx = ((deg % len) + len) % len;
    baseMidi = root + oct * 12 + scale[idx];
  } else if (rating === 'PERFECT') {
    baseMidi = root + 12;
  } else if (rating === 'GREAT') {
    baseMidi = root + scale[4];
  } else if (rating === 'RELEASE') {
    baseMidi = root + scale[1];
  } else {
    baseMidi = root + scale[2];
  }

  const maxMidi = vocalCarve ? 79 : 92;
  const minMidi = 57;
  while (baseMidi > maxMidi) baseMidi -= 12;
  while (baseMidi < minMidi) baseMidi += 12;
  return baseMidi;
}

// --------------------------------------------------------------------------- Safe AudioParam & Graph Helpers

function setParam(param, value, when) {
  if (!param) return;
  if (typeof param.setValueAtTime === 'function') param.setValueAtTime(value, when);
  else param.value = value;
}

function rampLinear(param, value, endTime) {
  if (!param) return;
  if (typeof param.linearRampToValueAtTime === 'function') param.linearRampToValueAtTime(value, endTime);
  else param.value = value;
}

function rampExp(param, value, endTime) {
  if (!param) return;
  const safe = Math.max(0.0001, value);
  if (typeof param.exponentialRampToValueAtTime === 'function') param.exponentialRampToValueAtTime(safe, endTime);
  else rampLinear(param, safe, endTime);
}

function glideParam(param, value, when, tc = 0.018) {
  if (!param) return;
  if (typeof param.setTargetAtTime === 'function') param.setTargetAtTime(value, when, tc);
  else if (typeof param.linearRampToValueAtTime === 'function') param.linearRampToValueAtTime(value, when + tc * 2);
  else setParam(param, value, when);
}

function cancelAndHold(param, when) {
  if (!param) return;
  if (typeof param.cancelAndHoldAtTime === 'function') {
    param.cancelAndHoldAtTime(when);
    return;
  }
  const cur = Number.isFinite(param.value) ? Math.max(0.0001, param.value) : 0.03;
  param.cancelScheduledValues?.(when);
  setParam(param, cur, when);
}

function createFilter(ctx, { type = 'lowpass', frequency = 5000, Q = 1, gain = 0 } = {}, when = 0) {
  if (!ctx || typeof ctx.createBiquadFilter !== 'function') return null;
  const f = ctx.createBiquadFilter();
  f.type = type;
  if (f.frequency) setParam(f.frequency, frequency, when);
  if (f.Q) setParam(f.Q, Q, when);
  if (f.gain && gain !== 0) setParam(f.gain, gain, when);
  return f;
}

function createVocalCarveFilter(ctx, pal, when) {
  return createFilter(
    ctx,
    {
      type: 'peaking',
      frequency: pal?.vocalCarveHz ?? 2000,
      Q: pal?.vocalCarveQ ?? 1.0,
      gain: pal?.vocalCarveDb ?? -9,
    },
    when,
  );
}

function createPanner(ctx, pan, when) {
  if (!ctx || typeof ctx.createStereoPanner !== 'function') return null;
  const p = ctx.createStereoPanner();
  if (p.pan) setParam(p.pan, pan, when);
  return p;
}

function connectChain(nodes) {
  const valid = nodes.filter(Boolean);
  for (let i = 0; i < valid.length - 1; i++) {
    valid[i].connect(valid[i + 1]);
  }
}

function disconnectVoiceNodes(node) {
  if (!node) return;
  if (node.o) node.o.onended = null;
  try { node.o?.disconnect?.(); } catch { /* already disconnected */ }
  try { node.f?.disconnect?.(); } catch { /* already disconnected */ }
  try { node.carveFilter?.disconnect?.(); } catch { /* already disconnected */ }
  try { node.g?.disconnect?.(); } catch { /* already disconnected */ }
  try { node.p?.disconnect?.(); } catch { /* already disconnected */ }
}

function ensureAudioContainers(audio) {
  if (!audio) return;
  trackedAudios.add(audio);
  if (!(audio.tones instanceof Set) && Object.isExtensible(audio)) {
    audio.tones = new Set();
  }
  if (!(audio.sustains instanceof Map) && Object.isExtensible(audio)) {
    audio.sustains = new Map();
  }
}

// --------------------------------------------------------------------------- Bounded Polyphony & Voice Stealing

function pickStealVictim(tones, incomingPriority) {
  let best = null;
  for (const node of tones) {
    const prio = node.isReleasing ? 0 : (node.priority ?? 2);
    if (incomingPriority < 3 && prio > incomingPriority) continue;
    if (!best) {
      best = { node, prio };
      continue;
    }
    if (prio < best.prio) {
      best = { node, prio };
    } else if (prio === best.prio && (node.startedAt ?? 0) < (best.node.startedAt ?? 0)) {
      best = { node, prio };
    }
  }
  return best?.node ?? null;
}

function stealVoice(audio, victim, when) {
  if (!victim) return;
  audio.tones?.delete(victim);
  if (victim.sustainId) {
    const entry = sustains.get(victim.sustainId) ?? (audio.sustains instanceof Map ? audio.sustains.get(victim.sustainId) : null);
    if (entry) {
      entry.voices = entry.voices.filter(v => v !== victim);
      if (entry.voices.length === 0) {
        sustains.delete(entry.id);
        if (audio.sustains instanceof Map) audio.sustains.delete(entry.id);
      }
    }
  }
  const t = Number.isFinite(when) ? when : (audio?.ctx?.currentTime ?? 0);
  if (victim.g?.gain) {
    cancelAndHold(victim.g.gain, t);
    rampLinear(victim.g.gain, 0.0001, t + 0.005);
  }
  if (victim.o) {
    if (!victim.stopped) {
      victim.stopped = true;
      victim.o.onended = () => disconnectVoiceNodes(victim);
      try { victim.o.stop(t + 0.007); } catch { disconnectVoiceNodes(victim); }
    } else {
      victim.o.onended = () => disconnectVoiceNodes(victim);
    }
  } else {
    disconnectVoiceNodes(victim);
  }
}

function ensureVoiceBudget(audio, incomingPriority, when) {
  if (!audio?.tones) return false;
  while (audio.tones.size >= MAX_ACTIVE_VOICES) {
    const victim = pickStealVictim(audio.tones, incomingPriority);
    if (!victim) return false;
    stealVoice(audio, victim, when);
  }
  return true;
}

// --------------------------------------------------------------------------- Sustain Lifecycle

function findEntryInMap(map, id) {
  if (!(map instanceof Map) || id == null) return null;
  if (map.has(id)) return map.get(id);
  for (const entry of map.values()) {
    if (entry.noteId === id || entry.group === id) return entry;
  }
  return null;
}

function findSustainEntry(audio, event) {
  const keys = [event.sustainId, event.id, event.group].filter(v => v != null);
  for (const key of keys) {
    const local = audio?.sustains instanceof Map ? findEntryInMap(audio.sustains, key) : null;
    if (local) return local;
    const global = findEntryInMap(sustains, key);
    if (global && global.audio === audio) return global;
  }
  return null;
}

function startSustain(audio, id, {
  when,
  wave,
  freq,
  gain,
  filterHz,
  pan,
  vocalCarve,
  pal,
  noteId = null,
  group = null,
  trackId = 'lost-signal',
  rating = 'PERFECT',
}) {
  if (!ensureVoiceBudget(audio, 4, when)) return null;
  const ctx = audio.ctx;
  const o = ctx.createOscillator();
  const f = createFilter(ctx, { type: 'lowpass', frequency: filterHz, Q: 0.9 }, when);
  const carveFilter = vocalCarve ? createVocalCarveFilter(ctx, pal, when) : null;
  const g = ctx.createGain();
  const p = createPanner(ctx, pan, when);

  o.type = wave;
  setParam(o.frequency, Math.max(30, freq), when);
  setParam(g.gain, 0.0001, when);
  rampLinear(g.gain, Math.max(0.0002, gain), when + 0.018);
  // Natural acoustic bloom settle so unattended sustains decay organically without droning
  if (typeof g.gain?.setTargetAtTime === 'function') {
    g.gain.setTargetAtTime(Math.max(0.0002, gain * 0.24), when + 0.25, 0.42);
  }

  connectChain([o, f, carveFilter, g, p, audio.sfx]);

  const voiceNode = {
    o,
    f,
    carveFilter,
    g,
    p,
    priority: 4,
    isSustain: true,
    isReleasing: false,
    stopped: false,
    sustainId: id,
    startedAt: when,
    pan,
    vocalCarve,
  };
  audio.tones.add(voiceNode);
  o.onended = () => {
    disconnectVoiceNodes(voiceNode);
    audio.tones.delete(voiceNode);
  };
  o.start(when);

  const voices = [voiceNode];

  // Optional consonant octave shimmer layer when headroom is comfortable
  if (rating === 'PERFECT' && audio.tones.size < MAX_ACTIVE_VOICES - 2) {
    const harm = spawnSustainHarmonic(audio, id, {
      when,
      freq: Math.min(4400, freq * (pal?.shimmerRatio ?? 2)),
      gain: gain * 0.36,
      filterHz: vocalCarve ? Math.min(filterHz, 3400) : filterHz,
      pan,
      vocalCarve,
      pal,
    });
    if (harm) voices.push(harm);
  }

  const entry = {
    id,
    noteId,
    group,
    audio,
    trackId,
    voices,
    freq,
    pan,
    gain,
    filterHz,
    vocalCarve,
    startedAt: when,
    updatedAt: when,
    releasing: false,
  };
  sustains.set(id, entry);
  if (audio.sustains instanceof Map) audio.sustains.set(id, entry);
  return entry;
}

function spawnSustainHarmonic(audio, sustainId, { when, freq, gain, filterHz, pan, vocalCarve, pal }) {
  if (!ensureVoiceBudget(audio, 2, when)) return null;
  const ctx = audio.ctx;
  const o = ctx.createOscillator();
  const f = createFilter(ctx, { type: 'lowpass', frequency: filterHz, Q: 0.7 }, when);
  const carveFilter = vocalCarve ? createVocalCarveFilter(ctx, pal, when) : null;
  const g = ctx.createGain();
  const p = createPanner(ctx, pan, when);

  o.type = 'sine';
  setParam(o.frequency, Math.max(30, freq), when);
  setParam(g.gain, 0.0001, when);
  rampLinear(g.gain, Math.max(0.0002, gain), when + 0.025);
  if (typeof g.gain?.setTargetAtTime === 'function') {
    g.gain.setTargetAtTime(Math.max(0.0002, gain * 0.18), when + 0.25, 0.38);
  }

  connectChain([o, f, carveFilter, g, p, audio.sfx]);

  const node = {
    o,
    f,
    carveFilter,
    g,
    p,
    priority: 2,
    isSustain: true,
    isReleasing: false,
    stopped: false,
    sustainId,
    startedAt: when,
    pan,
    vocalCarve,
  };
  audio.tones.add(node);
  o.onended = () => {
    disconnectVoiceNodes(node);
    audio.tones.delete(node);
  };
  o.start(when);
  return node;
}

function updateSustain(audio, entry, { when, freq, gain, filterHz, pan, pal }) {
  const prevFreq = Number.isFinite(entry.freq) && entry.freq > 0 ? entry.freq : freq;
  const contourMul = freq > prevFreq * 1.02 ? 1.12 : freq < prevFreq * 0.98 ? 0.9 : 1.0;
  const breathedFilterHz = entry.vocalCarve
    ? Math.min(pal?.filterHz ?? 3400, filterHz * Math.min(1.04, contourMul))
    : Math.min(9200, Math.max(900, filterHz * contourMul));
  entry.freq = freq;
  entry.pan = pan;
  entry.gain = gain;
  entry.filterHz = breathedFilterHz;
  entry.updatedAt = when;

  entry.voices.forEach((v, idx) => {
    const targetFreq = idx === 0 ? freq : Math.min(4400, freq * (pal?.shimmerRatio ?? 2));
    const targetGain = idx === 0 ? gain : gain * 0.36;
    if (v.o?.frequency) glideParam(v.o.frequency, Math.max(30, targetFreq), when, 0.018);
    if (v.f?.frequency) glideParam(v.f.frequency, breathedFilterHz, when, 0.024);
    if (v.p?.pan) glideParam(v.p.pan, pan, when, 0.016);
    if (v.g?.gain) {
      cancelAndHold(v.g.gain, when);
      rampLinear(v.g.gain, Math.max(0.0002, targetGain), when + 0.016);
      if (typeof v.g.gain.setTargetAtTime === 'function') {
        v.g.gain.setTargetAtTime(Math.max(0.0002, targetGain * 0.24), when + 0.24, 0.42);
      }
    }
    v.pan = pan;
  });
  return entry;
}

/**
 * Release an active sustain cleanly without clicks.
 * Accepts either `(id, when)` or `(audio, id, when)`.
 * @returns {boolean}
 */
export function releaseSustain(idOrAudio, whenOrId, maybeWhen, extra = {}) {
  let audio = null;
  let id = null;
  let when;
  if (idOrAudio && typeof idOrAudio === 'object') {
    audio = idOrAudio;
    id = whenOrId;
    when = maybeWhen;
  } else {
    id = idOrAudio;
    when = whenOrId;
  }
  if (id == null) return false;

  let entry = null;
  if (audio?.sustains instanceof Map) {
    entry = findEntryInMap(audio.sustains, id);
  }
  if (!entry) {
    entry = findEntryInMap(sustains, id);
    if (entry && audio && entry.audio !== audio) entry = null;
  }
  if (!entry) return false;

  const targetAudio = audio ?? entry.audio;
  const ctx = targetAudio?.ctx;
  const now = Number.isFinite(ctx?.currentTime) ? ctx.currentTime : 0;
  const t = Number.isFinite(when) ? Math.max(now, when) : now;
  const releaseSec = Number.isFinite(extra.releaseSec) ? Math.max(0.008, extra.releaseSec) : 0.032;

  entry.releasing = true;
  sustains.delete(entry.id);
  if (targetAudio?.sustains instanceof Map) {
    targetAudio.sustains.delete(entry.id);
  }

  for (const v of entry.voices) {
    v.priority = 0;
    v.isReleasing = true;
    v.stealable = true;
    if (v.g?.gain) {
      cancelAndHold(v.g.gain, t);
      rampLinear(v.g.gain, 0.0001, t + releaseSec);
    }
    if (v.o && !v.stopped) {
      v.stopped = true;
      try {
        v.o.stop(t + releaseSec + 0.012);
      } catch {
        /* already stopped */
      }
    }
  }
  return true;
}

/**
 * Release all active sustains cleanly (optionally scoped to a specific `audio` instance).
 * @returns {number} count of released sustains
 */
export function resetSustains(audio = null, when = undefined) {
  let count = 0;
  const targets = [];
  if (audio) {
    if (audio.sustains instanceof Map) {
      for (const entry of audio.sustains.values()) targets.push(entry);
    }
    for (const entry of sustains.values()) {
      if (entry.audio === audio && !targets.includes(entry)) targets.push(entry);
    }
  } else {
    for (const entry of sustains.values()) targets.push(entry);
  }

  for (const entry of targets) {
    if (releaseSustain(entry.audio ?? audio, entry.id, when, { releaseSec: 0.022 })) count++;
  }
  if (audio?.sustains instanceof Map) audio.sustains.clear();
  if (!audio) sustains.clear();
  return count;
}

/**
 * Cleanly release all sustains and stop/disconnect all active voices (pause, blur, stop, or destroy).
 * @returns {number} count of released sustains
 */
export function stopAll(audio = null, when = undefined) {
  const released = resetSustains(audio, when);
  const targets = audio ? [audio] : [...trackedAudios];
  for (const a of targets) {
    if (a?.tones) {
      for (const node of [...a.tones]) {
        const ctx = a.ctx;
        const now = Number.isFinite(ctx?.currentTime) ? ctx.currentTime : 0;
        const t = Number.isFinite(when) ? Math.max(now, when) : now;
        if (node.g?.gain) {
          cancelAndHold(node.g.gain, t);
          rampLinear(node.g.gain, 0.0001, t + 0.014);
        }
        if (ctx?.state === 'running' && node.isReleasing) {
          a.tones.delete(node);
        } else {
          if (node.o && !node.stopped) {
            node.stopped = true;
            try { node.o.stop(); } catch { /* already stopped */ }
          }
          disconnectVoiceNodes(node);
          a.tones.delete(node);
        }
      }
      a.tones.clear();
    }
    if (a?.sustains instanceof Map) a.sustains.clear();
    if (!audio) trackedAudios.delete(a);
  }
  return released;
}

// --------------------------------------------------------------------------- Main Playback API

/**
 * Play a musically sculpted hit/sustain sound for Classic or RE:SYNC V2 rhythm events.
 * Returns true if handled, false to let GameAudio fall back to legacy `tone()`.
 */
export function playMusicalHit(audio, event, options = {}) {
  if (!event || typeof event !== 'object') return false;

  const rawAction = event.action ?? (event.kind === 'rhythm' ? 'pulse' : null);
  const action = CLASSIC_ACTION_TO_V2[rawAction] ?? rawAction;
  if (!SUPPORTED_ACTIONS.has(action)) return false;

  const ctx = audio?.ctx;
  if (!ctx || !audio.sfx || audio.settings?.sfx === 0) return true;

  ensureAudioContainers(audio);

  const trackId = options.trackId ?? event.trackId ?? 'lost-signal';
  const root = Number.isFinite(options.root) ? options.root : (Number.isFinite(event.root) ? event.root : 65);
  const combo = Number.isFinite(options.combo) ? options.combo : (Number.isFinite(event.combo) ? event.combo : 0);
  const pal = paletteFor(trackId);
  const vocalCarve = shouldCarveVocals(trackId, pal, event, options);
  const now = Number.isFinite(options.when) ? Math.max(ctx.currentTime ?? 0, options.when) : (ctx.currentTime ?? 0);
  const rating = event.rating ?? (event.kind === 'good' ? 'GOOD' : 'PERFECT');
  const isClassicHold = rawAction === 'hold';
  const isClassicChain = rawAction === 'chain';
  const role =
    event.role ??
    (action === 'flow' ? 'flow' : action === 'trace' || action === 'trace-point' ? 'arp' : action === 'phase' ? 'kick' : 'piano');
  const intensity = Math.max(0.55, Math.min(1.25, Number.isFinite(event.intensity) ? event.intensity : 1));
  const phraseLift = Math.min(1, Math.max(0, combo) / 24);
  const isAccent = intensity >= 1.04 || Boolean(event.cadence) || Boolean(event.link);
  const pan = computeStereoPan(event.x);
  const baseMidi = resolveNoteMidi(event, { ...options, trackId, root }, pal);
  const baseHz = midiToHz(baseMidi);
  const material = selectTransientMaterial({
    action: rawAction ?? action,
    kind: event.kind,
    role,
    intensity,
    cadence: Boolean(event.cadence),
    sustain: Boolean(event.sustain),
  });

  const sfxMode = options.sfxMode ?? audio.settings?.sfxMode ?? 'musical';
  const gradeGain = rating === 'PERFECT' ? 1.0 : rating === 'GREAT' ? 0.8 : 0.62;
  const gradeFilter = rating === 'PERFECT' ? 1.0 : rating === 'GREAT' ? 0.90 : 0.72;

  // MINIMAL covers all rhythm judgements, including terminal grades. No continuous
  // voice, transient or ornament; release any matching musical sustain first.
  if (sfxMode === 'minimal') {
    const existing = findSustainEntry(audio, event);
    if (existing) releaseSustain(audio, existing.id, now, { releaseSec: 0.022 });
    spawnVoice(audio, {
      when: now,
      type: 'sine',
      freqStart: baseHz,
      freqEnd: baseHz,
      dur: 0.055,
      gain: 0.040 * gradeGain * intensity,
      attack: 0.003,
      filterHz: 2600 * gradeFilter,
      pan,
      vocalCarve: false,
      pal,
      priority: 3,
    });
    return true;
  }

  // Hold completion: cleanly release active sustain + delicate harmonic completion bloom
  if (rating === 'HOLD') {
    const existing = findSustainEntry(audio, event);
    if (existing) releaseSustain(audio, existing.id, now, { releaseSec: 0.04 });
    else if (event.id != null) releaseSustain(audio, event.id, now, { releaseSec: 0.04 });

    const cutHz = vocalCarve ? pal.filterHz : Math.min(9200, pal.filterHz * (1 + 0.16 * phraseLift));
    spawnVoice(audio, {
      when: now,
      type: 'sine',
      freqStart: baseHz * pal.shimmerRatio,
      freqEnd: baseHz * pal.shimmerRatio * 1.006,
      dur: 0.12 * pal.decayScale,
      gain: 0.032 * intensity,
      attack: 0.005,
      filterHz: cutHz,
      pan,
      vocalCarve,
      pal,
      priority: 3,
    });
    spawnTransient(audio, {
      when: now,
      centerHz: pal.transientHz,
      q: pal.transientQ,
      gain: pal.transientGain * 0.72 * intensity,
      dur: 0.022,
      material: 'shimmer',
      pan,
      vocalCarve,
      pal,
      priority: 2,
    });
    return true;
  }

  // Early release / MISS / BAD: cleanly release any active sustain & emit understated muted cue
  if (rating === 'RELEASE' || rating === 'MISS' || rating === 'BAD') {
    const existing = findSustainEntry(audio, event);
    if (existing) releaseSustain(audio, existing.id, now, { releaseSec: 0.020 });
    else if (event.id != null) releaseSustain(audio, event.id, now, { releaseSec: 0.020 });

    const dropHz = rating === 'RELEASE' ? baseHz : midiToHz(baseMidi);
    spawnVoice(audio, {
      when: now,
      type: 'triangle',
      freqStart: dropHz,
      freqEnd: dropHz * (rating === 'RELEASE' ? 0.84 : 0.76),
      dur: rating === 'RELEASE' ? 0.048 : 0.055,
      gain: (rating === 'MISS' ? 0.017 : rating === 'RELEASE' ? 0.020 : 0.025) * intensity,
      filterHz: 860,
      pan,
      vocalCarve: false,
      pal,
      priority: 2,
    });
    return true;
  }

  const repeatVar = nextRepeatVariation(audio, baseMidi, now);
  const brightness = (1 + 0.16 * phraseLift + (isAccent ? 0.12 : 0)) * gradeFilter * repeatVar.filterMul;
  const cutHz = vocalCarve
    ? Math.min(pal.filterHz, pal.filterHz * gradeFilter)
    : Math.min(9200, Math.max(900, pal.filterHz * brightness));
  const dur = (action === 'trace' ? 0.145 : action === 'flow' ? 0.098 : 0.092) * pal.decayScale;
  // Dense passages retain the immediate musical attack; optional layers yield to the next input.
  const dense = audio.tones.size >= MAX_ACTIVE_VOICES - 5;
  const ornamentGain = dense ? 0.42 : 1;

  // 1) PHASE / Kick / Impact role: tight sub-body pulse + phase-lock transient + subBloom punch
  if (action === 'phase' || role === 'kick' || role === 'impact') {
    spawnVoice(audio, {
      when: now,
      type: 'sine',
      freqStart: 148,
      freqEnd: 46,
      dur: 0.088,
      gain: 0.088 * gradeGain * intensity,
      attack: 0.0025,
      filterHz: 420,
      pan,
      vocalCarve: false, // sub sits far below vocal midrange
      pal,
      priority: 4,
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
      pan,
      vocalCarve,
      pal,
      priority: 3,
    });
    spawnTransient(audio, {
      when: now,
      centerHz: pal.transientHz * 1.12,
      q: pal.transientQ,
      gain: pal.transientGain * (rating === 'PERFECT' ? 1.2 : 0.9) * intensity,
      dur: 0.030,
      material: action === 'phase' || role === 'kick' || role === 'impact' ? 'subBloom' : material,
      pan,
      vocalCarve,
      pal,
      priority: 2,
    });
    if (rating === 'PERFECT' && isAccent) {
      spawnVoice(audio, {
        when: now + 0.008,
        type: 'sine',
        freqStart: baseHz * pal.shimmerRatio,
        freqEnd: baseHz * pal.shimmerRatio,
        dur: 0.14 * pal.decayScale,
        gain: 0.025 * intensity,
        attack: 0.006,
        filterHz: cutHz,
        pan,
        vocalCarve,
        pal,
        priority: 2,
      });
    }
    return true;
  }

  // 2) FLOW / Classic CHAIN: resolve to the chart pitch; let the envelope imply motion.
  // Large frequency ramps used to bend even exact MIDI feedback by multiple semitones.
  if (action === 'flow') {
    spawnVoice(audio, {
      when: now,
      type: pal.flowWave,
      freqStart: baseHz,
      freqEnd: baseHz,
      dur,
      gain: 0.044 * gradeGain * intensity,
      attack: 0.011,
      filterHz: Math.min(cutHz, 3600),
      pan,
      vocalCarve,
      pal,
      priority: 3,
    });
    spawnTransient(audio, {
      when: now,
      centerHz: pal.transientHz * 0.82,
      q: 1.0,
      gain: pal.transientGain * 0.65 * gradeGain * intensity,
      dur: 0.026,
      material: isAccent && Boolean(event.cadence) ? 'shimmer' : 'silk',
      pan,
      vocalCarve,
      pal,
      priority: 2,
    });
    if ((rating === 'PERFECT' || (isClassicChain && event.link)) && audio.tones.size < MAX_ACTIVE_VOICES) {
      spawnVoice(audio, {
        when: now + 0.012,
        type: 'sine',
        freqStart: baseHz * pal.shimmerRatio,
        freqEnd: baseHz * pal.shimmerRatio,
        dur: dur * 0.92,
        gain: (0.021 + 0.007 * phraseLift) * intensity * ornamentGain,
        attack: 0.012,
        filterHz: cutHz,
        pan,
        vocalCarve,
        pal,
        priority: 2,
      });
    }
    return true;
  }

  // 3) TRACE / Classic HOLD & melodic checkpoints: continuous sustain lifecycle + resonant bow/shimmer
  if (action === 'trace' || action === 'trace-point' || isClassicHold) {
    const existing = findSustainEntry(audio, event);
    const shouldStartNew =
      action === 'trace' ||
      isClassicHold ||
      (!existing && Boolean(event.sustain) && event.sustainEnd !== true);

    if (existing && (action === 'trace-point' || action === 'trace' || isClassicHold)) {
      updateSustain(audio, existing, {
        when: now,
        freq: baseHz,
        gain: 0.036 * gradeGain * intensity,
        filterHz: cutHz,
        pan,
        pal,
      });
      if (action === 'trace-point') {
        spawnVoice(audio, {
          when: now,
          type: pal.traceWave,
          freqStart: baseHz,
          freqEnd: baseHz,
          dur: 0.08 * pal.decayScale,
          gain: 0.032 * gradeGain * intensity,
          attack: 0.005,
          filterHz: cutHz,
          pan,
          vocalCarve,
          pal,
          priority: 2,
        });
        if (event.sustainEnd === true) {
          releaseSustain(audio, existing.id, now + 0.035, { releaseSec: 0.036 });
        }
      }
      return true;
    }

    if (shouldStartNew) {
      const sustainId = event.sustainId ?? event.id ?? event.group ?? `sustain-${Math.round(now * 1000)}`;
      const stale = sustains.get(sustainId);
      if (stale && stale.audio !== audio) {
        releaseSustain(stale.audio, stale.id, now, { releaseSec: 0.012 });
      }
      startSustain(audio, sustainId, {
        when: now,
        wave: pal.traceWave,
        freq: baseHz,
        gain: 0.038 * gradeGain * intensity,
        filterHz: cutHz,
        pan,
        vocalCarve,
        pal,
        noteId: event.id ?? null,
        group: event.group ?? null,
        trackId,
        rating,
      });
      spawnTransient(audio, {
        when: now,
        centerHz: pal.transientHz * 0.9,
        q: pal.transientQ,
        gain: pal.transientGain * 0.85 * intensity,
        dur: 0.024,
        material: Boolean(event.cadence) ? 'shimmer' : 'bowed',
        pan,
        vocalCarve,
        pal,
        priority: 2,
      });
      if (role === 'pickup') {
        spawnClick(audio, {
          when: now,
          freq: pal.clickFreq * (1 + 0.22 * intensity),
          gain: pal.clickGain * 0.9 * intensity,
          pan,
          vocalCarve,
        });
      }
      return true;
    }

    // Standalone trace-point without active sustain
    spawnVoice(audio, {
      when: now,
      type: pal.traceWave,
      freqStart: baseHz,
      freqEnd: baseHz,
      dur: 0.085 * pal.decayScale,
      gain: 0.043 * gradeGain * intensity,
      attack: 0.007,
      filterHz: cutHz,
      pan,
      vocalCarve,
      pal,
      priority: 3,
    });
    if (rating === 'PERFECT') {
      spawnVoice(audio, {
        when: now,
        type: 'sine',
        freqStart: baseHz * pal.shimmerRatio,
        freqEnd: baseHz * pal.shimmerRatio * 1.008,
        dur: 0.105 * pal.decayScale,
        gain: 0.020 * (1 + 0.2 * phraseLift) * intensity,
        attack: 0.005,
        filterHz: cutHz,
        pan,
        vocalCarve,
        pal,
        priority: 2,
      });
    }
    spawnTransient(audio, {
      when: now,
      centerHz: pal.transientHz * 0.95,
      q: pal.transientQ,
      gain: pal.transientGain * 0.65 * intensity,
      dur: 0.020,
      material,
      pan,
      vocalCarve,
      pal,
      priority: 2,
    });
    return true;
  }

  // 4) Default PULSE / Classic NODE (piano / lead / snare / bell / arp):
  // If explicitly marked `sustain: true`, track as a sustain too.
  if (event.sustain === true) {
    const sustainId = event.sustainId ?? event.id ?? event.group ?? `sustain-${Math.round(now * 1000)}`;
    startSustain(audio, sustainId, {
      when: now,
      wave: pal.pulseWave,
      freq: baseHz,
      gain: 0.036 * gradeGain * intensity,
      filterHz: cutHz,
      pan,
      vocalCarve,
      pal,
      noteId: event.id ?? null,
      group: event.group ?? null,
      trackId,
      rating,
    });
  }

  const isSnare = role === 'snare';
  const isBell = role === 'bell' || pal.bellEcho;
  spawnVoice(audio, {
    when: now,
    type: pal.pulseWave,
    freqStart: baseHz,
    freqEnd: baseHz,
    dur: isBell ? dur * 1.25 : dur,
    gain: 0.048 * gradeGain * intensity,
    attack: vocalCarve ? 0.006 : 0.0035,
    filterHz: cutHz,
    pan,
    vocalCarve,
    pal,
    priority: 3,
  });
  if (rating === 'PERFECT') {
    spawnVoice(audio, {
      when: now,
      type: 'sine',
      freqStart: baseHz * pal.shimmerRatio,
      freqEnd: baseHz * pal.shimmerRatio,
      dur: dur * (isBell ? 1.45 : 1.15),
      gain: (0.022 + 0.007 * phraseLift) * intensity * ornamentGain,
      attack: 0.004,
      filterHz: cutHz,
      pan,
      vocalCarve,
      pal,
      priority: 2,
    });
    // AFTERLIGHT signature: delicate +12st glass-bell echo 55ms later on accent/cadence PERFECTs
    if (pal.bellEcho && isAccent && !dense) {
      spawnVoice(audio, {
        when: now + 0.055,
        type: 'sine',
        freqStart: Math.min(4400, baseHz * 2.0),
        freqEnd: Math.min(4400, baseHz * 2.0),
        dur: 0.16,
        gain: 0.018 * intensity,
        attack: 0.005,
        filterHz: 6800,
        pan,
        vocalCarve,
        pal,
        priority: 2,
      });
    }
  }
  // Tactile material transient attack + subtle harmonic click
  spawnTransient(audio, {
    when: now,
    centerHz: (isSnare ? pal.transientHz * 1.3 : pal.transientHz) * repeatVar.transientMul,
    q: pal.transientQ,
    gain: pal.transientGain * (isSnare ? 1.25 : 0.95) * gradeGain * intensity,
    dur: isSnare ? 0.032 : 0.020,
    material,
    pan,
    vocalCarve,
    pal,
    priority: 2,
  });
  spawnClick(audio, {
    when: now,
    freq: isSnare ? pal.clickFreq * 1.2 : pal.clickFreq,
    gain: pal.clickGain * 0.72 * gradeGain * intensity * ornamentGain,
    pan,
    vocalCarve,
  });
  return true;
}

// --------------------------------------------------------------------------- Voice Spawners

function spawnTransient(audio, {
  when,
  centerHz,
  q,
  gain,
  dur,
  material = 'crystalline',
  pan = 0,
  vocalCarve = false,
  pal = null,
  priority = 2,
}) {
  const ctx = audio.ctx;
  const buf = getTransientBuffer(ctx, material);
  if (!buf || gain <= 0.001) return null;
  if (!ensureVoiceBudget(audio, priority, when)) return null;

  const o = ctx.createBufferSource();
  o.buffer = buf;

  // Keep percussive transient crisp above/below 1.2–3.2 kHz vocal core on vocal tracks
  let targetHz = centerHz;
  let filterType = 'bandpass';
  let filterQ = q;
  if (material === 'subBloom') {
    filterType = 'lowpass';
    targetHz = Math.min(540, Math.max(180, centerHz * 0.32));
    filterQ = 0.8;
  } else if (material === 'silk') {
    filterType = 'bandpass';
    targetHz = vocalCarve ? 920 : Math.min(2600, centerHz * 0.8);
    filterQ = 0.85;
  } else if (material === 'shimmer') {
    filterType = 'bandpass';
    targetHz = vocalCarve ? Math.max(3650, centerHz) : Math.max(2600, centerHz);
    filterQ = 1.4;
  } else if (vocalCarve && targetHz >= 1180 && targetHz <= 3250) {
    targetHz = targetHz < 2100 ? 980 : 3750;
  }

  const f = createFilter(ctx, { type: filterType, frequency: targetHz, Q: filterQ }, when);
  const g = ctx.createGain();
  const p = createPanner(ctx, pan, when);

  setParam(g.gain, 0.0001, when);
  rampExp(g.gain, Math.max(0.0002, gain), when + 0.002);
  rampExp(g.gain, 0.0001, when + Math.max(0.008, dur));

  connectChain([o, f, g, p, audio.sfx]);

  const node = {
    o,
    g,
    f,
    p,
    priority,
    material,
    pan,
    vocalCarve,
    isSustain: false,
    isReleasing: false,
    stopped: false,
    startedAt: when,
  };
  audio.tones.add(node);
  o.onended = () => {
    disconnectVoiceNodes(node);
    audio.tones.delete(node);
  };
  o.start(when);
  o.stop(when + dur + 0.01);
  return node;
}

function spawnVoice(audio, {
  when,
  type,
  freqStart,
  freqEnd,
  dur,
  gain,
  attack = 0.006,
  filterHz = 5000,
  pan = 0,
  vocalCarve = false,
  pal = null,
  priority = 3,
}) {
  if (!ensureVoiceBudget(audio, priority, when)) return null;
  const ctx = audio.ctx;
  const o = ctx.createOscillator();
  const f = createFilter(ctx, { type: 'lowpass', frequency: filterHz, Q: 0.7 }, when);
  const carveFilter = vocalCarve ? createVocalCarveFilter(ctx, pal, when) : null;
  const g = ctx.createGain();
  const p = createPanner(ctx, pan, when);

  const safeDur = Math.max(0.01, dur);
  o.type = type;
  if (o.frequency) {
    setParam(o.frequency, Math.max(30, freqStart), when);
    rampExp(o.frequency, Math.max(30, freqEnd), when + safeDur);
  }
  setParam(g.gain, 0.0001, when);
  rampExp(g.gain, Math.max(0.0002, gain), when + Math.min(attack, safeDur * 0.45));
  rampExp(g.gain, 0.0001, when + safeDur);

  connectChain([o, f, carveFilter, g, p, audio.sfx]);

  const node = {
    o,
    g,
    f,
    carveFilter,
    p,
    priority,
    pan,
    vocalCarve,
    isSustain: false,
    isReleasing: false,
    stopped: false,
    startedAt: when,
  };
  audio.tones.add(node);
  o.onended = () => {
    disconnectVoiceNodes(node);
    audio.tones.delete(node);
  };
  o.start(when);
  o.stop(when + safeDur + 0.015);
  return node;
}

function spawnClick(audio, { when, freq, gain, pan = 0, vocalCarve = false }) {
  if (gain <= 0.001) return null;
  // On vocal tracks, lift click frequency out of 1.2–3.2 kHz so vocal clarity stays untouched
  const safeFreq = vocalCarve && freq >= 1180 && freq <= 3300 ? 3850 : freq;
  return spawnVoice(audio, {
    when,
    type: 'triangle',
    freqStart: safeFreq,
    freqEnd: safeFreq * 0.42,
    dur: 0.020,
    gain,
    attack: 0.0018,
    filterHz: safeFreq * 1.8,
    pan,
    vocalCarve: false,
    priority: 1,
  });
}
