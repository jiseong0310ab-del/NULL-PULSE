// RE:BIRTH hit materiality, one shared system for shape + sound (card RB2-05, B §7, §8).
// A judgement becomes a local mark (L3) and a musical hit. Per-track materials only change
// parameters; the grammar and the safety caps are shared. The sound adapter calls the existing
// playMusicalHit() unchanged, so the current game keeps its behaviour.
import { playMusicalHit } from '../../app/musical-sfx.js';

/** Safety caps for local response (B §4.5): radius ≤ 3 r, brightening decays within 120 ms. */
export const RESPONSE_LIMITS = Object.freeze({ radius: 3, brightenMs: 120, lowStimBrighten: 0.5 });

const m = (id, trackId, look, sound) => Object.freeze({ id, trackId, ...look, sound: Object.freeze(sound) });
export const MATERIALS = Object.freeze({
  'lost-signal': m('ink-stamp', 'lost-signal', { label: '잉크 각인', spread: 1.4, lifeMs: 420, bleed: 0.35, accent: true }, { root: 65, mode: 'minor' }),
  'synaptic-error': m('spark', 'synaptic-error', { label: '전기 스파크', spread: 1.2, lifeMs: 260, bleed: 0.1, accent: false }, { root: 62, mode: 'phrygian' }),
  afterlight: m('light-bloom', 'afterlight', { label: '빛 맺힘', spread: 2.0, lifeMs: 620, bleed: 0.55, accent: false }, { root: 64, mode: 'major' }),
  'zero-division': m('cut-section', 'zero-division', { label: '칼로 자른 단면', spread: 1.1, lifeMs: 300, bleed: 0, accent: false }, { root: 61, mode: 'dorian' }),
  'false-memory': m('photo-print', 'false-memory', { label: '사진 인화', spread: 1.6, lifeMs: 700, bleed: 0.45, accent: false }, { root: 60, mode: 'aeolian' }),
});
export const materialFor = trackId => MATERIALS[trackId] ?? MATERIALS['lost-signal'];

/** Note type + judgement part → musical-sfx action (B §7: TAP short note, HOLD sustain, STREAM flow). */
export function soundAction(noteType, part) {
  if (noteType === 'stream') return 'trace-point';
  if (noteType === 'trace') return part === 'head' ? 'trace' : 'trace-point';
  if (noteType === 'hold') return part === 'head' ? 'flow' : 'trace-point';
  return 'pulse';
}

/**
 * Shape plan for one judgement: what L3 draws and for how long. Pure.
 * @returns {{grade, x, y, radius:number, lifeMs:number, brightenMs:number, brighten:number, accent:boolean}|null}
 */
export function responseShape(j, note, material, { radiusPx, lowStim = false } = {}) {
  if (!note) return null;
  const L = RESPONSE_LIMITS;
  const spread = Math.min(L.radius, material.spread * (j.grade === 'PERFECT' ? 1 : j.grade === 'GREAT' ? 0.85 : 0.7));
  const miss = j.grade === 'MISS';
  return Object.freeze({
    grade: j.grade, x: note.x, y: note.y, part: j.part,
    radius: (miss ? 1 : spread) * radiusPx,
    lifeMs: miss ? 600 : material.lifeMs,
    brightenMs: miss ? 0 : L.brightenMs,
    brighten: miss ? 0 : (lowStim ? L.lowStimBrighten : 1),
    accent: material.accent && j.grade === 'PERFECT' && j.part === 'head',
  });
}

/**
 * Play the hit sound for a judgement with the track material. MISS is silent (B §6: the music
 * never breaks). Returns false when nothing was played.
 */
export function playResponseSound(audio, j, note, material, { when, combo = 0, chord = false } = {}) {
  if (!audio || !note || j.grade === 'MISS') return false;
  const event = {
    action: soundAction(note.type, j.part), rating: j.grade, x: note.x, id: `${note.id}:${j.part}:${j.index}`,
    intensity: chord ? 1.1 : j.part === 'head' ? 1 : 0.8, cadence: chord, link: chord,
  };
  return playMusicalHit(audio, event, { trackId: material.trackId, root: material.sound.root, mode: material.sound.mode, combo, when });
}
