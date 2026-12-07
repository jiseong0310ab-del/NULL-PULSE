// TRACK 12 — NULL//PULSE · manifest (CONCEPT). Metadata only — never import audio, charts or renderers here.
// Not playable: there is no audio, chart or presentation yet, so the library lists it as IN PRODUCTION
// only. Full spec: docs/tracks/12-null-pulse.md. Production steps and the gate for each status change:
// docs/TRACK_PRODUCTION_STANDARD.md. Numbers are production targets and may change in P0
// (order and title are fixed; the id never changes — records are keyed by it).
import { INK, PAPER } from '../../render/motifs.js';
import { HAZARD } from '../../render/theme.js';

export const MANIFEST = {
  id: 'null-pulse', no: '12', title: 'NULL//PULSE', act: 'IV', status: 'concept', stage: 'P0',
  bpm: 222, bars: 140, lengthSec: 151.4, levels: [10, 13, 14],
  genre: 'Experimental Artcore', key: 'F minor (tonic withheld)',
  mood: '무(無), 집대성, 모든 기억이 한 신호로 수렴',
  space: 'empty coordinates — fragments of every earlier stage pass through a void',
  engine: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'], // shared engine extensions this track needs (docs/ENGINE_EXTENSIONS.md)
  art: 'module', // ships its own src/tracks/null-pulse/art.js (src/render/track-art.js), not edits to src/render
  doc: 'docs/tracks/12-null-pulse.md',
  theme: { id: 'null-pulse', name: 'INK + NULL WHITE (achromatic)', ink: INK, paper: PAPER, accent: '#FFFFFF', accentInk: INK, hazard: HAZARD, ground: 'dark',
    motifs: ['double slash', 'empty coordinates', 'quoted fragments', 'stencil and wire crossing'],
    ui: { title: 'stencil', aspect: 0.72, cut: [0.5, 0.5], slip: 0, entrance: 'snap' } },
};
