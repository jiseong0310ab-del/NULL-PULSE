// Dedicated RE:SYNC V2 compiler for TR03 — AFTERLIGHT.
// Preserves exact released chartVersion ('al-resync-candidate-7-394d7579ddb8ec29')
// and record-identity hashed fields { id, type, group, at, warnAt, x, y, endAt }
// while enriching every V2 note with musical metadata { midi, role, intensity, cadence }.
import { compileResyncDifficulty } from '../../chart/resync-adapter.js';
import { validateRhythmV2 } from '../../chart/rhythm-v2-schema.js';
import { AUDIO_META } from './audio-meta.js';
import { tempo } from './stage-source.js';
import { buildScore, chordAt, CHORD_SET } from './score.js';

const between = (v, a, b) => v >= a && v <= b;

export const AFTERLIGHT_RESYNC_PROFILE = Object.freeze({
  version: 'al-resync-candidate-7',
  maxFlow: 0.24,
  hold: b => between(b, 1, 16) || between(b, 33, 48) || between(b, 61, 64),
  trace: b => between(b, 17, 32) || between(b, 41, 60),
  flow: (b, n, i) => between(b, 33, 40) || (between(b, 49, 60) && i % 3 === 0),
  description: '잔광의 선율을 길게 따라가고, 유리벨의 박자를 터치하세요.',
});

export const RESYNC_CHART_VERSION = `${AFTERLIGHT_RESYNC_PROFILE.version}-${AUDIO_META.mp3Sha256_16}`;

const round3 = v => Math.round(v * 1000) / 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let scoreIndexCache = null;
function scoreIndex() {
  if (scoreIndexCache) return scoreIndexCache;
  const sc = buildScore();
  const melodyByPos = new Map();
  for (const n of sc.melody) melodyByPos.set(n.pos, n);
  const bellByPos = new Map();
  for (const n of sc.bell) bellByPos.set(n.pos, n);
  const arpByPos = new Map();
  for (const n of sc.arp) arpByPos.set(n.pos, n);
  const snareByPos = new Map();
  for (const n of sc.drums.snare) snareByPos.set(n.pos, n);
  const impactPos = new Set(sc.fx.impacts.map(x => x.pos));
  scoreIndexCache = { melodyByPos, bellByPos, arpByPos, snareByPos, impactPos };
  return scoreIndexCache;
}

function nearestChordTone(pos, targetPitch) {
  const ch = CHORD_SET[chordAt(pos).name];
  const tones = ch?.arp ?? [62, 65, 70, 74];
  let best = tones[0], bestDist = Infinity;
  for (const tone of tones) {
    for (const shift of [-12, 0, 12]) {
      const cand = tone + shift;
      const d = Math.abs(cand - targetPitch);
      if (d < bestDist) { bestDist = d; best = cand; }
    }
  }
  return best;
}

const SECTION_ARRIVAL_BARS = new Set([4, 9, 17, 25, 33, 41, 49, 57, 61]);

function sectionDynamicBias(bar) {
  if (bar <= 8) return -0.02;            // DAWN
  if (bar <= 16) return 0.01;            // GLOW
  if (bar <= 32) return 0.05;            // LIGHT A
  if (bar <= 40) return -0.01;           // AFTERIMAGE
  if (bar <= 48) return 0.04;            // ASCENT
  if (bar <= 60) return bar >= 57 ? 0.10 : 0.07; // LIGHT B + golden lift
  return -0.03;                          // FADE
}

function enrichUnit(n, idx, all, bySourceId) {
  const { melodyByPos, bellByPos, arpByPos, snareByPos, impactPos } = scoreIndex();
  const pos = Math.round(n.beat * 4);
  const bar = Math.floor(pos / 16) + 1;
  const step = ((pos % 16) + 16) % 16;

  const mel = melodyByPos.get(pos);
  const bell = bellByPos.get(pos);
  const arp = arpByPos.get(pos);
  const snare = snareByPos.get(pos);
  const parent = n.sustain && n.sourceId ? bySourceId.get(n.sourceId) : null;

  let midi;
  if (Number.isFinite(n.midi)) midi = n.midi;
  else if (Number.isFinite(parent?.midi)) midi = parent.midi;
  else if (n.cue === 'snare') midi = nearestChordTone(pos, Number.isFinite(n.pitch) ? n.pitch : 76);
  else if (n.sourceType === 'phase' || n.cue === 'kick') {
    if (Number.isFinite(mel?.midi)) midi = mel.midi;
    else {
      const sub = CHORD_SET[chordAt(pos).name]?.sub ?? 46;
      midi = sub + (sub < 46 ? 24 : 12);
    }
  } else {
    midi = mel?.midi ?? bell?.midi ?? arp?.midi ?? 74;
  }

  let role;
  if (n.sourceType === 'phase' || n.cue === 'kick') role = 'kick';
  else if (n.cue === 'bell') role = 'bell';
  else if (n.cue === 'arp') role = 'arp';
  else if (n.cue === 'snare') role = 'snare';
  else role = 'piano';

  const isTraceTail = n.type === 'trace-point' && (all[idx + 1]?.group !== n.group);
  const cadence = Boolean(
    (step === 0 && SECTION_ARRIVAL_BARS.has(bar)) ||
    (bar === 48 && step === 8) || // breath before 48.12 total silence
    (bar === 64 && step === 0) || // unresolved Eb5 last note
    n.sourceType === 'phase' ||
    impactPos.has(pos) ||
    isTraceTail
  );

  const rawVel =
    bell?.vel ??
    mel?.vel ??
    arp?.vel ??
    snare?.vel ??
    (parent ? 0.78 : 0.74);

  const rawIntensity = 0.76 + rawVel * 0.30 + sectionDynamicBias(bar) + (cadence ? 0.05 : 0) - (n.sustain ? 0.03 : 0);
  const intensity = round3(clamp(rawIntensity, 0.76, 1.18));

  return { ...n, midi, role, intensity, cadence };
}

export function afterlightV2(trackOrDiff, maybeDiff) {
  const track = maybeDiff ? trackOrDiff : { tempo, audio: AUDIO_META };
  const d = maybeDiff ?? trackOrDiff;
  const compiled = compileResyncDifficulty(track, d, AFTERLIGHT_RESYNC_PROFILE);
  const bySourceId = new Map();
  for (const n of compiled.rhythm) {
    if (!n.sustain && n.id) bySourceId.set(n.id, n);
  }
  const rhythm = compiled.rhythm.map((n, idx) => enrichUnit(n, idx, compiled.rhythm, bySourceId));
  validateRhythmV2(rhythm);
  return {
    ...compiled,
    rhythm,
    chartVersion: RESYNC_CHART_VERSION,
  };
}

export function buildAfterlightResync(track, d) {
  return afterlightV2(track, d);
}

export const AFTERLIGHT_RESYNC = Object.freeze({
  version: RESYNC_CHART_VERSION,
  compile: buildAfterlightResync,
  build: buildAfterlightResync,
});
