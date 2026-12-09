// TRACK 05 — FALSE MEMORY · manifest. Metadata only — never import audio, charts or renderers here.
// The music is an EXTERNAL RECORDING (E8): the user-supplied MP3 is the original; nothing was
// composed or rendered here. Tempo, bars, key and sections are what tools/audio-intel measured
// (src/tracks/false-memory/analysis/): 136 BPM nominal (beat anchors 135.998, constant within ±1 ms
// per drum region), 80 bars of 4/4 with one 2/4 pickup bar (36) = 318 beats, F minor.
// Provenance (C2PA in the file): "Created by Google Generative AI", SynthID watermark. That is not a
// licence: the usage rights are UNVERIFIED and must be confirmed by the owner before release.
// Full spec: docs/tracks/05-false-memory.md. Gates: docs/TRACK_PRODUCTION_STANDARD.md.
import { HAZARD } from '../../render/theme.js';

export const MANIFEST = {
  id: 'false-memory', no: '05', title: 'FALSE MEMORY', act: 'II', status: 'playable', stage: 'done',
  bpm: 136, bars: 80, beats: 318, lengthSec: 140.3, levels: [5, 9, 12],
  genre: 'Vocal Dream Pop / Half-time Breaks', key: 'F minor',
  mood: '존재하지 않았던 기억에 대한 그리움, 잊혀진 목소리, 꿈과 현실의 경계',
  space: 'double exposure — a remembered room laid over itself, slightly misregistered',
  engine: ['E3', 'E8'], // E3 CHART MACROS (RECALL), E8 EXTERNAL AUDIO (docs/ENGINE_EXTENSIONS.md)
  source: 'external', license: 'unverified',
  art: 'module', // ships its own src/tracks/false-memory/art.js (src/render/track-art.js), not edits to src/render
  resyncVersion: 'fm-resync-v2-2f800e4dfaee2bb7',
  doc: 'docs/tracks/05-false-memory.md',
  theme: { id: 'false-memory', name: 'PHOTO PAPER + PERIWINKLE / PALE MINT', ink: '#1B1724', paper: '#F3EEE6', accent: '#8E9BFF', second: '#CFE3C8', accentInk: '#1B1724', hazard: HAZARD, ground: 'paper',
    motifs: ['misregistered photo frames', 'double exposure', 'tape wobble', 'recalled afterimages'],
    ui: { title: 'wire', aspect: 0.7, cut: [0.48, 0.52], slip: 9, entrance: 'drift' } },
};
