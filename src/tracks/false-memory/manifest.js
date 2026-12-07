// TRACK 05 — FALSE MEMORY · manifest (CONCEPT). Metadata only — never import audio, charts or renderers here.
// Not playable: there is no audio, chart or presentation yet, so the library lists it as IN PRODUCTION
// only. Full spec: docs/tracks/05-false-memory.md. Production steps and the gate for each status change:
// docs/TRACK_PRODUCTION_STANDARD.md. Numbers are production targets and may change in P0
// (order and title are fixed; the id never changes — records are keyed by it).
import { HAZARD } from '../../render/theme.js';

export const MANIFEST = {
  id: 'false-memory', no: '05', title: 'FALSE MEMORY', act: 'II', status: 'concept', stage: 'P0',
  bpm: 138, bars: 72, lengthSec: 125.2, levels: [5, 9, 12],
  genre: 'Dreamcore / Lo-fi Breaks', key: 'F major (Lydian)',
  mood: '몽환, 그리움, 믿었던 기억이 어긋나는 불안',
  space: 'double exposure — a remembered room laid over itself, slightly misregistered',
  engine: ['E3'], // shared engine extensions this track needs (docs/ENGINE_EXTENSIONS.md)
  art: 'module', // ships its own src/tracks/false-memory/art.js (src/render/track-art.js), not edits to src/render
  doc: 'docs/tracks/05-false-memory.md',
  theme: { id: 'false-memory', name: 'PHOTO PAPER + PERIWINKLE / PALE MINT', ink: '#1B1724', paper: '#F3EEE6', accent: '#8E9BFF', second: '#CFE3C8', accentInk: '#1B1724', hazard: HAZARD, ground: 'paper',
    motifs: ['misregistered photo frames', 'double exposure', 'tape wobble', 'recalled afterimages'],
    ui: { title: 'wire', aspect: 0.7, cut: [0.48, 0.52], slip: 9, entrance: 'drift' } },
};
