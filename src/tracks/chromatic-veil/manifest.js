// TRACK 07 — CHROMATIC VEIL · manifest (CONCEPT). Metadata only — never import audio, charts or renderers here.
// Not playable: there is no audio, chart or presentation yet, so the library lists it as IN PRODUCTION
// only. Full spec: docs/tracks/07-chromatic-veil.md. Production steps and the gate for each status change:
// docs/TRACK_PRODUCTION_STANDARD.md. Numbers are production targets and may change in P0
// (order and title are fixed; the id never changes — records are keyed by it).
import { HAZARD } from '../../render/theme.js';

export const MANIFEST = {
  id: 'chromatic-veil', no: '07', title: 'CHROMATIC VEIL', act: 'III', status: 'concept', stage: 'P0',
  bpm: 174, bars: 92, lengthSec: 126.9, levels: [6, 9, 12],
  genre: 'Jazz Artcore / Liquid D&B', key: 'E major',
  mood: '유희, 우아함, 색이 바뀔 때마다 달라지는 공간',
  space: 'colour-field stage — translucent veils re-light and reshape the same room',
  engine: ['E5'], // shared engine extensions this track needs (docs/ENGINE_EXTENSIONS.md)
  art: 'module', // ships its own src/tracks/chromatic-veil/art.js (src/render/track-art.js), not edits to src/render
  doc: 'docs/tracks/07-chromatic-veil.md',
  theme: { id: 'chromatic-veil', name: 'VELVET + TEAL / SAFFRON', ink: '#0E0B14', paper: '#F5F2EA', accent: '#00C2A0', second: '#F2B705', accentInk: '#0E0B14', hazard: HAZARD, ground: 'dark',
    motifs: ['three overlapping veils', 'colour-field stage', 'swing rules', 'reharmonised motif'],
    ui: { title: 'fill', aspect: 0.7, cut: [0.4, 0.6], slip: -10, entrance: 'snap' } },
};
