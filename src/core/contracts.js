// Canonical cross-layer contracts & state definitions (Layer 1 — UNIVERSAL CORE).
// Every Workstream (A Architecture, B Engine/Input, C Music/SFX, D Charts, E Art/Resonance, F QA)
// programs against these interfaces so Layer 3 tracks never force edits into Layer 1 core loops.

export const ASSET_STATES = Object.freeze({
  IDLE: 'idle',
  LOADING: 'loading',
  READY: 'ready',
  ERROR: 'error',
  EVICTED: 'evicted',
});

export const CORE_CONTRACT_VERSION = 'rf-contracts-1';

/**
 * 1. Audio Clock Snapshot — single audible-time contract used by input, simulation, and rendering.
 * @param {{audibleTime?:number,songTime?:number,wallTime?:number,playing?:boolean,offsetSec?:number}} [o]
 */
export function createAudioClockSnapshot({
  audibleTime = 0,
  songTime = 0,
  wallTime = 0,
  playing = false,
  offsetSec = 0,
} = {}) {
  return Object.freeze({
    audibleTime: Number.isFinite(audibleTime) ? audibleTime : 0,
    songTime: Number.isFinite(songTime) ? songTime : 0,
    wallTime: Number.isFinite(wallTime) ? wallTime : 0,
    playing: Boolean(playing),
    offsetSec: Number.isFinite(offsetSec) ? offsetSec : 0,
  });
}

/**
 * 2. Input Event — normalized pointer contact event carrying sample-aligned audio time.
 * @param {{seq?:number,pointerId?:number,x?:number,y?:number,audioTime?:number,phase?:'down'|'move'|'up'|'cancel'}} [o]
 */
export function createInputEvent({
  seq = 0,
  pointerId = 0,
  x = 0,
  y = 0,
  audioTime = 0,
  phase = 'down',
} = {}) {
  return { seq, pointerId, x, y, audioTime, phase };
}

/**
 * 3. Judgement Event — pure scoring outcome emitted by simulation step/input handlers.
 */
export function createJudgementEvent(raw = {}) {
  return Object.freeze({
    kind: raw.kind ?? 'rhythm',
    id: raw.id ?? null,
    action: raw.action ?? 'pulse',
    rating: raw.rating ?? null,
    errorMs: Number.isFinite(raw.errorMs) ? raw.errorMs : null,
    reason: raw.reason ?? null,
    x: Number.isFinite(raw.x) ? raw.x : null,
    y: Number.isFinite(raw.y) ? raw.y : null,
    at: Number.isFinite(raw.at) ? raw.at : null,
    combo: Number.isFinite(raw.combo) ? raw.combo : 0,
    coverage: Number.isFinite(raw.coverage) ? raw.coverage : null,
    charge: Number.isFinite(raw.charge) ? raw.charge : null,
    dash: Boolean(raw.dash),
    link: Boolean(raw.link),
  });
}

/**
 * 4. Musical Event — musical role/pitch/accent metadata attached to score units or chart notes.
 */
export function createMusicalEvent({
  id = null,
  beat = 0,
  pos = null,
  midi = null,
  role = 'piano',
  intensity = 1,
  cadence = false,
  cue = null,
  sourceId = null,
} = {}) {
  return Object.freeze({
    id,
    beat: Number.isFinite(beat) ? beat : 0,
    pos: Number.isFinite(pos) ? pos : null,
    midi: Number.isFinite(midi) ? midi : null,
    role: role || 'piano',
    intensity: Number.isFinite(intensity) ? intensity : 1,
    cadence: Boolean(cadence),
    cue: cue ?? null,
    sourceId: sourceId ?? null,
  });
}

/**
 * 5. Note Identity — immutable identifying descriptor preserving record integrity across builds.
 */
export function createNoteIdentity(note = {}) {
  return Object.freeze({
    id: note.id,
    type: note.type,
    beat: note.beat,
    at: note.at,
    x: note.x,
    y: note.y,
    group: note.group ?? null,
    sourceId: note.sourceId ?? null,
  });
}

const CLASSIC_ACTION_MAP = Object.freeze({
  node: 'pulse',
  chain: 'flow',
  hold: 'trace',
  phase: 'phase',
  release: 'trace-point',
});

/**
 * 6. Player Feedback Event — canonical unified signal connecting simulation judgement + musical metadata
 * to audio resonance (musical-sfx.js), canvas visual resonance (ResonanceField / presentation.onResonance),
 * HUD feedback, and optional haptics. Strictly post-judgement and non-scoring.
 */
export function createPlayerFeedbackEvent(
  event = {},
  meta = null,
  { trackId = 'lost-signal', root = 65, combo = 0, t = 0, player = null, rect = null } = {},
) {
  const kind = event.kind ?? 'rhythm';
  const rawAction = event.action ?? meta?.type ?? (kind === 'rhythm' ? 'pulse' : kind);
  const action = CLASSIC_ACTION_MAP[rawAction] ?? rawAction;
  const rating = event.rating ?? (kind === 'just' ? 'PERFECT' : kind === 'good' ? 'GOOD' : null);

  let nx = Number.isFinite(event.x) ? event.x : meta?.x;
  let ny = Number.isFinite(event.y) ? event.y : meta?.y;
  if (!Number.isFinite(nx) && player && rect && rect.w > 0) nx = (player.x - rect.l) / rect.w;
  if (!Number.isFinite(ny) && player && rect && rect.h > 0) ny = (player.y - rect.t) / rect.h;
  const clampedX = Number.isFinite(nx) ? Math.max(0, Math.min(1, nx)) : 0.5;
  const clampedY = Number.isFinite(ny) ? Math.max(0, Math.min(1, ny)) : 0.5;

  let px = player?.x;
  let py = player?.y;
  if (!Number.isFinite(px) && rect) px = rect.l + clampedX * rect.w;
  if (!Number.isFinite(py) && rect) py = rect.t + clampedY * rect.h;

  const isPositive =
    kind === 'just' ||
    kind === 'good' ||
    (kind === 'rhythm' && rating !== 'MISS' && rating !== 'BAD' && rating !== 'RELEASE');

  return Object.freeze({
    kind,
    id: event.id ?? meta?.id ?? null,
    trackId,
    action,
    rating,
    role: meta?.role ?? event.role ?? (action === 'flow' ? 'flow' : action === 'trace' || action === 'trace-point' ? 'arp' : action === 'phase' ? 'kick' : 'piano'),
    midi: Number.isFinite(meta?.midi) ? meta.midi : Number.isFinite(event.midi) ? event.midi : null,
    intensity: Number.isFinite(meta?.intensity) ? meta.intensity : Number.isFinite(event.intensity) ? event.intensity : 1,
    cadence: Boolean(meta?.cadence ?? event.cadence),
    group: meta?.group ?? event.group ?? null,
    sustain: Boolean(meta?.sustain ?? event.sustain),
    root: Number.isFinite(root) ? root : 65,
    combo: Number.isFinite(combo) ? combo : 0,
    errorMs: Number.isFinite(event.errorMs) ? event.errorMs : null,
    x: clampedX,
    y: clampedY,
    px: Number.isFinite(px) ? px : 0,
    py: Number.isFinite(py) ? py : 0,
    t: Number.isFinite(t) ? t : 0,
    isHit: kind === 'hit',
    isPositive,
    dash: Boolean(event.dash),
    link: Boolean(event.link),
  });
}

/**
 * 7. Render Snapshot — explicit structural shape passed to ArenaRenderer.draw().
 */
export function createRenderSnapshot(fields = {}) {
  return {
    track: fields.track ?? null,
    game: Boolean(fields.game),
    flash: Boolean(fields.flash),
    low: Boolean(fields.low),
    reduced: Boolean(fields.reduced),
    bass: Number.isFinite(fields.bass) ? fields.bass : 0,
    hud: fields.hud ?? null,
    notes: fields.notes ?? [],
    resolved: fields.resolved ?? [],
    trace: fields.trace ?? null,
    goal: fields.goal ?? null,
    player: fields.player ?? null,
    entry: fields.entry ?? null,
    lastHitT: fields.lastHitT ?? -Infinity,
    clearT: fields.clearT ?? undefined,
    mercyUntil: fields.mercyUntil ?? -1,
    invertUntil: fields.invertUntil ?? -Infinity,
  };
}

/**
 * 8. Track Capability Validator — validates optional plug-in interfaces exposed by Layer 3 tracks.
 * @param {{id?:string,resync?:{version?:string,compile?:Function},art?:object,sfxPalette?:object,pilots?:object}} cap
 * @returns {string[]} problems (empty = valid)
 */
export function validateTrackCapability(cap) {
  const problems = [];
  if (!cap || typeof cap !== 'object') return ['TrackCapability must be an object'];
  if (typeof cap.id !== 'string' || !cap.id.length) problems.push('TrackCapability requires non-empty id');
  if (cap.resync !== undefined) {
    if (!cap.resync || typeof cap.resync !== 'object') problems.push('cap.resync must be an object');
    else {
      if (typeof cap.resync.version !== 'string' || !cap.resync.version.length) {
        problems.push('cap.resync.version must be a non-empty string');
      }
      if (typeof cap.resync.compile !== 'function') {
        problems.push('cap.resync.compile(track, diff) must be a function');
      }
    }
  }
  if (cap.art !== undefined && (!cap.art || typeof cap.art !== 'object' || typeof cap.art.album !== 'function')) {
    problems.push('cap.art.album(p, S, t, o) must be a function');
  }
  if (cap.sfxPalette !== undefined && (!cap.sfxPalette || typeof cap.sfxPalette !== 'object')) {
    problems.push('cap.sfxPalette must be an object');
  }
  return problems;
}
