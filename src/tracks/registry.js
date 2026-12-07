// Stage roadmap. Only TRACK 01 is composed and charted; the others are concept slots with the
// data a song-select screen needs. A track becomes playable by adding src/tracks/<id>/track.js
// (+ score.js, chart.js, audio-meta.js) and flipping status → 'playable'. No engine change needed.

export const TRACKS = [
  {
    id: 'lost-signal', no: '01', title: 'LOST SIGNAL', status: 'playable',
    art: new URL('../../assets/art/lost-signal.svg', import.meta.url).href,
    bpm: 130, lengthSec: 88.6, difficulty: { label: 'NORMAL', level: 4 },
    genre: 'Emotional Electronic / Piano Glitch', key: 'F minor',
    mood: '고독, 잃어버린 신호, 몽환적인 긴장감',
    attacks: ['cross laser', 'diagonal laser', 'beam scan (arp)', 'glitch block (snare)'],
    space: 'collapsing digital coordinate space — grid that tears, drifts and finally empties',
    load: () => import('./lost-signal/track.js').then(m => m.TRACK),
  },
  {
    id: 'synaptic-error', no: '02', title: 'SYNAPTIC ERROR', status: 'concept',
    bpm: 155, lengthSec: 105, difficulty: { label: 'HARD', level: 7 },
    genre: 'Melodic Drum & Bass', key: 'C# minor (planned)',
    mood: '과부하, 가속, 신경망 폭주',
    attacks: ['contracting ring', 'laser chain', 'cross-fire (two-axis)'],
    space: 'neural mesh — nodes and edges that fire along the breakbeat; rings contract onto nodes',
    unlock: { after: 'lost-signal', rank: 'C' },
  },
  {
    id: 'zero-division', no: '03', title: 'ZERO DIVISION', status: 'concept',
    bpm: 180, lengthSec: 120, difficulty: { label: 'EXPERT', level: 10 },
    genre: 'Artcore / Glitch Hardcore', key: 'D minor (planned)',
    mood: '혼돈, 붕괴, 극한의 속도',
    attacks: ['dense composite patterns', 'checkerboard shards', 'split-screen mirrors'],
    space: 'recursive subdivision — the arena divides into halves, quarters, eighths on each fill',
    unlock: { after: 'synaptic-error', rank: 'B' },
  },
  {
    id: 'after-the-end', no: '04', title: 'AFTER THE END', status: 'concept',
    bpm: 145, lengthSec: 150, difficulty: { label: 'MASTER', level: 13 },
    genre: 'Cinematic Electronic / Emotional Artcore', key: 'F minor → A♭ major (planned)',
    mood: '종말 이후의 고요함, 감정적 폭발',
    attacks: ['all patterns combined', 'boss: the LOST SIGNAL motif as a moving entity'],
    space: 'empty horizon — a single line that becomes the whole arena; returns the motif of TRACK 01',
    unlock: { after: 'zero-division', rank: 'A' },
  },
];

export const trackById = id => TRACKS.find(t => t.id === id);
