// Stage roadmap (TRACK 01–05). A track is listed in song select only when its status is
// 'playable', which requires: composed score + rendered audio + audio-meta, three charts that pass
// the reachability tests, a presentation, album art and a TrackVisualTheme that passes
// validateTheme. Concept slots carry only what the roadmap and docs need — they are never shown
// as finished. See docs/TRACK_ROADMAP.md.
import { THEMES } from '../render/theme.js';

export const TRACKS = [
  {
    id: 'lost-signal', no: '01', title: 'LOST SIGNAL', status: 'playable', theme: THEMES['lost-signal'],
    bpm: 130, bars: 48, lengthSec: 88.6, levels: [4, 7, 10],
    genre: 'Emotional Electronic / Piano Glitch', key: 'F minor',
    mood: '고독, 잃어버린 신호, 몽환적인 긴장감',
    space: 'collapsing digital coordinate space — grid that tears, drifts and finally empties',
    load: () => import('./lost-signal/track.js').then(m => m.TRACK),
  },
  {
    id: 'synaptic-error', no: '02', title: 'SYNAPTIC ERROR', status: 'playable', theme: THEMES['synaptic-error'],
    bpm: 155, bars: 68, lengthSec: 105.3, levels: [5, 8, 11],
    genre: 'Melodic Drum & Bass / Emotional Artcore', key: 'C# minor → D minor',
    mood: '과부하, 가속, 신경망 폭주, 그 안에서 다시 찾은 선율',
    space: 'NEURAL OVERLOAD — a neural mesh whose nodes fire on the melody and overload on the drop',
    load: () => import('./synaptic-error/track.js').then(m => m.TRACK),
  },
  {
    id: 'afterlight', no: '03', title: 'AFTERLIGHT', status: 'concept', theme: THEMES.afterlight,
    // numbers follow docs/AFTERLIGHT_CONCEPT.md (§4): 146 BPM × 64 bars = 105.2 s, B♭ major
    bpm: 146, bars: 64, lengthSec: 105.2, levels: [5, 8, 11],
    genre: 'Emotional Artcore / Ambient Breaks (planned)', key: 'B♭ major (planned)',
    mood: '찬란한 노스탤지어 — 폭주 뒤의 잔광, 안도, 여운',
    space: 'afterimage — light bands and gold rules on a pale field (docs/AFTERLIGHT_CONCEPT.md)',
    unlock: { after: 'synaptic-error', rank: 'C' },
  },
  {
    id: 'zero-division', no: '04', title: 'ZERO DIVISION', status: 'concept', theme: THEMES['zero-division'],
    bpm: 180, bars: 90, lengthSec: 120, levels: [7, 10, 13],
    genre: 'Artcore / Glitch Hardcore', key: 'D minor (planned)',
    mood: '혼돈, 붕괴, 극한의 속도',
    space: 'recursive subdivision — the arena divides into halves, quarters, eighths on each fill',
    unlock: { after: 'afterlight', rank: 'B' },
  },
  {
    id: 'after-the-end', no: '05', title: 'AFTER THE END', status: 'concept', theme: THEMES['after-the-end'],
    bpm: 145, bars: 90, lengthSec: 149.0, levels: [8, 11, 14],
    genre: 'Cinematic Electronic / Emotional Artcore', key: 'F minor → A♭ major (planned)',
    mood: '종말 이후의 고요함, 감정적 폭발',
    space: 'empty horizon — a single line that becomes the whole arena; returns the motif of TRACK 01',
    unlock: { after: 'zero-division', rank: 'A' },
  },
];

export const trackById = id => TRACKS.find(t => t.id === id);
