import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_ACTIVE_VOICES,
  TRANSIENT_MATERIALS,
  TRACK_SFX_PALETTES,
  sustains,
  paletteFor,
  midiToHz,
  getTransientBank,
  getTransientBuffer,
  selectTransientMaterial,
  computeStereoPan,
  resolveNoteMidi,
  playMusicalHit,
  releaseSustain,
  resetSustains,
  stopAll,
} from '../src/app/musical-sfx.js';
import { GameAudio } from '../src/app/audio.js';
import { createPlayerFeedbackEvent } from '../src/core/contracts.js';

function createParam(initial = 0) {
  const events = [];
  return {
    value: initial,
    events,
    setValueAtTime(v, t) {
      this.value = v;
      events.push({ op: 'setValueAtTime', v, t });
    },
    linearRampToValueAtTime(v, t) {
      this.value = v;
      events.push({ op: 'linearRampToValueAtTime', v, t });
    },
    exponentialRampToValueAtTime(v, t) {
      if (v <= 0) throw new RangeError('exponentialRamp target must be positive');
      this.value = v;
      events.push({ op: 'exponentialRampToValueAtTime', v, t });
    },
    setTargetAtTime(v, t, tc) {
      this.value = v;
      events.push({ op: 'setTargetAtTime', v, t, tc });
    },
    cancelScheduledValues(t) {
      events.push({ op: 'cancelScheduledValues', t });
    },
    cancelAndHoldAtTime(t) {
      events.push({ op: 'cancelAndHoldAtTime', t });
    },
  };
}

function createMockAudioContext({ withPanner = true, sampleRate = 44100 } = {}) {
  const listeners = new Map();
  const created = {
    buffers: [],
    bufferSources: [],
    oscillators: [],
    filters: [],
    gains: [],
    panners: [],
    compressors: [],
  };

  const makeAudioNode = (kind, extra = {}) => {
    const node = {
      kind,
      connections: [],
      disconnections: 0,
      connect(target) {
        this.connections.push(target);
        return target;
      },
      disconnect() {
        this.disconnections++;
      },
      ...extra,
    };
    return node;
  };

  const ctx = {
    state: 'running',
    currentTime: 0,
    sampleRate,
    destination: { kind: 'destination' },
    created,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(type) {
      for (const fn of listeners.get(type) ?? []) fn({ type });
    },
    async resume() {
      this.state = 'running';
      this.dispatchEvent('statechange');
    },
    async suspend() {
      this.state = 'suspended';
      this.dispatchEvent('statechange');
    },
    createBuffer(channels, length, sr) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      const buf = {
        numberOfChannels: channels,
        length,
        sampleRate: sr,
        getChannelData(ch) {
          return data[ch];
        },
      };
      created.buffers.push(buf);
      return buf;
    },
    createBufferSource() {
      const src = makeAudioNode('bufferSource', {
        buffer: null,
        startedAt: null,
        stoppedAt: null,
        stopCalls: 0,
        onended: null,
        start(when = 0) {
          this.startedAt = when;
        },
        stop(when = 0) {
          if (this.stopCalls > 0) throw new Error('InvalidStateError: stop called twice');
          this.stopCalls++;
          this.stoppedAt = when;
        },
      });
      created.bufferSources.push(src);
      return src;
    },
    createOscillator() {
      const osc = makeAudioNode('oscillator', {
        type: 'sine',
        frequency: createParam(440),
        startedAt: null,
        stoppedAt: null,
        stopCalls: 0,
        onended: null,
        start(when = 0) {
          this.startedAt = when;
        },
        stop(when = 0) {
          if (this.stopCalls > 0) throw new Error('InvalidStateError: stop called twice');
          this.stopCalls++;
          this.stoppedAt = when;
        },
      });
      created.oscillators.push(osc);
      return osc;
    },
    createBiquadFilter() {
      const filter = makeAudioNode('biquadFilter', {
        type: 'lowpass',
        frequency: createParam(350),
        Q: createParam(1),
        gain: createParam(0),
      });
      created.filters.push(filter);
      return filter;
    },
    createGain() {
      const g = makeAudioNode('gain', { gain: createParam(1) });
      created.gains.push(g);
      return g;
    },
    createDynamicsCompressor() {
      const comp = makeAudioNode('compressor', {
        threshold: createParam(-24),
        knee: createParam(30),
        ratio: createParam(12),
        attack: createParam(0.003),
        release: createParam(0.25),
      });
      created.compressors.push(comp);
      return comp;
    },
    createAnalyser() {
      return makeAudioNode('analyser', {
        fftSize: 2048,
        smoothingTimeConstant: 0.8,
        frequencyBinCount: 128,
        getByteFrequencyData(arr) {
          arr.fill(0);
        },
      });
    },
  };

  if (withPanner) {
    ctx.createStereoPanner = () => {
      const panner = makeAudioNode('stereoPanner', { pan: createParam(0) });
      created.panners.push(panner);
      return panner;
    };
  }

  return ctx;
}

function createMockAudio(opts = {}) {
  const ctx = createMockAudioContext(opts);
  const sfx = ctx.createGain();
  return {
    ctx,
    sfx,
    tones: new Set(),
    sustains: new Map(),
    settings: { music: 90, sfx: 80, offset: 0, low: false },
  };
}

function bufferSignature(buf) {
  const ch = buf.getChannelData(0);
  let sum = 0;
  let energy = 0;
  for (let i = 0; i < ch.length; i++) {
    sum += ch[i] * (i + 1);
    energy += ch[i] * ch[i];
  }
  return { length: ch.length, sum, energy };
}

test('synthesizes and caches 5 distinct material transient buffers per AudioContext and routes by role/action/intensity', () => {
  stopAll();
  const ctx1 = createMockAudioContext();
  const ctx2 = createMockAudioContext();

  const bank1a = getTransientBank(ctx1);
  const bank1b = getTransientBank(ctx1);
  const bank2 = getTransientBank(ctx2);

  assert.equal(TRANSIENT_MATERIALS.length, 5);
  assert.equal(bank1a, bank1b, 'same AudioContext returns cached bank');
  assert.notEqual(bank1a, bank2, 'distinct AudioContext builds its own cached bank');

  const sigs = new Set();
  for (const mat of TRANSIENT_MATERIALS) {
    const buf = getTransientBuffer(ctx1, mat);
    assert.ok(buf, `missing buffer for ${mat}`);
    assert.equal(buf, bank1a[mat]);
    const ch = buf.getChannelData(0);
    assert.ok(ch.length >= 128);
    let peak = 0;
    for (let i = 0; i < ch.length; i++) {
      assert.ok(Number.isFinite(ch[i]), `${mat} sample ${i} finite`);
      peak = Math.max(peak, Math.abs(ch[i]));
    }
    assert.ok(peak > 0.05 && peak <= 1.0, `${mat} normalized peak ${peak}`);
    const sig = bufferSignature(buf);
    sigs.add(`${sig.length}:${sig.energy.toFixed(6)}:${sig.sum.toFixed(6)}`);
  }
  assert.equal(sigs.size, 5, 'all 5 material buffers must have distinct waveforms');

  assert.equal(selectTransientMaterial({ action: 'pulse', role: 'piano', intensity: 0.9 }), 'crystalline');
  assert.equal(selectTransientMaterial({ action: 'node', role: 'melody', intensity: 0.9 }), 'crystalline');
  assert.equal(selectTransientMaterial({ action: 'flow', role: 'flow', intensity: 0.9 }), 'silk');
  assert.equal(selectTransientMaterial({ action: 'chain', role: 'bass', intensity: 0.9 }), 'silk');
  assert.equal(selectTransientMaterial({ action: 'trace', role: 'arp', intensity: 0.9 }), 'bowed');
  assert.equal(selectTransientMaterial({ action: 'hold', sustain: true, intensity: 0.9 }), 'bowed');
  assert.equal(selectTransientMaterial({ action: 'phase', role: 'kick', intensity: 1.0 }), 'subBloom');
  assert.equal(selectTransientMaterial({ action: 'pulse', role: 'impact', intensity: 1.1 }), 'subBloom');
  assert.equal(selectTransientMaterial({ action: 'pulse', role: 'piano', cadence: true }), 'shimmer');
  assert.equal(selectTransientMaterial({ action: 'pulse', role: 'bell', intensity: 1.0 }), 'shimmer');
  assert.equal(selectTransientMaterial({ action: 'pulse', role: 'lead', intensity: 1.12 }), 'shimmer');

  // Verify live BufferSource routing uses the exact selected material buffers
  const audio = createMockAudio();
  const bank = getTransientBank(audio.ctx);

  playMusicalHit(audio, { id: 'm1', action: 'pulse', role: 'piano', rating: 'PERFECT', midi: 72 });
  assert.equal(audio.ctx.created.bufferSources.at(-1).buffer, bank.crystalline);

  playMusicalHit(audio, { id: 'm2', action: 'flow', role: 'flow', rating: 'PERFECT', midi: 74 });
  assert.equal(audio.ctx.created.bufferSources.at(-1).buffer, bank.silk);

  playMusicalHit(audio, { id: 'm3', action: 'trace', role: 'arp', rating: 'PERFECT', midi: 76 });
  assert.equal(audio.ctx.created.bufferSources.at(-1).buffer, bank.bowed);

  playMusicalHit(audio, { id: 'm4', action: 'phase', role: 'kick', rating: 'PERFECT', midi: 65 });
  assert.equal(audio.ctx.created.bufferSources.at(-1).buffer, bank.subBloom);

  playMusicalHit(audio, { id: 'm5', action: 'pulse', role: 'lead', intensity: 1.12, cadence: true, rating: 'PERFECT', midi: 84 });
  assert.equal(audio.ctx.created.bufferSources.at(-1).buffer, bank.shimmer);

  stopAll(audio);
});

test('stereo panning maps x < 0, x = 0.5, and x > 0.5 safely and falls back without createStereoPanner', () => {
  stopAll();
  assert.equal(computeStereoPan(-0.5), -0.72);
  assert.equal(computeStereoPan(0), -0.72);
  assert.equal(computeStereoPan(0.5), 0);
  assert.ok(computeStereoPan(0.8) > 0 && computeStereoPan(0.8) <= 0.72);
  assert.equal(computeStereoPan(1.6), 0.72);
  assert.equal(computeStereoPan(undefined), 0);

  const audio = createMockAudio({ withPanner: true });

  playMusicalHit(audio, { id: 'p-left', action: 'pulse', rating: 'GOOD', x: -0.25, midi: 72 });
  const leftPan = audio.ctx.created.panners.at(-1).pan.value;
  assert.ok(leftPan < 0 && leftPan >= -0.72, `expected negative clamped pan, got ${leftPan}`);

  const beforeCenter = audio.ctx.created.panners.length;
  playMusicalHit(audio, { id: 'p-mid', action: 'pulse', rating: 'GOOD', x: 0.5, midi: 72 });
  const midPan = audio.ctx.created.panners[beforeCenter].pan.value;
  assert.equal(midPan, 0);

  const beforeRight = audio.ctx.created.panners.length;
  playMusicalHit(audio, { id: 'p-right', action: 'pulse', rating: 'GOOD', x: 0.9, midi: 72 });
  const rightPan = audio.ctx.created.panners[beforeRight].pan.value;
  assert.ok(rightPan > 0 && rightPan <= 0.72, `expected positive clamped pan, got ${rightPan}`);

  // Fallback when createStereoPanner is absent
  const noPanAudio = createMockAudio({ withPanner: false });
  assert.equal(noPanAudio.ctx.createStereoPanner, undefined);
  assert.equal(
    playMusicalHit(noPanAudio, { id: 'p-nopan', action: 'pulse', rating: 'PERFECT', x: 0.1, midi: 72 }),
    true,
  );
  assert.ok(noPanAudio.ctx.created.oscillators.length >= 1);
  assert.equal(noPanAudio.ctx.created.panners.length, 0);

  stopAll();
});

test('sustains Map lifecycle: start on hold/trace, smooth update on trace-point, click-free releaseSustain, and resetSustains', () => {
  stopAll();
  const audio = createMockAudio();
  audio.ctx.currentTime = 1.0;

  // 1. Start sustain on Classic hold
  playMusicalHit(audio, { id: 'hold-1', action: 'hold', rating: 'PERFECT', x: 0.2, midi: 69 });
  assert.equal(sustains.has('hold-1'), true);
  assert.equal(audio.sustains.has('hold-1'), true);
  assert.equal(sustains.size, 1);

  const holdEntry = sustains.get('hold-1');
  const primaryVoice = holdEntry.voices[0];
  assert.equal(primaryVoice.o.stopCalls, 0, 'active sustain oscillator must not pre-schedule stop');

  // 2. Release hold cleanly at t = 1.6
  audio.ctx.currentTime = 1.6;
  const released = releaseSustain('hold-1', 1.65);
  assert.equal(released, true);
  assert.equal(sustains.has('hold-1'), false);
  assert.equal(audio.sustains.has('hold-1'), false);
  assert.equal(sustains.size, 0);
  assert.equal(primaryVoice.o.stopCalls, 1, 'releaseSustain calls stop once after fade');
  assert.ok(primaryVoice.o.stoppedAt > 1.65, 'stop scheduled after smooth release ramp');
  const rampEvent = primaryVoice.g.gain.events.at(-1);
  assert.equal(rampEvent.op, 'linearRampToValueAtTime');
  assert.ok(rampEvent.v > 0 && rampEvent.v <= 0.001, 'clicks avoided with smooth ramp down');
  assert.ok(rampEvent.t > 1.65 && rampEvent.t < primaryVoice.o.stoppedAt);

  // 3. Start V2 trace sustain + smooth update on trace-point + miss break release
  audio.ctx.currentTime = 2.0;
  playMusicalHit(audio, { id: 'tr-head', action: 'trace', group: 'grp-1', rating: 'PERFECT', x: 0.15, midi: 65 });
  assert.equal(sustains.has('tr-head'), true);
  assert.equal(sustains.size, 1);

  audio.ctx.currentTime = 2.25;
  playMusicalHit(audio, { id: 'tr-pt-1', action: 'trace-point', group: 'grp-1', rating: 'PERFECT', x: 0.85, midi: 72 });
  assert.equal(sustains.size, 1, 'trace-point updates existing group sustain instead of duplicating');
  const trEntry = sustains.get('tr-head');
  assert.ok(Math.abs(trEntry.freq - midiToHz(72)) < 1e-6);
  assert.ok(trEntry.pan > 0.4, 'trace-point smoothly updated stereo pan rightward');

  // 4. Multiple active sustains cleared via resetSustains()
  audio.ctx.currentTime = 3.0;
  playMusicalHit(audio, { id: 'hold-2', action: 'hold', rating: 'GREAT', x: 0.4, midi: 67 });
  assert.equal(sustains.size, 2);
  const cleared = resetSustains();
  assert.equal(cleared, 2);
  assert.equal(sustains.size, 0);
  assert.equal(audio.sustains.size, 0);

  // 5. Classic hold completion ('HOLD') and early break ('RELEASE') also release cleanly
  audio.ctx.currentTime = 4.0;
  playMusicalHit(audio, { id: 'hold-3', action: 'hold', rating: 'PERFECT', midi: 70 });
  assert.equal(sustains.has('hold-3'), true);
  playMusicalHit(audio, { id: 'hold-3', action: 'hold', rating: 'HOLD', midi: 70 });
  assert.equal(sustains.has('hold-3'), false);

  playMusicalHit(audio, { id: 'hold-4', action: 'hold', rating: 'GOOD', midi: 70 });
  assert.equal(sustains.has('hold-4'), true);
  playMusicalHit(audio, { id: 'hold-4', action: 'hold', rating: 'RELEASE', midi: 70 });
  assert.equal(sustains.has('hold-4'), false);

  stopAll();
});

test('TR05 false-memory engages ~1.2–3.2 kHz peaking vocal carve while non-vocal tracks do not', () => {
  stopAll();
  const vocalAudio = createMockAudio();
  playMusicalHit(
    vocalAudio,
    { id: 'fm-1', action: 'pulse', rating: 'PERFECT', midi: 72, x: 0.5 },
    { trackId: 'false-memory', root: 65, combo: 8 },
  );

  const vocalCarveFilters = vocalAudio.ctx.created.filters.filter(f => f.type === 'peaking');
  assert.ok(vocalCarveFilters.length >= 1, 'false-memory must instantiate peaking vocal-carve filter(s)');
  for (const f of vocalCarveFilters) {
    assert.ok(f.frequency.value >= 1200 && f.frequency.value <= 3200, `vocal carve freq ${f.frequency.value} inside 1.2–3.2 kHz`);
    assert.ok(f.gain.value <= -6, `vocal carve gain ${f.gain.value} dB attenuates vocal midrange`);
  }

  // Percussive transients/clicks on vocal track stay outside the 1.2–3.2 kHz vocal core for attack clarity
  const transientFilters = vocalAudio.ctx.created.filters.filter(f => f.type === 'bandpass');
  for (const tf of transientFilters) {
    assert.ok(
      tf.frequency.value < 1180 || tf.frequency.value > 3250,
      `percussive transient ${tf.frequency.value} Hz avoids masking 1.2–3.2 kHz vocals`,
    );
  }

  // Non-vocal track (lost-signal) should NOT add vocal-carve peaking filters
  const nonVocalAudio = createMockAudio();
  playMusicalHit(
    nonVocalAudio,
    { id: 'ls-1', action: 'pulse', rating: 'PERFECT', midi: 72, x: 0.5 },
    { trackId: 'lost-signal', root: 65, combo: 8 },
  );
  const nonVocalCarves = nonVocalAudio.ctx.created.filters.filter(f => f.type === 'peaking');
  assert.equal(nonVocalCarves.length, 0, 'non-vocal tracks must not engage vocal carve');

  stopAll();
});

test('supports Classic actions, RE:SYNC V2 createPlayerFeedbackEvent metadata, and exact mode/key pitch scaling', () => {
  stopAll();
  const audio = createMockAudio();

  // Exact MIDI pitch preservation (when inside audible sweet spot)
  assert.equal(resolveNoteMidi({ midi: 69 }, { trackId: 'lost-signal', root: 65 }), 69);
  assert.ok(Math.abs(midiToHz(69) - 440) < 1e-9);

  // Mode-aware pitch resolution when MIDI is absent:
  // AFTERLIGHT (B♭ major, root 58): GOOD = major 3rd (62 = D4), not minor 3rd (61 = D♭4)
  assert.equal(resolveNoteMidi({ rating: 'GOOD' }, { trackId: 'afterlight', root: 58 }), 62);
  // LOST SIGNAL (F minor, root 65): GOOD = minor 3rd (68 = A♭4), GREAT = fifth (72 = C5), PERFECT = octave (77 = F5)
  assert.equal(resolveNoteMidi({ rating: 'GOOD' }, { trackId: 'lost-signal', root: 65 }), 68);
  assert.equal(resolveNoteMidi({ rating: 'GREAT' }, { trackId: 'lost-signal', root: 65 }), 72);
  assert.equal(resolveNoteMidi({ rating: 'PERFECT' }, { trackId: 'lost-signal', root: 65 }), 77);
  // ZERO DIVISION (D Dorian, root 62): GOOD = minor 3rd (65 = F4), GREAT = fifth (69 = A4)
  assert.equal(resolveNoteMidi({ rating: 'GOOD' }, { trackId: 'zero-division', root: 62 }), 65);
  assert.equal(resolveNoteMidi({ rating: 'GREAT' }, { trackId: 'zero-division', root: 62 }), 69);

  // Classic action suite: node, chain (with link), hold, phase
  assert.equal(playMusicalHit(audio, { id: 'c-node', action: 'node', rating: 'PERFECT', x: 0.3 }, { trackId: 'lost-signal', root: 65 }), true);
  assert.equal(playMusicalHit(audio, { id: 'c-chain', action: 'chain', rating: 'GREAT', link: true, x: 0.7 }, { trackId: 'lost-signal', root: 65 }), true);
  assert.equal(playMusicalHit(audio, { id: 'c-hold', action: 'hold', rating: 'PERFECT', x: 0.5 }, { trackId: 'afterlight', root: 58 }), true);
  assert.equal(sustains.has('c-hold'), true);
  assert.equal(playMusicalHit(audio, { id: 'c-phase', action: 'phase', rating: 'PERFECT', x: 0.5 }, { trackId: 'zero-division', root: 62 }), true);

  // Non-rhythm hazard event falls back (returns false) so GameAudio.musicalHit can call tone()
  assert.equal(playMusicalHit(audio, { kind: 'denied', charge: 0.4 }), false);

  // Full createPlayerFeedbackEvent V2 roundtrip
  const feedback = createPlayerFeedbackEvent(
    { kind: 'rhythm', id: 'v2-note-1', action: 'pulse', rating: 'PERFECT', combo: 12 },
    { id: 'v2-note-1', type: 'pulse', midi: 74, role: 'bell', intensity: 1.12, cadence: true, group: null, sustain: false, x: 0.8 },
    { trackId: 'afterlight', root: 58, combo: 12, t: 10 },
  );
  const oscBefore = audio.ctx.created.oscillators.length;
  assert.equal(playMusicalHit(audio, feedback), true);
  const oscAdded = audio.ctx.created.oscillators[oscBefore];
  assert.equal(oscAdded.frequency.events[0].op, 'setValueAtTime');
  assert.ok(Math.abs(oscAdded.frequency.events[0].v - midiToHz(74)) < 1e-6, 'oscillator schedules exact MIDI pitch from feedback event');

  // Verify GameAudio safe panner/filter helpers handle both supported and fallback contexts
  const ga = new GameAudio({ music: 90, sfx: 70, offset: 0, low: false });
  assert.equal(ga.createPannerForX(0.2), null);
  assert.equal(ga.createFilter(), null);
  ga.ctx = audio.ctx;
  const p = ga.createPannerForX(0.0);
  assert.equal(p.pan.value, -0.72);
  const flt = ga.createFilter({ type: 'peaking', frequency: 2000, Q: 1.0, gain: -9 });
  assert.equal(flt.type, 'peaking');
  assert.equal(flt.frequency.value, 2000);
  assert.equal(flt.gain.value, -9);

  stopAll();
});

test('voice-stealing strictly caps concurrent active voices <= 14 under a rapid 32-note burst', () => {
  stopAll();
  const audio = createMockAudio();
  let peakVoices = 0;

  for (let i = 0; i < 32; i++) {
    const action = i % 5 === 0 ? 'phase' : i % 3 === 0 ? 'flow' : 'pulse';
    const handled = playMusicalHit(
      audio,
      {
        id: `burst-${i}`,
        action,
        rating: 'PERFECT',
        midi: 60 + (i % 12),
        role: action === 'phase' ? 'kick' : 'lead',
        intensity: 1.05,
        cadence: i % 8 === 0,
        x: (i % 10) / 10,
      },
      { trackId: 'synaptic-error', root: 61, combo: i },
    );
    assert.equal(handled, true);
    peakVoices = Math.max(peakVoices, audio.tones.size);
    assert.ok(
      audio.tones.size <= MAX_ACTIVE_VOICES,
      `active voices ${audio.tones.size} exceeded cap ${MAX_ACTIVE_VOICES} at note ${i}`,
    );
  }
  assert.equal(peakVoices, MAX_ACTIVE_VOICES, 'burst should saturate up to MAX_ACTIVE_VOICES without exceeding it');

  // Verify newest notes still played (oscillator count grew across all 32 notes despite capping active set <= 14)
  assert.ok(audio.ctx.created.oscillators.length >= 32, 'new notes steal older slots instead of dropping');

  // Also test 24 sustained holds in a burst: both tones and sustains stay bounded <= 14
  stopAll(audio);
  for (let i = 0; i < 24; i++) {
    playMusicalHit(audio, {
      id: `sustain-burst-${i}`,
      action: 'hold',
      rating: 'PERFECT',
      midi: 60 + (i % 12),
      x: 0.5,
    });
    assert.ok(audio.tones.size <= MAX_ACTIVE_VOICES);
    assert.ok(sustains.size <= MAX_ACTIVE_VOICES);
  }

  stopAll();
});

test('GameAudio integrates sustain teardown on silence/pause/suspend/stop/statechange and preserves limiter + Conductor', async () => {
  stopAll();
  const prevWindow = globalThis.window;

  try {
    // Safe Node construction without window/AudioContext globals
    const offlineAudio = new GameAudio({ music: 90, sfx: 70, offset: 0, low: false });
    assert.equal(offlineAudio.bass(), 0);
    offlineAudio.volume();
    offlineAudio.silence();
    offlineAudio.pause();
    offlineAudio.stop();
    offlineAudio.tone('PERFECT');

    const mockCtx = createMockAudioContext();
    globalThis.window = {
      AudioContext: function MockAC() {
        return mockCtx;
      },
    };

    const audio = new GameAudio({ music: 90, sfx: 75, offset: 0, low: false });
    await audio.unlock();
    assert.equal(mockCtx.created.buffers.length, TRANSIENT_MATERIALS.length, 'material samples prepared before first hit');
    assert.equal(mockCtx.created.bufferSources.length, 0, 'preparation is silent');
    await audio.unlock();
    assert.equal(mockCtx.created.buffers.length, TRANSIENT_MATERIALS.length, 'repeated unlock does not rebuild');

    // Limiter active (RF-ADR-06)
    assert.ok(audio.sfxLimiter);
    assert.equal(audio.sfxLimiter.threshold.value, -8);
    assert.equal(audio.sfxLimiter.ratio.value, 10);
    assert.ok(audio.sfx.connections.includes(audio.sfxLimiter));
    assert.ok(audio.sfxLimiter.connections.includes(mockCtx.destination));

    // Conductor music playback untouched & independent of sfx
    const fakeBuffer = mockCtx.createBuffer(2, 44100, 44100);
    const fakeTrack = {
      id: 'false-memory',
      endAt: 10,
      audio: { leadInSec: 0 },
    };
    const conductor = audio.attach(fakeTrack, { buffer: fakeBuffer, decoderOffsetSec: 0 }, {});
    assert.ok(conductor.out.connections.includes(mockCtx.destination));
    assert.ok(conductor.out.connections.includes(audio.analyser));
    assert.equal(conductor.out.connections.includes(audio.sfx), false);

    // Sustain starts via GameAudio.musicalHit (using attached trackId) and tears down on pause/suspend/stop/statechange
    audio.musicalHit({ id: 'ga-h1', action: 'hold', rating: 'PERFECT', midi: 65, x: 0.3 });
    assert.equal(audio.sustains.size, 1);
    assert.equal(sustains.size, 1);

    audio.pause();
    assert.equal(audio.sustains.size, 0);
    assert.equal(sustains.size, 0);
    assert.equal(audio.tones.size, 0);

    audio.musicalHit({ id: 'ga-h2', action: 'trace', rating: 'PERFECT', midi: 68, x: 0.7 });
    assert.equal(audio.sustains.size, 1);
    await audio.suspend();
    assert.equal(audio.sustains.size, 0);
    assert.equal(sustains.size, 0);

    await mockCtx.resume();
    audio.musicalHit({ id: 'ga-h3', action: 'hold', rating: 'PERFECT', midi: 72, x: 0.5 });
    assert.equal(audio.sustains.size, 1);
    mockCtx.state = 'interrupted';
    mockCtx.dispatchEvent('statechange');
    assert.equal(audio.sustains.size, 0);
    assert.equal(sustains.size, 0);

    mockCtx.state = 'running';
    audio.musicalHit({ id: 'ga-h4', action: 'hold', rating: 'PERFECT', midi: 70, x: 0.4 });
    assert.equal(audio.sustains.size, 1);
    audio.stop();
    assert.equal(audio.sustains.size, 0);
    assert.equal(sustains.size, 0);
    assert.equal(audio.tones.size, 0);
    assert.equal(audio.conductor, null);
  } finally {
    globalThis.window = prevWindow;
    stopAll();
  }
});

test('all 5 track palettes remain intact and backward compatible', () => {
  for (const id of ['lost-signal', 'synaptic-error', 'afterlight', 'zero-division', 'false-memory']) {
    const pal = paletteFor(id);
    assert.equal(pal, TRACK_SFX_PALETTES[id]);
    assert.equal(typeof pal.name, 'string');
    assert.equal(typeof pal.pulseWave, 'string');
    assert.equal(typeof pal.filterHz, 'number');
  }
  assert.equal(paletteFor('unknown-track'), TRACK_SFX_PALETTES['lost-signal']);
});

// RE:MASTER RM-01: pitched FLOW must settle on the authored note, not an uncharted bend.
test('FLOW preserves authored pitch at both ends of the envelope across the album', () => {
  for (const trackId of Object.keys(TRACK_SFX_PALETTES)) {
    const audio = createMockAudio();
    playMusicalHit(audio, { id: 'rm-flow', action: 'flow', role: 'flow', rating: 'PERFECT', midi: 72, intensity: 1.1 }, { trackId });
    const voices = audio.ctx.created.oscillators;
    assert.equal(voices[0].frequency.events[0].v, midiToHz(72));
    assert.equal(voices[0].frequency.events[1].v, midiToHz(72));
    assert.equal(voices[1].frequency.events[0].v, voices[1].frequency.events[1].v);
    stopAll(audio);
  }
});

test('RM-01: dedicated gravity-well palette, anti-fatigue repeat modulation, and minimal A/B mode', () => {
  stopAll();
  const gw = paletteFor('gravity-well');
  assert.equal(gw.name, 'SODIUM GRAVITY');
  assert.equal(gw.mode, 'minor');
  assert.notEqual(gw, paletteFor('afterlight'));

  // Repeated identical-pitch strikes keep pitch 100% locked while alternating filter color
  const audio = createMockAudio();
  playMusicalHit(audio, { id: 'rep-1', action: 'pulse', rating: 'PERFECT', midi: 67, x: 0.5 }, { trackId: 'gravity-well', when: 1.0 });
  const firstCut = audio.ctx.created.filters[0].frequency.value;
  playMusicalHit(audio, { id: 'rep-2', action: 'pulse', rating: 'PERFECT', midi: 67, x: 0.5 }, { trackId: 'gravity-well', when: 1.18 });
  const secondOsc = audio.ctx.created.oscillators.find(o => o.startedAt === 1.18);
  const secondFilters = audio.ctx.created.filters.slice(-2);
  assert.equal(secondOsc.frequency.events[0].v, midiToHz(67));
  assert.notEqual(secondFilters[0].frequency.value, firstCut, 'consecutive identical hits vary filter color without detuning pitch');
  stopAll(audio);

  // Minimal A/B mode spawns clean pitch-locked sine without transient buffer sources
  const abAudio = createMockAudio();
  playMusicalHit(abAudio, { id: 'ab-1', action: 'pulse', rating: 'PERFECT', midi: 69, x: 0.5 }, { trackId: 'lost-signal', sfxMode: 'minimal', when: 2.0 });
  assert.equal(abAudio.ctx.created.oscillators.length, 1);
  assert.equal(abAudio.ctx.created.bufferSources.length, 0);
  assert.equal(abAudio.ctx.created.oscillators[0].frequency.events[0].v, midiToHz(69));
  stopAll(abAudio);
});


test('B05 minimal A/B uses one short pitch-locked sine for all rhythm actions and terminal grades', () => {
  stopAll();
  const audio = createMockAudio();
  audio.settings.sfxMode = 'minimal';
  try {
    for (const [action, rating, extra] of [
      ['pulse','PERFECT',{}], ['flow','GREAT',{}], ['trace','PERFECT',{group:'g'}],
      ['trace-point','GOOD',{group:'g',sustain:true}], ['trace-point','PERFECT',{group:'g',sustainEnd:true}],
      ['hold','PERFECT',{}], ['hold','HOLD',{}], ['release','RELEASE',{}],
      ['trace-point','MISS',{group:'g'}], ['pulse','BAD',{}],
      ['node','PERFECT',{}], ['chain','GOOD',{link:true}], ['phase','PERFECT',{}],
    ]) {
      const event={id:'ab',action,rating,midi:69,...extra};
      const before=audio.ctx.created.oscillators.length;
      const now=audio.ctx.currentTime+=.1;
      assert.equal(playMusicalHit(audio,event,{trackId:'afterlight',root:58}),true);
      assert.equal(audio.ctx.created.oscillators.length,before+1,action+'/'+rating);
      const osc=audio.ctx.created.oscillators.at(-1);
      assert.equal(osc.type,'sine');
      const hz=midiToHz(resolveNoteMidi(event,{trackId:'afterlight',root:58}));
      assert.equal(osc.frequency.events[0].v,hz);
      assert.equal(osc.frequency.events[1].v,hz);
      assert.ok(osc.stoppedAt>now&&osc.stoppedAt<=now+.071);
      assert.equal(audio.ctx.created.bufferSources.length,0);
      assert.equal(audio.sustains.size,0);
      assert.equal(sustains.size,0);
    }
  } finally { stopAll(audio); }
});

test('B05 mode switching releases TRACE/HOLD and keeps music and scheduler attached', () => {
  stopAll();
  const audio=new GameAudio({music:90,sfx:70,offset:0,sfxMode:'musical'});
  audio.ctx=createMockAudioContext();
  audio.sfx=audio.ctx.createGain();
  let musicStops=0,metroStops=0;
  const conductor=audio.conductor={dispose(){musicStops++;},pause(){musicStops++;}};
  const scheduler=audio.scheduler={stop(){metroStops++;}};
  try {
    audio.musicalHit({id:'t0',action:'trace',group:'g',rating:'PERFECT',midi:69});
    audio.musicalHit({id:'h0',action:'hold',rating:'PERFECT',midi:65});
    assert.equal(audio.sustains.size,2);
    const voices=[...audio.sustains.values()].flatMap(e=>e.voices);
    assert.equal(audio.setSfxMode('musical'),false);
    assert.equal(audio.sustains.size,2);
    assert.equal(audio.setSfxMode('minimal'),true);
    assert.equal(audio.sustains.size,0);
    assert.equal(sustains.size,0);
    assert.equal(audio.tones.size,0);
    for(const voice of voices) {
      assert.equal(voice.o.stopCalls,1);
      assert.ok(voice.o.stoppedAt>audio.ctx.currentTime);
      assert.equal(voice.isReleasing,true);
    }
    assert.equal(audio.conductor,conductor);
    assert.equal(audio.scheduler,scheduler);
    assert.equal(musicStops,0);
    assert.equal(metroStops,0);
    const before=audio.ctx.created.oscillators.length;
    audio.musicalHit({id:'t1',action:'trace-point',group:'g',rating:'PERFECT',sustainEnd:true,midi:72});
    assert.equal(audio.ctx.created.oscillators.length,before+1);
    assert.equal(audio.sustains.size,0);
    assert.equal(audio.setSfxMode('musical'),true);
    audio.musicalHit({id:'t2',action:'trace',group:'g2',rating:'PERFECT',midi:69});
    assert.equal(audio.sustains.size,1);
    audio.musicalHit({id:'t3',action:'trace-point',group:'g2',rating:'PERFECT',sustainEnd:true,midi:72});
    assert.equal(audio.sustains.size,0);
    audio.musicalHit({id:'h1',action:'hold',rating:'PERFECT',midi:65});
    assert.equal(audio.sustains.size,1);
    audio.pause();
    assert.equal(audio.sustains.size,0);
    assert.equal(audio.tones.size,0);
  } finally { stopAll(audio); }
});

test('B05 final HOLD checkpoint releases existing sustain and never starts an orphan', () => {
  stopAll();
  const audio=createMockAudio();
  const head={id:'head',action:'trace',group:'g',rating:'PERFECT',midi:69};
  const tail={id:'tail',action:'trace-point',group:'g',rating:'PERFECT',midi:72,sustain:true,sustainEnd:true};
  try {
    playMusicalHit(audio,head);
    assert.equal(audio.sustains.size,1);
    playMusicalHit(audio,tail);
    assert.equal(audio.sustains.size,0);
    playMusicalHit(audio,tail);
    assert.equal(audio.sustains.size,0,'terminal checkpoint must never start a sustain');
  } finally { stopAll(audio); }
});
