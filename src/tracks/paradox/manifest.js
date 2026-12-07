// TRACK 08 — PARADOX · manifest (CONCEPT). Metadata only — never import audio, charts or renderers here.
// Not playable: there is no audio, chart or presentation yet, so the library lists it as IN PRODUCTION
// only. Full spec: docs/tracks/08-paradox.md. Production steps and the gate for each status change:
// docs/TRACK_PRODUCTION_STANDARD.md. Numbers are production targets and may change in P0
// (order and title are fixed; the id never changes — records are keyed by it).
import { INK, PAPER } from '../../render/motifs.js';
import { HAZARD } from '../../render/theme.js';

export const MANIFEST = {
  id: 'paradox', no: '08', title: 'PARADOX', act: 'III', status: 'concept', stage: 'P0',
  bpm: 190, bars: 100, lengthSec: 126.3, levels: [8, 11, 13],
  genre: 'Neurofunk', key: 'G# minor',
  mood: '긴장, 모순, 원인과 결과가 뒤바뀌는 현기증',
  space: 'mirror split — two halves of one arena play cause and effect, forward and backward',
  engine: ['E3'], // shared engine extensions this track needs (docs/ENGINE_EXTENSIONS.md)
  art: 'module', // ships its own src/tracks/paradox/art.js (src/render/track-art.js), not edits to src/render
  doc: 'docs/tracks/08-paradox.md',
  theme: { id: 'paradox', name: 'INK / PAPER SPLIT + ULTRAVIOLET', ink: INK, paper: PAPER, accent: '#8B6CFF', accentInk: INK, hazard: HAZARD, ground: 'dark',
    motifs: ['mirrored arrows', 'split ground', 'palindrome timeline', 'delayed echoes'],
    ui: { title: 'stencil', aspect: 0.66, cut: [0.5, 0.5], slip: -14, entrance: 'snap' } },
};
