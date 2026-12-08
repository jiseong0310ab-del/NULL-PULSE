// Isolated experimental pilots & showcase registry (Layer 1 ↔ Layer 3 isolation boundary).
//
// Universal Core modules (e.g. src/app/game.js) must NEVER import track-specific experimental files
// or hardcode pilot flags/record exemptions. This module owns every active pilot hook and the single
// source of truth (`runRecordPolicy`) keeping experimental / QA runs isolated from player records.
import { buildLostSignalShowcase } from '../tracks/lost-signal/resync-showcase.js';
import { buildAfterlightShowcase } from '../tracks/afterlight/resync-showcase.js';
import { buildZeroDivisionShowcase } from '../tracks/zero-division/resync-showcase.js';
import { CANDIDATE_AUDIO_META as TR02_NEURO_AUDIO } from '../tracks/synaptic-error/audio-candidate-meta.js';
import {
  isPhantomMode,
  setPhantomMode,
  onPhantomReady,
  preloadPhantomPlates,
  PHANTOM_WHISPER,
} from '../tracks/false-memory/phantom.js';

export const TR02_AUDIO_KEY = 'nullpulse.tr02.audioCandidate';
export const TR02_AUDIO_CANDIDATE_CACHE_KEY = 'synaptic-error:neuro-v2';
export const TR02_AUDIO_ORIGINAL_CACHE_KEY = 'synaptic-error:original';
export const TR02_AUDIO_MOOD = 'AUDIO CANDIDATE // INDEPENDENT NEURO-GLITCH D&B (256 KBPS A/B)';

export const SHOWCASES = Object.freeze({
  'lost-signal': Object.freeze({
    build: buildLostSignalShowcase,
    badge: 'PHASE 02 · SHOWCASE',
    span: 'BAR 13–28 · 29.5s',
    label: '리마스터 쇼케이스',
    code: 'BAR 13–28 →',
    copy: '수작업 대표 구간 — PULSE 3+3+2 워프, 게이트 통과 FLOW, 회전빔 서핑 TRACE. 연습 전용(기록 미저장).',
  }),
  afterlight: Object.freeze({
    build: buildAfterlightShowcase,
    badge: 'BATCH 02 · MELODIC',
    span: 'BAR 45–56 · 19.7s',
    label: '멜로딕 쇼케이스',
    code: 'BAR 45–56 →',
    copy: '48.12 1박 완전 정적 HOLD → LIGHT B 황금 선율 TRACE & 유리 벨 FLOW. 연습 전용(기록 미저장).',
  }),
  'zero-division': Object.freeze({
    build: buildZeroDivisionShowcase,
    badge: 'BATCH 02 · 7/8 + 5/8',
    span: 'BAR 49–58 · 10.0s',
    label: '변박 분할 쇼케이스',
    code: 'BAR 49–58 →',
    copy: '7/8+5/8 교대 변박 · 8분할 안전 칸 직행 PULSE 워프 & 비대칭 TRACE. 연습 전용(기록 미저장).',
  }),
});

/** Look up practice-only handcrafted V2 showcase spec for a track id (or null). */
export function getShowcase(trackId) {
  return typeof trackId === 'string' && Object.hasOwn(SHOWCASES, trackId) ? SHOWCASES[trackId] : null;
}

/** Resolve initial library selection from URL experiment parameters before falling back to saved track. */
export function resolveInitialTrackId(search, fallbackTrackId) {
  const query = new URLSearchParams(search ?? '');
  const showcaseParam = query.get('showcase');
  if (getShowcase(showcaseParam)) return showcaseParam;
  if (['1', 'true'].includes(query.get('phantom'))) return 'false-memory';
  if (['1', 'true'].includes(query.get('audio-candidate'))) return 'synaptic-error';
  return fallbackTrackId;
}

/**
 * Stateful controller for the TR.02 SYNAPTIC ERROR non-destructive audio A/B comparison pilot.
 * Preserves explicit toggle overrides over initial URL parameters and leaves original audio untouched.
 */
export function createAudioCandidatePilot({ search = '', read = (_k, fb) => fb, store = () => {} } = {}) {
  const query = new URLSearchParams(search ?? '');
  let override = null;

  function isActive() {
    if (override !== null) return override;
    const q = query.get('audio-candidate');
    if (q === '1' || q === 'true') return true;
    if (q === '0' || q === 'false') return false;
    return read(TR02_AUDIO_KEY, false) === true;
  }

  function setActive(on) {
    override = Boolean(on);
    store(TR02_AUDIO_KEY, override);
    return override;
  }

  function applyToTrack(loaded) {
    if (!loaded || loaded.id !== 'synaptic-error') return loaded;
    const origAudio = loaded._origAudio ?? loaded.audio;
    const active = isActive();
    const audioMeta = active
      ? {
          ...TR02_NEURO_AUDIO,
          url: new URL(`../../${TR02_NEURO_AUDIO.file}`, import.meta.url).href,
          cacheKey: TR02_AUDIO_CANDIDATE_CACHE_KEY,
          experimental: true,
        }
      : {
          ...origAudio,
          cacheKey: TR02_AUDIO_ORIGINAL_CACHE_KEY,
          experimental: false,
        };
    return { ...loaded, _origAudio: origAudio, audio: audioMeta };
  }

  function viewForEntry(entry) {
    if (entry?.id !== 'synaptic-error') return { visible: false, active: false, mood: null };
    const active = isActive();
    return { visible: true, active, mood: active ? TR02_AUDIO_MOOD : (entry.mood ?? '') };
  }

  return { isActive, setActive, applyToTrack, viewForEntry };
}

/** True when a loaded track bundle is currently running with an experimental audio variant. */
export function isExperimentalAudio(song) {
  return Boolean(song?.audio?.experimental || song?.audio?.cacheKey === TR02_AUDIO_CANDIDATE_CACHE_KEY);
}

/** Library view state for the TR.05 FALSE MEMORY PHANTOM visual pilot (preloads only when active). */
export function visualPilotView(entry) {
  if (entry?.id !== 'false-memory') return { visible: false, active: false, mood: null };
  const active = isPhantomMode();
  if (active) preloadPhantomPlates();
  return { visible: true, active, mood: active ? PHANTOM_WHISPER : (entry.mood ?? '') };
}

/** Toggle the visual pilot when scoped to a supported track entry. */
export function setVisualPilot(entryId, on) {
  if (entryId !== 'false-memory') return false;
  setPhantomMode(Boolean(on));
  return isPhantomMode();
}

export function onVisualPilotReady(fn) {
  return onPhantomReady(fn);
}

export function resultVisualPilotFlag(song) {
  return song?.id === 'false-memory' ? isPhantomMode() : undefined;
}

/**
 * Single source of truth determining whether a completed run may write to player records
 * and what explanatory status banner must appear on the result screen.
 */
export function runRecordPolicy({ autopilot = false, overrideDifficulty = null, song = null } = {}) {
  if (autopilot) {
    return { skipStore: true, reason: 'autopilot', notice: 'AUTOPILOT (QA) — 기록하지 않음' };
  }
  if (isExperimentalAudio(song)) {
    return { skipStore: true, reason: 'experimental-audio', notice: 'NEURO V2 — 실험 음원 (기록 미저장)' };
  }
  if (overrideDifficulty) {
    return { skipStore: true, reason: 'showcase', notice: 'SHOWCASE — 실험 구간(기록 미저장)' };
  }
  return { skipStore: false, reason: 'eligible', notice: '' };
}
